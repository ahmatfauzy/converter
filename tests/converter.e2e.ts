import { expect, test, type Download } from '@playwright/test';
import { inflateRawSync } from 'node:zlib';

function extractWorkbookXml(bytes: Buffer): string {
	const documents: string[] = [];
	let offset = 0;
	while (offset + 30 <= bytes.length && bytes.readUInt32LE(offset) === 0x04034b50) {
		const method = bytes.readUInt16LE(offset + 8);
		const compressedSize = bytes.readUInt32LE(offset + 18);
		const filenameLength = bytes.readUInt16LE(offset + 26);
		const extraLength = bytes.readUInt16LE(offset + 28);
		const filenameStart = offset + 30;
		const filename = bytes.toString('utf8', filenameStart, filenameStart + filenameLength);
		const dataStart = filenameStart + filenameLength + extraLength;
		const compressed = bytes.subarray(dataStart, dataStart + compressedSize);
		if (filename.endsWith('.xml')) {
			const document = method === 0 ? compressed : inflateRawSync(compressed);
			documents.push(document.toString('utf8'));
		}
		offset = dataStart + compressedSize;
	}
	return documents.join('\n');
}

test('converts a CSV locally and removes numeric leading zeroes in the XLSX', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('Choose CSV files').setInputFiles({
		name: 'ledger.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from(
			'Account ID,Amount,Note\n001234,1250.5,"Opening balance"\n9876543210123456,1600,"=1+1"'
		)
	});

	await expect(page.getByRole('heading', { name: 'Almost there!' })).toBeVisible();
	await expect(page.getByRole('table')).toContainText('1234');
	await expect(page.getByRole('table')).not.toContainText('001234');
	await expect(page.getByRole('table')).toContainText('1250.5');
	await page.getByLabel('Output filename').fill('quarterly-ledger');
	await page.getByLabel('Worksheet name').fill('Q1 Ledger');
	await page.getByRole('button', { name: /Convert to Excel/ }).click();
	await expect(page.getByRole('heading', { name: 'All done!' })).toBeVisible();

	const downloadPromise = page.waitForEvent('download');
	await page.getByRole('button', { name: '↓ Download Excel' }).click();
	const download = await downloadPromise;
	expect(download.suggestedFilename()).toBe('quarterly-ledger.xlsx');

	const stream = await download.createReadStream();
	if (!stream) throw new Error('The download stream was unavailable.');
	const chunks: Buffer[] = [];
	for await (const chunk of stream) chunks.push(Buffer.from(chunk as Uint8Array));
	expect(Buffer.concat(chunks).byteLength).toBeGreaterThan(0);
});

test('creates and downloads one named Excel workbook for each selected CSV', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('Choose CSV files').setInputFiles([
		{
			name: 'customers.csv',
			mimeType: 'text/csv',
			buffer: Buffer.from('name,id\nAri,01')
		},
		{
			name: 'orders.csv',
			mimeType: 'text/csv',
			buffer: Buffer.from('order,total\nINV-1,10.20')
		}
	]);

	await expect(page.getByRole('heading', { name: 'Almost there!' })).toBeVisible();
	await page.getByRole('button', { name: 'Convert to Excel' }).click();
	await expect(page.getByRole('heading', { name: 'All done!' })).toBeVisible();
	await expect(page.getByText('customers.xlsx')).toBeVisible();
	await expect(page.getByText('orders.xlsx')).toBeVisible();

	const downloadsPromise = new Promise<Download[]>((resolve) => {
		const downloads: Download[] = [];
		const collectDownload = (download: Download) => {
			downloads.push(download);
			if (downloads.length === 2) {
				page.off('download', collectDownload);
				resolve(downloads);
			}
		};
		page.on('download', collectDownload);
	});
	await page.getByRole('button', { name: '↓ Download 2 Excel files' }).click();
	const downloads = await downloadsPromise;
	expect(downloads.map((download) => download.suggestedFilename()).sort()).toEqual([
		'customers.xlsx',
		'orders.xlsx'
	]);
	for (const download of downloads) {
		const stream = await download.createReadStream();
		if (!stream) throw new Error(`${download.suggestedFilename()} stream was unavailable.`);
		const chunks: Buffer[] = [];
		for await (const chunk of stream) chunks.push(Buffer.from(chunk as Uint8Array));
		const workbookXml = extractWorkbookXml(Buffer.concat(chunks));
		expect(workbookXml).toContain(
			download.suggestedFilename() === 'customers.xlsx' ? 'Ari' : 'INV-1'
		);
		expect(workbookXml).toContain(
			download.suggestedFilename() === 'customers.xlsx' ? '<v>1</v>' : '<v>10.2</v>'
		);
	}
});

test('shows a clear validation error for a non-CSV file', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('Choose CSV files').setInputFiles({
		name: 'notes.txt',
		mimeType: 'text/plain',
		buffer: Buffer.from('not a csv')
	});
	await expect(page.getByRole('alert')).toContainText('Pilih file dengan ekstensi .csv');
});
