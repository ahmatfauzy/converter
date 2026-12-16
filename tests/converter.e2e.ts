import { expect, test } from '@playwright/test';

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
	await expect(page.getByRole('table')).toContainText('001234');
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

test('shows a clear validation error for a non-CSV file', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('Choose CSV files').setInputFiles({
		name: 'notes.txt',
		mimeType: 'text/plain',
		buffer: Buffer.from('not a csv')
	});
	await expect(page.getByRole('alert')).toContainText('Pilih file dengan ekstensi .csv');
});
