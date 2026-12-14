/// <reference lib="webworker" />

import ExcelJS from 'exceljs';
import {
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

function worksheetNameFromFilename(filename: string, index: number, usedNames: Set<string>) {
	const invalidCharacters = new Set(['\\', '/', '?', '*', '[', ']', ':']);
	const baseName = [...filename.replace(/\.csv$/i, '')]
		.map((character) =>
			invalidCharacters.has(character) || character.charCodeAt(0) < 32 ? ' ' : character
		)
		.join('')
		.trim()
		.replace(/^'+|'+$/g, '')
		.slice(0, 31)
		.trim();
	const base = baseName || `Sheet ${index + 1}`;
	let candidate = base;
	let duplicateIndex = 2;

	while (usedNames.has(candidate.toLocaleLowerCase())) {
		const suffix = ` (${duplicateIndex})`;
		candidate = `${base.slice(0, 31 - suffix.length).trimEnd()}${suffix}`;
		duplicateIndex += 1;
	}

	usedNames.add(candidate.toLocaleLowerCase());
	return candidate;
}

async function makeWorkbook(options: Extract<WorkerRequest, { type: 'convert' }>) {
	if (parsedCsvs.length === 0) throw new Error('Data CSV belum siap. Pilih ulang file CSV.');
	const filenameError = validateOutputFilename(options.filename);
	if (filenameError) throw new Error(filenameError);
	if (parsedCsvs.length === 1) {
		const sheetError = validateWorksheetName(options.sheetName);
		if (sheetError) throw new Error(sheetError);
	}

	const workbook = new ExcelJS.Workbook();
	workbook.creator = 'FlipSheet';
	workbook.created = new Date();
	const dataRowOffset = options.headers ? 1 : 0;
	const totalDataRows = parsedCsvs.reduce(
		(total, { csv }) => total + Math.max(csv.rows.length - dataRowOffset, 0),
		0
	);
	const totalColumns = Math.max(...parsedCsvs.map(({ csv }) => csv.columnCount));
	const usedSheetNames = new Set<string>();

	for (const [fileIndex, { name, csv }] of parsedCsvs.entries()) {
		const worksheetName =
			parsedCsvs.length === 1
				? options.sheetName.trim()
				: worksheetNameFromFilename(name, fileIndex, usedSheetNames);
		const worksheet = workbook.addWorksheet(worksheetName);
		const columnCount = csv.columnCount;
		const sourceRows = csv.rows;
		const headerValues = options.headers ? (sourceRows[0] ?? []) : [];
		const dataRows = sourceRows.slice(dataRowOffset);

		progress(
			12 + Math.round((fileIndex / parsedCsvs.length) * 65),
			`Menyiapkan worksheet ${fileIndex + 1} dari ${parsedCsvs.length}…`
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
			const headerRow = worksheet.addRow(
				Array.from({ length: columnCount }, (_, index) => sourceRows[0][index] ?? '')
			);
			headerRow.height = 24;
			headerRow.eachCell({ includeEmpty: true }, (cell) => {
				cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
				cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E8C86' } };
				cell.alignment = { vertical: 'middle' };
			});
			worksheet.views = [{ state: 'frozen', ySplit: 1 }];
		}

		for (let start = 0; start < dataRows.length; start += 2500) {
			const end = Math.min(start + 2500, dataRows.length);
			for (let rowIndex = start; rowIndex < end; rowIndex += 1) {
				const source = dataRows[rowIndex];
				worksheet.addRow(
					Array.from({ length: columnCount }, (_, columnIndex) =>
						inferCellValue(
							source[columnIndex] ?? '',
							options.headers ? String(headerValues[columnIndex] ?? '') : ''
						)
					)
				);
			}
			const progressRatio = (fileIndex + end / dataRows.length) / parsedCsvs.length;
			progress(12 + Math.round(progressRatio * 65), 'Menyusun data Excel…');
			await new Promise((resolve) => setTimeout(resolve, 0));
		}
	}

	progress(78, 'Membuat file Excel…');
	const written = await workbook.xlsx.writeBuffer();
	const bytes = new Uint8Array(written);
	const transferable = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
	const outputFilename = toXlsxFilename(options.filename);
	progress(96, 'Menyiapkan file untuk diunduh…');
	scope.postMessage(
		{
			type: 'converted',
			buffer: transferable,
			filename: outputFilename,
			size: bytes.byteLength,
			rows: totalDataRows,
			columns: totalColumns,
			sheets: parsedCsvs.length
		},
		[transferable]
	);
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
