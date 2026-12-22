/// <reference lib="webworker" />

import ExcelJS from 'exceljs';
import {
	inferCellNumberFormat,
	inferCellValue,
	parseCsvBytes,
	toXlsxFilename,
	validateOutputFilename,
	validateWorksheetName,
	type CsvEncoding,
	type DelimiterChoice,
	type EncodingChoice,
	type ParsedCsv
} from './csv';

type ParsedFilePreview = {
	name: string;
	encoding: CsvEncoding;
	delimiter: Exclude<DelimiterChoice, 'auto'>;
	rowCount: number;
	columnCount: number;
	previewRows: string[][];
};

type WorkerRequest =
	| { type: 'parse'; files: File[]; encoding: EncodingChoice; delimiter: DelimiterChoice }
	| {
			type: 'convert';
			filename: string;
			sheetName: string;
			headers: boolean;
			autoFit: boolean;
	  };
type ConvertedFile = {
	buffer: ArrayBuffer;
	filename: string;
	size: number;
	rows: number;
	columns: number;
};

let parsedCsvs: Array<{ name: string; csv: ParsedCsv }> = [];
const scope = self as unknown as DedicatedWorkerGlobalScope;

function progress(percent: number, message: string) {
	scope.postMessage({ type: 'progress', percent, message });
}

function fail(message: string) {
	scope.postMessage({ type: 'error', message });
}

async function parseFiles(files: File[], encoding: EncodingChoice, delimiter: DelimiterChoice) {
	if (files.length === 0) throw new Error('Pilih setidaknya satu file CSV.');

	const nextParsedCsvs: typeof parsedCsvs = [];
	const previews: ParsedFilePreview[] = [];

	for (const [index, file] of files.entries()) {
		progress(
			8 + Math.round((index / files.length) * 80),
			`Membaca file ${index + 1} dari ${files.length}: ${file.name}`
		);
		const bytes = new Uint8Array(await file.arrayBuffer());
		await new Promise((resolve) => setTimeout(resolve, 0));
		const csv = parseCsvBytes(bytes, encoding, delimiter);
		nextParsedCsvs.push({ name: file.name, csv });
		previews.push({
			name: file.name,
			encoding: csv.encoding,
			delimiter: csv.delimiter,
			rowCount: csv.rows.length,
			columnCount: csv.columnCount,
			previewRows: csv.rows.slice(0, 7)
		});
	}

	parsedCsvs = nextParsedCsvs;
	progress(92, 'Menyiapkan pratinjau…');
	scope.postMessage({ type: 'parsed', files: previews });
}

async function makeWorkbook(options: Extract<WorkerRequest, { type: 'convert' }>) {
	if (parsedCsvs.length === 0) throw new Error('Data CSV belum siap. Pilih ulang file CSV.');
	if (parsedCsvs.length === 1) {
		const filenameError = validateOutputFilename(options.filename);
		if (filenameError) throw new Error(filenameError);
		const sheetError = validateWorksheetName(options.sheetName);
		if (sheetError) throw new Error(sheetError);
	}

	const dataRowOffset = options.headers ? 1 : 0;
	const convertedFiles: ConvertedFile[] = [];
	const transferables: ArrayBuffer[] = [];

	for (const [fileIndex, { name, csv }] of parsedCsvs.entries()) {
		const workbook = new ExcelJS.Workbook();
		workbook.creator = 'FlipSheet';
		workbook.created = new Date();
		const worksheet = workbook.addWorksheet(
			parsedCsvs.length === 1 ? options.sheetName.trim() : 'Sheet1'
		);
		const columnCount = csv.columnCount;
		const sourceRows = csv.rows;
		const headerValues = options.headers ? (sourceRows[0] ?? []) : [];
		const dataRows = sourceRows.slice(dataRowOffset);
		const progressStart = 10 + (fileIndex / parsedCsvs.length) * 80;
		const progressRange = 80 / parsedCsvs.length;

		progress(
			Math.round(progressStart),
			`Menyiapkan file ${fileIndex + 1} dari ${parsedCsvs.length}: ${name}`
		);

		const widths = Array.from({ length: columnCount }, (_, index) => {
			if (!options.autoFit) return 14;
			let width = 10;
			for (let rowIndex = dataRowOffset; rowIndex < sourceRows.length; rowIndex += 1) {
				const value = sourceRows[rowIndex][index] ?? '';
				const longestLine = value
					.split(/\r\n|\r|\n/)
					.reduce((longest, line) => Math.max(longest, line.length), 0);
				width = Math.max(width, Math.min(longestLine + 2, 58));
			}
			if (options.headers)
				width = Math.max(width, Math.min((headerValues[index] ?? '').length + 2, 58));
			return Math.min(width, 60);
		});
		worksheet.columns = widths.map((width, index) => ({ key: `column${index + 1}`, width }));

		if (options.headers && sourceRows.length > 0) {
			worksheet.addRow(
				Array.from({ length: columnCount }, (_, index) => sourceRows[0][index] ?? '')
			);
		}

		for (let start = 0; start < dataRows.length; start += 2500) {
			const end = Math.min(start + 2500, dataRows.length);
			for (let rowIndex = start; rowIndex < end; rowIndex += 1) {
				const source = dataRows[rowIndex];
				const row = worksheet.addRow(
					Array.from({ length: columnCount }, (_, columnIndex) => {
						const value = source[columnIndex] ?? '';
						const header = options.headers ? String(headerValues[columnIndex] ?? '') : '';
						return inferCellValue(value, header);
					})
				);
				for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
					const numberFormat = inferCellNumberFormat(
						source[columnIndex] ?? '',
						options.headers ? String(headerValues[columnIndex] ?? '') : ''
					);
					if (numberFormat) row.getCell(columnIndex + 1).numFmt = numberFormat;
				}
			}
			const progressRatio = end / dataRows.length;
			progress(
				Math.round(progressStart + progressRange * progressRatio * 0.75),
				`Menyusun ${name}…`
			);
			await new Promise((resolve) => setTimeout(resolve, 0));
		}

		progress(Math.round(progressStart + progressRange * 0.8), `Membuat ${name}.xlsx…`);
		const written = await workbook.xlsx.writeBuffer();
		const bytes = new Uint8Array(written);
		const transferable = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
		transferables.push(transferable);
		convertedFiles.push({
			buffer: transferable,
			filename: toXlsxFilename(
				parsedCsvs.length === 1 ? options.filename : name.replace(/\.csv$/i, '')
			),
			size: bytes.byteLength,
			rows: Math.max(csv.rows.length - dataRowOffset, 0),
			columns: columnCount
		});
		progress(Math.round(progressStart + progressRange), `File ${fileIndex + 1} siap.`);
	}

	progress(98, 'Menyiapkan file untuk diunduh…');
	scope.postMessage({ type: 'converted', files: convertedFiles }, transferables);
}

async function handleRequest(event: MessageEvent<WorkerRequest>) {
	try {
		if (event.data.type === 'parse') {
			await parseFiles(event.data.files, event.data.encoding, event.data.delimiter);
		} else {
			await makeWorkbook(event.data);
		}
	} catch (error) {
		fail(error instanceof Error ? error.message : 'Terjadi kesalahan saat memproses file.');
	}
}

scope.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
	void handleRequest(event);
});
