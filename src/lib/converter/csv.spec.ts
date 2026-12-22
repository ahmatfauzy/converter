import { describe, expect, it } from 'vitest';
import {
	decodeCsv,
	detectDelimiter,
	formatCellValueForPreview,
	inferCellNumberFormat,
	inferCellValue,
	MAX_CSV_BATCH_SIZE,
	MAX_CSV_FILE_SIZE,
	parseCsvBytes,
	parseCsvText,
	validateCsvFiles,
	validateWorksheetName
} from './csv';

describe('CSV parsing', () => {
	it('handles delimiters, escaped quotes, CRLF and quoted multiline fields', () => {
		expect(
			parseCsvText('name,description\r\n"Mira","first line\r\nsecond ""quoted"" line"\r\n', ',')
		).toEqual([
			['name', 'description'],
			['Mira', 'first line\r\nsecond "quoted" line']
		]);
	});

	it('preserves empty fields and does not add a row after a trailing newline', () => {
		expect(parseCsvText('a,,c\n1,2,\n', ',')).toEqual([
			['a', '', 'c'],
			['1', '2', '']
		]);
	});

	it('rejects an unclosed quoted field', () => {
		expect(() => parseCsvText('name,notes\nMira,"unfinished', ',')).toThrow('belum ditutup');
	});

	it('rejects characters after a closing quote instead of silently joining them', () => {
		expect(() => parseCsvText('name,notes\nMira,"quoted"changed', ',')).toThrow(
			'setelah tanda kutip penutup'
		);
	});

	it('detects semicolon, tab and pipe delimiters outside quoted content', () => {
		expect(detectDelimiter('name;note\nA;"x;y"\nB;z')).toBe(';');
		expect(detectDelimiter('name\tvalue\nA\t1')).toBe('\t');
		expect(detectDelimiter('name|value\nA|1')).toBe('|');
	});

	it('detects UTF-8 BOM and Windows-1252 when UTF-8 is invalid', () => {
		const utf8 = new Uint8Array([0xef, 0xbb, 0xbf, 0x6e, 0x61, 0x6d, 0x65]);
		expect(decodeCsv(utf8, 'auto')).toEqual({ text: 'name', encoding: 'utf-8' });

		const windows1252 = new Uint8Array([0x63, 0x61, 0x66, 0xe9]);
		expect(decodeCsv(windows1252, 'auto')).toEqual({ text: 'café', encoding: 'windows-1252' });
	});

	it('parses a CSV using an explicitly selected alternative encoding', () => {
		const utf16le = new Uint8Array([0xff, 0xfe, 0x6e, 0x00, 0x61, 0x00, 0x6d, 0x00, 0x65, 0x00]);
		expect(parseCsvBytes(utf16le, 'auto', 'auto')).toMatchObject({
			rows: [['name']],
			encoding: 'utf-16le',
			columnCount: 1
		});
	});
});

describe('safe Excel cell values', () => {
	it('removes numeric leading zeroes while preserving identifier text and numeric precision', () => {
		expect(inferCellValue('01')).toBe(1);
		expect(inferCellValue('00123')).toBe(123);
		expect(inferCellValue('01', 'Customer ID')).toBe('1');
		expect(inferCellValue('01.50')).toBe(1.5);
		expect(inferCellValue('01.20')).toBe(1.2);
		expect(inferCellValue('01.20', 'Customer ID')).toBe('1.20');
		expect(inferCellValue('001A')).toBe('001A');
		expect(inferCellValue('000')).toBe(0);
		expect(inferCellValue('1234567890123456')).toBe('1234567890123456');
		expect(inferCellValue('12345', 'Customer ID')).toBe('12345');
		expect(inferCellValue('0001234567890123456')).toBe('1234567890123456');
	});

	it('exports safe integers and decimals as numbers', () => {
		expect(inferCellValue('125000', 'Price')).toBe(125000);
		expect(inferCellValue('10')).toBe(10);
		expect(inferCellValue('-24')).toBe(-24);
		expect(inferCellValue('12.50', 'Amount')).toBe(12.5);
		expect(inferCellNumberFormat('01.20')).toBe('0.00');
		expect(inferCellNumberFormat('1.200')).toBe('0.000');
		expect(inferCellNumberFormat('10')).toBeUndefined();
		expect(inferCellNumberFormat('01.20', 'Customer ID')).toBeUndefined();
	});

	it('keeps formula-like text as text and empty cells blank', () => {
		expect(inferCellValue('=SUM(A1:A2)')).toBe('=SUM(A1:A2)');
		expect(inferCellValue('+cmd|/C calc.exe')).toBe('+cmd|/C calc.exe');
		expect(inferCellValue('')).toBeNull();
	});

	it('shows preview values as they will appear in Excel', () => {
		expect(formatCellValueForPreview('01')).toBe('1');
		expect(formatCellValueForPreview('10')).toBe('10');
		expect(formatCellValueForPreview('1.20')).toBe('1.20');
		expect(formatCellValueForPreview('01.20')).toBe('1.20');
		expect(formatCellValueForPreview('01.20', 'Customer ID')).toBe('1.20');
		expect(formatCellValueForPreview('=A1+1')).toBe('=A1+1');
	});

	it('validates per-file and total batch size limits', () => {
		expect(validateCsvFiles([{ name: 'a.csv', size: MAX_CSV_FILE_SIZE }])).toBeNull();
		expect(
			validateCsvFiles([
				{ name: 'a.csv', size: MAX_CSV_FILE_SIZE },
				{ name: 'b.csv', size: MAX_CSV_BATCH_SIZE - MAX_CSV_FILE_SIZE }
			])
		).toBeNull();
		expect(
			validateCsvFiles([
				{ name: 'a.csv', size: 40 * 1024 * 1024 },
				{ name: 'b.csv', size: 40 * 1024 * 1024 },
				{ name: 'c.csv', size: 20 * 1024 * 1024 + 1 }
			])
		).toContain('Total ukuran file melebihi batas batch');
		expect(validateCsvFiles([{ name: 'large.csv', size: MAX_CSV_FILE_SIZE + 1 }])).toContain(
			'melebihi batas ukuran'
		);
	});

	it('validates worksheet names against Excel restrictions', () => {
		expect(validateWorksheetName('Quarter 1')).toBeNull();
		expect(validateWorksheetName('Sales/2026')).toContain('tidak boleh');
		expect(validateWorksheetName('x'.repeat(32))).toContain('31 karakter');
	});
});
