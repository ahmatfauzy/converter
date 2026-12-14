/// <reference lib="webworker" />

import ExcelJS from 'exceljs';
import {
	inferCellValue,
	parseCsvBytes,
	toXlsxFilename,
	validateOutputFilename,
	validateWorksheetName,
	type DelimiterChoice,
	type EncodingChoice,
	type ParsedCsv
} from './csv';

type WorkerRequest =
	| { type: 'parse'; file: File; encoding: EncodingChoice; delimiter: DelimiterChoice }
	| {
			type: 'convert';
			filename: string;
			sheetName: string;
			headers: boolean;
			autoFit: boolean;
	  };

let parsedCsv: ParsedCsv | undefined;
const scope = self as unknown as DedicatedWorkerGlobalScope;

function progress(percent: number, message: string) {
	scope.postMessage({ type: 'progress', percent, message });
}

function fail(message: string) {
	scope.postMessage({ type: 'error', message });
}

async function parseFile(file: File, encoding: EncodingChoice, delimiter: DelimiterChoice) {
	progress(8, 'Membaca file CSV…');
	const bytes = new Uint8Array(await file.arrayBuffer());
	progress(28, 'Mendeteksi format dan membaca baris…');
	await new Promise((resolve) => setTimeout(resolve, 0));
	parsedCsv = parseCsvBytes(bytes, encoding, delimiter);
	progress(92, 'Menyiapkan pratinjau…');
	scope.postMessage({
		type: 'parsed',
		encoding: parsedCsv.encoding,
		delimiter: parsedCsv.delimiter,
		rowCount: parsedCsv.rows.length,
		columnCount: parsedCsv.columnCount,
		previewRows: parsedCsv.rows.slice(0, 7)
	});
}

async function makeWorkbook(options: Extract<WorkerRequest, { type: 'convert' }>) {
	if (!parsedCsv) throw new Error('Data CSV belum siap. Pilih ulang file CSV.');
	const filenameError = validateOutputFilename(options.filename);
	if (filenameError) throw new Error(filenameError);
	const sheetError = validateWorksheetName(options.sheetName);
	if (sheetError) throw new Error(sheetError);

	const workbook = new ExcelJS.Workbook();
	workbook.creator = 'FlipSheet';
	workbook.created = new Date();
	const worksheet = workbook.addWorksheet(options.sheetName.trim());
	const columnCount = parsedCsv.columnCount;
	const sourceRows = parsedCsv.rows;
	const dataRowOffset = options.headers ? 1 : 0;
	const headerValues = options.headers ? (sourceRows[0] ?? []) : [];

	progress(12, 'Menyiapkan worksheet…');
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

	const dataRows = sourceRows.slice(dataRowOffset);
	const headerForColumn = (index: number) => String(headerValues[index] ?? '');
	for (let start = 0; start < dataRows.length; start += 2500) {
		const end = Math.min(start + 2500, dataRows.length);
		for (let rowIndex = start; rowIndex < end; rowIndex += 1) {
			const source = dataRows[rowIndex];
			worksheet.addRow(
				Array.from({ length: columnCount }, (_, columnIndex) =>
					inferCellValue(
						source[columnIndex] ?? '',
						options.headers ? headerForColumn(columnIndex) : ''
					)
				)
			);
		}
		progress(15 + Math.round((end / Math.max(dataRows.length, 1)) * 58), 'Menyusun data Excel…');
		await new Promise((resolve) => setTimeout(resolve, 0));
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
			rows: dataRows.length,
			columns: columnCount,
			sheetName: options.sheetName.trim()
		},
		[transferable]
	);
}

async function handleRequest(event: MessageEvent<WorkerRequest>) {
	try {
		if (event.data.type === 'parse') {
			await parseFile(event.data.file, event.data.encoding, event.data.delimiter);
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
