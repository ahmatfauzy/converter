export type EncodingChoice = 'auto' | 'utf-8' | 'windows-1252' | 'utf-16le' | 'utf-16be';
export type CsvEncoding = Exclude<EncodingChoice, 'auto'>;
export type DelimiterChoice = 'auto' | ',' | ';' | '\t' | '|';

export const MAX_EXCEL_ROWS = 1_048_576;
export const MAX_EXCEL_COLUMNS = 16_384;
export const MAX_CSV_FILE_SIZE = 50 * 1024 * 1024;
export const MAX_CSV_BATCH_SIZE = 100 * 1024 * 1024;

export interface ParsedCsv {
	rows: string[][];
	encoding: CsvEncoding;
	delimiter: Exclude<DelimiterChoice, 'auto'>;
	columnCount: number;
}

export function decodeCsv(
	bytes: Uint8Array,
	choice: EncodingChoice
): { text: string; encoding: CsvEncoding } {
	let encoding: CsvEncoding = choice === 'auto' ? 'utf-8' : choice;
	let offset = 0;

	if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
		if (choice === 'auto') encoding = 'utf-8';
		offset = 3;
	} else if (bytes[0] === 0xff && bytes[1] === 0xfe) {
		if (choice === 'auto') encoding = 'utf-16le';
		offset = 2;
	} else if (bytes[0] === 0xfe && bytes[1] === 0xff) {
		if (choice === 'auto') encoding = 'utf-16be';
		offset = 2;
	}

	const content = bytes.subarray(offset);
	if (choice === 'auto' && offset === 0) {
		try {
			return { text: new TextDecoder('utf-8', { fatal: true }).decode(content), encoding: 'utf-8' };
		} catch {
			encoding = 'windows-1252';
		}
	}

	try {
		return { text: new TextDecoder(encoding).decode(content), encoding };
	} catch {
		throw new Error(`Encoding ${encoding} tidak didukung oleh browser ini.`);
	}
}

export function parseCsvText(
	text: string,
	delimiter: string,
	tolerateUnclosedQuote = false
): string[][] {
	if (delimiter.length !== 1) throw new Error('Pemisah CSV harus satu karakter.');

	const rows: string[][] = [];
	let row: string[] = [];
	let cell = '';
	let inQuotes = false;
	let afterQuote = false;
	let fieldStarted = false;
	let index = text.charCodeAt(0) === 0xfeff ? 1 : 0;

	const pushCell = () => {
		row.push(cell);
		cell = '';
		fieldStarted = false;
		if (row.length > MAX_EXCEL_COLUMNS) {
			throw new Error(
				`CSV memiliki lebih dari batas Excel, yaitu ${MAX_EXCEL_COLUMNS.toLocaleString()} kolom.`
			);
		}
	};

	const pushRow = () => {
		pushCell();
		rows.push(row);
		row = [];
		if (rows.length > MAX_EXCEL_ROWS) {
			throw new Error(
				`CSV memiliki lebih dari batas Excel, yaitu ${MAX_EXCEL_ROWS.toLocaleString()} baris.`
			);
		}
	};

	while (index < text.length) {
		const char = text[index];

		if (inQuotes) {
			if (char === '"' && text[index + 1] === '"') {
				cell += '"';
				index += 2;
				continue;
			}
			if (char === '"') {
				inQuotes = false;
				afterQuote = true;
				index += 1;
				continue;
			}
			if (char === '\r' && text[index + 1] === '\n') {
				cell += '\r\n';
				index += 2;
				continue;
			}
			cell += char;
			index += 1;
			continue;
		}
		if (afterQuote) {
			if (char === delimiter) {
				pushCell();
				afterQuote = false;
				index += 1;
				continue;
			}
			if (char === '\r' || char === '\n') {
				pushRow();
				afterQuote = false;
				if (char === '\r' && text[index + 1] === '\n') index += 2;
				else index += 1;
				continue;
			}
			if (char === ' ' || char === '\t') {
				cell += char;
				index += 1;
				continue;
			}
			throw new Error('Ada karakter setelah tanda kutip penutup pada CSV.');
		}

		if (char === '"' && !fieldStarted && cell.length === 0) {
			inQuotes = true;
			fieldStarted = true;
			index += 1;
			continue;
		}
		if (char === delimiter) {
			pushCell();
			index += 1;
			continue;
		}
		if (char === '\r' || char === '\n') {
			pushRow();
			if (char === '\r' && text[index + 1] === '\n') index += 2;
			else index += 1;
			continue;
		}

		cell += char;
		fieldStarted = true;
		index += 1;
	}

	if (inQuotes && !tolerateUnclosedQuote)
		throw new Error('Ada tanda kutip CSV yang belum ditutup.');
	if (fieldStarted || cell.length > 0 || row.length > 0) {
		pushCell();
		rows.push(row);
	}

	return rows;
}

export function detectDelimiter(text: string): Exclude<DelimiterChoice, 'auto'> {
	const sample = text.slice(0, 128_000);
	const candidates: Exclude<DelimiterChoice, 'auto'>[] = [',', ';', '\t', '|'];
	let best = candidates[0];
	let bestScore = Number.NEGATIVE_INFINITY;

	for (const delimiter of candidates) {
		let rows: string[][];
		try {
			rows = parseCsvText(sample, delimiter, true).slice(0, 60);
		} catch {
			continue;
		}
		if (rows.length === 0) continue;

		const widths = new Map<number, number>();
		for (const candidateRow of rows)
			widths.set(candidateRow.length, (widths.get(candidateRow.length) ?? 0) + 1);
		const [commonWidth, commonCount] = [...widths.entries()].sort((a, b) => b[1] - a[1])[0];
		const consistency = commonCount / rows.length;
		const score =
			commonWidth > 1 ? (commonWidth - 1) * 100 + consistency * 40 + rows.length / 10 : consistency;
		if (score > bestScore) {
			best = delimiter;
			bestScore = score;
		}
	}

	return best;
}

export function parseCsvBytes(
	bytes: Uint8Array,
	encodingChoice: EncodingChoice,
	delimiterChoice: DelimiterChoice
): ParsedCsv {
	if (bytes.length === 0) throw new Error('File CSV kosong.');
	const { text, encoding } = decodeCsv(bytes, encodingChoice);
	const delimiter = delimiterChoice === 'auto' ? detectDelimiter(text) : delimiterChoice;
	const rows = parseCsvText(text, delimiter);
	if (rows.length === 0) throw new Error('File CSV tidak berisi baris data.');
	const columnCount = rows.reduce((count, candidateRow) => Math.max(count, candidateRow.length), 0);
	if (columnCount > MAX_EXCEL_COLUMNS) {
		throw new Error(
			`CSV memiliki lebih dari batas Excel, yaitu ${MAX_EXCEL_COLUMNS.toLocaleString()} kolom.`
		);
	}
	return { rows, encoding, delimiter, columnCount };
}

const identifierHeader =
	/(?:^|[\s_-])(id|identifier|code|zip|postal|postcode|phone|telephone|mobile|account|sku|barcode|tracking|invoice|reference|ref|number|no)(?:$|[\s_-])/i;

function removeNumericLeadingZeroes(value: string): string {
	const match = /^(-?)0+(\d+)(\.\d+)?$/.exec(value);
	if (!match) return value;

	const integerDigits = match[2].replace(/^0+/, '') || '0';
	const sign = Number(value) === 0 ? '' : match[1];
	return `${sign}${integerDigits}${match[3] ?? ''}`;
}

export function inferCellValue(value: string, header = ''): string | number | null {
	if (value === '') return null;
	if (/^[=+@]/.test(value)) return value;
	const normalizedValue = removeNumericLeadingZeroes(value);
	if (identifierHeader.test(header.trim())) return normalizedValue;

	const integerMatch = /^(-?)(0|[1-9]\d*)$/.exec(normalizedValue);
	if (integerMatch) {
		const digits = integerMatch[2];
		if (digits.length > 15) return normalizedValue;
		const number = Number(normalizedValue);
		if (Number.isSafeInteger(number)) return number;
		return normalizedValue;
	}

	const decimalMatch = /^-?(?:0|[1-9]\d*)\.\d+$/.exec(normalizedValue);
	if (decimalMatch) {
		const significantDecimalDigits = normalizedValue.replace(/[-.]/g, '').replace(/^0+/, '').length;
		if (significantDecimalDigits <= 15) {
			const number = Number(normalizedValue);
			if (Number.isFinite(number)) return number;
		}
	}

	return normalizedValue;
}

export function inferCellNumberFormat(value: string, header = ''): string | undefined {
	if (value === '' || /^[=+@]/.test(value) || identifierHeader.test(header.trim()))
		return undefined;

	const normalizedValue = removeNumericLeadingZeroes(value);
	const decimal = /^-?(?:0|[1-9]\d*)\.(\d+)$/.exec(normalizedValue);
	if (!decimal) return undefined;

	const significantDigits = normalizedValue.replace(/[-.]/g, '').replace(/^0+/, '').length;
	if (significantDigits > 15 || !Number.isFinite(Number(normalizedValue))) return undefined;
	return `0.${'0'.repeat(decimal[1].length)}`;
}

export function formatCellValueForPreview(value: string, header = ''): string {
	const inferred = inferCellValue(value, header);
	if (inferred === null) return '';
	if (typeof inferred === 'number' && inferCellNumberFormat(value, header)) {
		return removeNumericLeadingZeroes(value);
	}
	return String(inferred);
}

export function validateCsvFiles(files: readonly Pick<File, 'name' | 'size'>[]): string | null {
	for (const file of files) {
		if (!file.name.toLowerCase().endsWith('.csv')) {
			return `${file.name} bukan file CSV. Pilih file dengan ekstensi .csv.`;
		}
		if (file.size === 0) return `${file.name} kosong. Pilih file yang memiliki data.`;
		if (file.size > MAX_CSV_FILE_SIZE) {
			return `${file.name} melebihi batas ukuran ${formatFileSize(MAX_CSV_FILE_SIZE)}.`;
		}
	}
	const totalSize = files.reduce((total, file) => total + file.size, 0);
	if (totalSize > MAX_CSV_BATCH_SIZE) {
		return `Total ukuran file melebihi batas batch ${formatFileSize(MAX_CSV_BATCH_SIZE)}. Pilih file dengan total ukuran yang lebih kecil.`;
	}
	return null;
}

export function validateWorksheetName(value: string): string | null {
	const name = value.trim();
	if (!name) return 'Nama worksheet harus diisi.';
	if (name.length > 31) return 'Nama worksheet maksimal 31 karakter.';
	if (['\\', '/', '?', '*', '[', ']', ':'].some((character) => name.includes(character)))
		return 'Nama worksheet tidak boleh memuat \\, /, ?, *, [, ], atau :.';
	if (name.startsWith("'") || name.endsWith("'"))
		return 'Nama worksheet tidak boleh diawali atau diakhiri tanda petik.';
	return null;
}

export function validateOutputFilename(value: string): string | null {
	const name = value.trim();
	if (!name) return 'Nama file Excel harus diisi.';
	if (/[\\/:*?"<>|]/.test(name) || [...name].some((character) => character.charCodeAt(0) < 32))
		return 'Nama file tidak boleh memuat karakter \\, /, :, *, ?, ", <, >, atau |.';
	if (/\.csv$/i.test(name)) return 'Gunakan nama file Excel, bukan ekstensi .csv.';
	return null;
}

export function toXlsxFilename(value: string): string {
	const name = value.trim().replace(/\.xlsx$/i, '');
	return `${name}.xlsx`;
}

export function formatFileSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
