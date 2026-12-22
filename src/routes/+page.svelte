<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { Confetti } from 'svelte-confetti';
	import StepIndicator from '#lib/components/flipsheet/StepIndicator.svelte';
	import {
		formatCellValueForPreview,
		formatFileSize,
		MAX_CSV_BATCH_SIZE,
		MAX_CSV_FILE_SIZE,
		validateOutputFilename,
		validateCsvFiles,
		validateWorksheetName,
		type DelimiterChoice,
		type EncodingChoice
	} from '#lib/converter/csv.ts';

	type PageState = 'landing' | 'workspace' | 'success';
	type WorkerRequest =
		| { type: 'parse'; files: File[]; encoding: EncodingChoice; delimiter: DelimiterChoice }
		| { type: 'convert'; filename: string; sheetName: string; headers: boolean; autoFit: boolean };
	type WorkerMessage =
		| { type: 'progress'; percent: number; message: string }
		| {
				type: 'parsed';
				files: ParsedFile[];
		  }
		| {
				type: 'converted';
				files: Array<{
					buffer: ArrayBuffer;
					filename: string;
					size: number;
					rows: number;
					columns: number;
				}>;
		  }
		| { type: 'error'; message: string };
	type GeneratedFile = {
		blob: Blob;
		filename: string;
		size: number;
		rows: number;
		columns: number;
	};
	type ParsedFile = {
		name: string;
		encoding: Exclude<EncodingChoice, 'auto'>;
		delimiter: Exclude<DelimiterChoice, 'auto'>;
		rowCount: number;
		columnCount: number;
		previewRows: string[][];
	};
	type ParseResult = Extract<WorkerMessage, { type: 'parsed' }>;
	type ConvertResult = Extract<WorkerMessage, { type: 'converted' }>;
	type GsapInstance = typeof import('gsap').gsap;
	let pageState = $state<PageState>('landing');
	let conversionWorker: Worker | undefined;
	let animationRoot = $state<HTMLElement | undefined>(undefined);
	let gsap = $state<GsapInstance | null>(null);
	let prefersReducedMotion = $state(false);
	let filePicker = $state<HTMLInputElement | undefined>(undefined);
	let selectedFiles = $state<File[]>([]);
	let parsedFiles = $state<ParsedFile[]>([]);
	let activeFileIndex = $state(0);
	let parsedData = $derived(parsedFiles[activeFileIndex] ?? null);
	let generatedFiles = $state<GeneratedFile[]>([]);
	let sheetName = $state('Sheet1');
	let filenameInput = $state('');
	let encodingChoice = $state<EncodingChoice>('auto');
	let delimiterChoice = $state<DelimiterChoice>('auto');
	let firstRowIsHeader = $state(true);
	let autoFitColumns = $state(true);
	let parseReady = $state(false);
	let isWorking = $state(false);
	let isDragging = $state(false);
	let progressPercent = $state(0);
	let progressMessage = $state('');
	let errorMessage = $state('');
	let operation: 'parse' | 'convert' | null = $state(null);

	let previewHeaders = $derived.by(() => {
		const current = parsedData;
		if (!current) return [];
		if (firstRowIsHeader && current.previewRows.length > 0) {
			return Array.from(
				{ length: current.columnCount },
				(_, index) => current.previewRows[0][index] ?? `Column ${index + 1}`
			);
		}
		return Array.from({ length: current.columnCount }, (_, index) => `Column ${index + 1}`);
	});
	let previewRows = $derived.by(() => {
		const current = parsedData;
		if (!current) return [];
		const firstDataRow = firstRowIsHeader ? 1 : 0;
		return current.previewRows.slice(firstDataRow, firstDataRow + 5);
	});
	let validFilename = $derived(selectedFiles.length > 1 || !validateOutputFilename(filenameInput));
	let validSheetName = $derived(selectedFiles.length > 1 || !validateWorksheetName(sheetName));
	let canConvert = $derived(parseReady && !isWorking && validFilename && validSheetName);

	onMount(() => {
		let disposed = false;
		let media: ReturnType<GsapInstance['matchMedia']> | undefined;

		void import('gsap').then((module) => {
			if (disposed) return;

			gsap = module.gsap;
			media = module.gsap.matchMedia();
			media.add(
				{
					reduceMotion: '(prefers-reduced-motion: reduce)',
					noPreference: '(prefers-reduced-motion: no-preference)'
				},
				(context) => {
					prefersReducedMotion = Boolean(context.conditions?.reduceMotion);
				}
			);
		});

		return () => {
			disposed = true;
			media?.revert();
		};
	});

	$effect(() => {
		const root = animationRoot;
		const currentState = pageState;
		const animation = gsap;
		if (!animation || !root || prefersReducedMotion) return;

		const context = animation.context(() => {
			const timeline = animation.timeline({ defaults: { duration: 0.38, ease: 'power2.out' } });

			if (currentState === 'landing') {
				timeline
					.from('.ribbon', { autoAlpha: 0, y: 10, scale: 0.96 })
					.from('h1', { autoAlpha: 0, y: 14, duration: 0.45 }, '-=0.18')
					.from('.hero p', { autoAlpha: 0, y: 8, duration: 0.32 }, '-=0.24')
					.from(
						'.sticker',
						{ autoAlpha: 0, y: -8, scale: 0.82, stagger: 0.08, ease: 'back.out(1.5)' },
						'-=0.12'
					)
					.from('.upload-panel', { y: 16, duration: 0.42 }, '-=0.1')
					.from(
						'.benefits article',
						{ autoAlpha: 0, y: 9, stagger: 0.07, duration: 0.3 },
						'-=0.16'
					);
				return;
			}

			if (currentState === 'workspace') {
				timeline
					.from('.compact-hero h1', { autoAlpha: 0, y: 12 })
					.from('.compact-hero p', { autoAlpha: 0, y: 7, duration: 0.3 }, '-=0.2')
					.from('.file-card', { autoAlpha: 0, y: 10, duration: 0.34 }, '-=0.1')
					.from('.section-title', { autoAlpha: 0, y: 7, stagger: 0.08, duration: 0.28 }, '-=0.12')
					.from('.table-wrap, .preview-loading', { autoAlpha: 0, y: 8, duration: 0.3 }, '-=0.12');
				return;
			}

			timeline
				.from('.checkmark', {
					autoAlpha: 0,
					scale: 0.65,
					rotation: -12,
					ease: 'back.out(1.7)',
					duration: 0.56
				})
				.from(
					'.celebration .confetti',
					{ autoAlpha: 0, y: -12, scale: 0.4, rotation: -18, stagger: 0.045, duration: 0.32 },
					'-=0.34'
				)
				.from(
					'.success h1, .success > p',
					{ autoAlpha: 0, y: 8, stagger: 0.06, duration: 0.28 },
					'-=0.2'
				)
				.from('.success-file', { autoAlpha: 0, y: 10, duration: 0.3 }, '-=0.1')
				.from(
					'.download-button, .another-button',
					{ autoAlpha: 0, y: 6, stagger: 0.06, duration: 0.24 },
					'-=0.08'
				);
		}, root);

		return () => context.revert();
	});

	function ensureWorker() {
		if (!conversionWorker) {
			conversionWorker = new Worker(
				new URL('../lib/converter/conversion.worker.ts', import.meta.url),
				{
					type: 'module'
				}
			);
		}
		return conversionWorker;
	}

	function sendToWorker(request: WorkerRequest): Promise<ParseResult | ConvertResult> {
		const worker = ensureWorker();
		return new Promise((resolve, reject) => {
			const cleanup = () => {
				worker.removeEventListener('message', handleMessage);
				worker.removeEventListener('error', handleError);
			};
			const handleMessage = (event: MessageEvent<WorkerMessage>) => {
				const message = event.data;
				if (message.type === 'progress') {
					progressPercent = message.percent;
					progressMessage = message.message;
					return;
				}
				cleanup();
				if (message.type === 'error') reject(new Error(message.message));
				else resolve(message);
			};
			const handleError = (event: ErrorEvent) => {
				cleanup();
				reject(new Error(event.message || 'Worker gagal memproses file.'));
			};
			worker.addEventListener('message', handleMessage);
			worker.addEventListener('error', handleError);
			try {
				const message =
					request.type === 'parse' ? { ...request, files: Array.from(request.files) } : request;
				worker.postMessage(message);
			} catch (error) {
				cleanup();
				reject(error instanceof Error ? error : new Error('Worker gagal menerima file.'));
			}
		});
	}

	function formatDelimiter(delimiter: string) {
		if (delimiter === '\t') return 'Tab';
		if (delimiter === ',') return 'Comma (,)';
		if (delimiter === ';') return 'Semicolon (;)';
		return 'Pipe (|)';
	}

	function formatEncoding(encoding: string) {
		if (encoding === 'windows-1252') return 'Windows-1252';
		if (encoding === 'utf-16le') return 'UTF-16 LE';
		if (encoding === 'utf-16be') return 'UTF-16 BE';
		return 'UTF-8';
	}

	async function parseCurrentFiles(returnToWorkspace: boolean) {
		if (selectedFiles.length === 0) return;
		parseReady = false;
		parsedFiles = [];
		isWorking = true;
		operation = 'parse';
		progressPercent = 4;
		progressMessage = 'Menyiapkan pembacaan CSV…';
		errorMessage = '';
		try {
			const result = await sendToWorker({
				type: 'parse',
				files: selectedFiles,
				encoding: encodingChoice,
				delimiter: delimiterChoice
			});
			if (result.type !== 'parsed') throw new Error('Pratinjau CSV tidak dapat dibuat.');
			parsedFiles = result.files;
			activeFileIndex = 0;
			parseReady = true;
			progressPercent = 100;
			progressMessage = 'File siap dikonversi.';
			pageState = 'workspace';
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'File CSV gagal dibaca.';
			pageState = returnToWorkspace ? 'workspace' : 'landing';
		} finally {
			isWorking = false;
			operation = null;
		}
	}

	async function chooseFiles(files: File[]) {
		if (files.length === 0 || isWorking) return;
		errorMessage = '';
		const validationError = validateCsvFiles(files);
		if (validationError) {
			errorMessage = validationError;
			return;
		}

		selectedFiles = files;
		parsedFiles = [];
		activeFileIndex = 0;
		filenameInput = files.length === 1 ? files[0].name.replace(/\.csv$/i, '') : '';
		sheetName = 'Sheet1';
		encodingChoice = 'auto';
		delimiterChoice = 'auto';
		firstRowIsHeader = true;
		autoFitColumns = true;
		await parseCurrentFiles(false);
	}

	function onFileInput(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		void chooseFiles(Array.from(input.files ?? []));
		input.value = '';
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		isDragging = false;
		void chooseFiles(Array.from(event.dataTransfer?.files ?? []));
	}

	function reparseForSettings() {
		if (selectedFiles.length > 0 && !isWorking) void parseCurrentFiles(true);
	}

	async function convertFile() {
		if (selectedFiles.length === 0 || !parseReady || isWorking) return;
		const nameError = selectedFiles.length === 1 ? validateOutputFilename(filenameInput) : null;
		const sheetError = validateWorksheetName(sheetName);
		if (nameError || sheetError) {
			errorMessage = nameError ?? sheetError ?? 'Periksa kembali pengaturan file.';
			return;
		}

		errorMessage = '';
		isWorking = true;
		operation = 'convert';
		progressPercent = 5;
		progressMessage = 'Menyiapkan file Excel…';
		try {
			const result = await sendToWorker({
				type: 'convert',
				filename: filenameInput,
				sheetName,
				headers: firstRowIsHeader,
				autoFit: autoFitColumns
			});
			if (result.type !== 'converted') throw new Error('File Excel tidak dapat dibuat.');
			generatedFiles = result.files.map((file) => ({
				...file,
				blob: new Blob([file.buffer], {
					type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
				})
			}));
			progressPercent = 100;
			progressMessage = 'File Excel berhasil dibuat.';
			pageState = 'success';
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Konversi gagal. Coba lagi.';
		} finally {
			isWorking = false;
			operation = null;
		}
	}

	function downloadFiles() {
		for (const file of generatedFiles) {
			const url = URL.createObjectURL(file.blob);
			const anchor = document.createElement('a');
			anchor.href = url;
			anchor.download = file.filename;
			anchor.click();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
		}
	}

	function startOver() {
		conversionWorker?.terminate();
		conversionWorker = undefined;
		pageState = 'landing';
		selectedFiles = [];
		parsedFiles = [];
		activeFileIndex = 0;
		generatedFiles = [];
		filenameInput = '';
		sheetName = 'Sheet1';
		encodingChoice = 'auto';
		delimiterChoice = 'auto';
		firstRowIsHeader = true;
		autoFitColumns = true;
		parseReady = false;
		isWorking = false;
		operation = null;
		progressPercent = 0;
		progressMessage = '';
		errorMessage = '';
		if (filePicker) filePicker.value = '';
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	onDestroy(() => conversionWorker?.terminate());
</script>

<svelte:head>
	<title>FlipSheet — CSV to Excel, just like that.</title>
	<meta
		name="description"
		content="Convert CSV files to Excel in your browser. Your files stay on your device."
	/>
</svelte:head>

<header class="site-header" id="top">
	<nav class="site-nav" aria-label="Main navigation">
		<a
			class="brand"
			href="#top"
			onclick={(event) => {
				event.preventDefault();
				startOver();
			}}
			aria-label="FlipSheet home"
		>
			<span class="brand-mark" aria-hidden="true">▦</span>
			<span>Flip<span class="brand-accent">Sheet.</span></span>
		</a>
	</nav>
</header>

<main class="page-main" id="converter" bind:this={animationRoot}>
	{#if pageState === 'landing'}
		<section aria-labelledby="landing-title">
			<div class="hero">
				<span class="ribbon">FREE ONLINE TOOL</span>
				<div class="sticker csv-sticker" aria-hidden="true"><span>☷</span>CSV</div>
				<div class="sticker xlsx-sticker" aria-hidden="true"><span>▦</span>XLSX</div>
				<h1 id="landing-title">Turn your CSV into<br /><em>Excel.</em> <b>Just like that.</b></h1>
				<p>
					Convert your CSV files to Excel in seconds.<br />No accounts. No uploads to servers. No
					hassle.
				</p>
			</div>

			<section class="panel upload-panel" aria-label="Upload CSV files">
				<StepIndicator current={1} />
				<div
					class="drop-zone"
					role="region"
					aria-label="CSV files upload drop zone"
					class:drag-active={isDragging}
					ondragenter={(event) => {
						event.preventDefault();
						isDragging = true;
					}}
					ondragover={(event) => {
						event.preventDefault();
						isDragging = true;
					}}
					ondragleave={(event) => {
						if (event.currentTarget === event.target) isDragging = false;
					}}
					ondrop={onDrop}
				>
					<div class="upload-icon" aria-hidden="true">
						<svg
							width="44"
							height="44"
							viewBox="0 0 48 48"
							fill="none"
							stroke="currentColor"
							stroke-width="3"
							stroke-linecap="round"
							stroke-linejoin="round"
						>
							<path d="M24 33V7M13 18L24 7l11 11M8 29v12h32V29" />
						</svg>
					</div>
					<h2>Drop your CSV files here</h2>
					<p>or select files from your device</p>
					<input
						class="visually-hidden"
						bind:this={filePicker}
						type="file"
						multiple
						accept=".csv,text/csv"
						aria-label="Choose CSV files"
						onchange={onFileInput}
					/>
					<button
						class="button primary"
						type="button"
						disabled={isWorking}
						onclick={() => filePicker?.click()}
					>
						<span aria-hidden="true">＋</span> Choose CSV files
					</button>
					<div class="small">
						Select multiple .csv files · Up to {formatFileSize(MAX_CSV_FILE_SIZE)} each, {formatFileSize(
							MAX_CSV_BATCH_SIZE
						)} total
					</div>
					{#if isWorking && operation === 'parse'}
						<div class="progress-state" aria-live="polite">
							<div class="progress-copy">
								<span>{progressMessage}</span><span>{progressPercent}%</span>
							</div>
							<div
								class="progress-track"
								role="progressbar"
								aria-valuenow={progressPercent}
								aria-valuemin="0"
								aria-valuemax="100"
							>
								<span style:width="{progressPercent}%"></span>
							</div>
						</div>
					{/if}
				</div>
				{#if errorMessage}
					<p class="error-message" role="alert">{errorMessage}</p>
				{/if}
				<div class="panel-foot small">
					<span>✓ Your files stay on your device.</span><span>
						CSV <span aria-hidden="true">→</span> XLSX
					</span>
				</div>
			</section>

			<section class="benefits" id="how" aria-label="How it works">
				<article>
					<span class="benefit-number">01</span>
					<h3>Private by design</h3>
					<p class="small">Processed in your browser.</p>
				</article>
				<article>
					<span class="benefit-number">02</span>
					<h3>Instant conversion</h3>
					<p class="small">Ready in a few clicks.</p>
				</article>
				<article>
					<span class="benefit-number">03</span>
					<h3>Always accessible</h3>
					<p class="small">No account required.</p>
				</article>
			</section>
		</section>
	{:else if pageState === 'workspace'}
		<section aria-labelledby="workspace-title">
			<div class="hero compact-hero">
				<h1 id="workspace-title">Almost <em>there!</em></h1>
				<p>Preview your data and customize your Excel file.</p>
			</div>
			<section class="panel workspace-panel" aria-label="CSV conversion workspace">
				<StepIndicator current={2} />
				{#if selectedFiles.length > 0}
					<div class="selected-files" aria-label="Selected CSV files">
						{#each selectedFiles as file, index (file.name + index)}
							{@const parsedFile = parsedFiles[index]}
							<div class="file-card" class:active-file={activeFileIndex === index}>
								<div class="file-icon" aria-hidden="true">CSV</div>
								<div class="file-info">
									<strong>{file.name}</strong>
									<div class="small">
										{formatFileSize(file.size)}
										{#if parsedFile}
											· {Math.max(
												parsedFile.rowCount - (firstRowIsHeader ? 1 : 0),
												0
											).toLocaleString()} rows · {parsedFile.columnCount.toLocaleString()} columns · {formatDelimiter(
												parsedFile.delimiter
											)} · {formatEncoding(parsedFile.encoding)}
										{/if}
									</div>
								</div>
								{#if selectedFiles.length > 1}
									<button
										class="preview-file-button"
										type="button"
										aria-pressed={activeFileIndex === index}
										disabled={isWorking}
										title={`Preview ${file.name}`}
										onclick={() => (activeFileIndex = index)}
									>
										Preview
									</button>
								{/if}
							</div>
						{/each}
					</div>
					<button
						class="remove-button remove-files-button"
						type="button"
						onclick={startOver}
						disabled={isWorking}
					>
						Remove all files <span aria-hidden="true">×</span>
					</button>

					{#if errorMessage}
						<p class="error-message" role="alert">{errorMessage}</p>
					{/if}

					{#if isWorking}
						<div class="progress-state workspace-progress" aria-live="polite">
							<div class="progress-copy">
								<span>{progressMessage}</span><span>{progressPercent}%</span>
							</div>
							<div
								class="progress-track"
								role="progressbar"
								aria-valuenow={progressPercent}
								aria-valuemin="0"
								aria-valuemax="100"
							>
								<span style:width="{progressPercent}%"></span>
							</div>
						</div>
					{/if}

					<h2 class="section-title">
						Data preview <span class="small">First {previewRows.length} rows</span>
					</h2>
					<p class="preview-hint small">
						Values are shown as they will appear in Excel. Numeric leading zeroes are removed;
						decimal places are preserved.
					</p>
					{#if isWorking && operation === 'parse'}
						<div class="preview-loading" aria-live="polite">Reading CSV data…</div>
					{:else if parsedData}
						<div class="table-wrap" role="region" aria-label="CSV data preview">
							<table>
								<thead>
									<tr>
										<th scope="col">
											#
										</th>{#each previewHeaders as heading, columnIndex (`${columnIndex}:${heading}`)}<th
												scope="col"
												title={heading}
											>
												{heading || `Column ${columnIndex + 1}`}
											</th>{/each}
									</tr>
								</thead>
								<tbody>
									{#each previewRows as row, rowIndex (rowIndex)}
										<tr>
											<th scope="row">
												{rowIndex + 1}
											</th>{#each previewHeaders as heading, columnIndex (`${columnIndex}:${heading}`)}{@const rawValue =
													row[columnIndex] ?? ''}{@const displayValue = formatCellValueForPreview(
													rawValue,
													firstRowIsHeader ? heading : ''
												)}<td
													aria-label={`${heading}: ${displayValue || 'blank'}`}
													title={displayValue === rawValue
														? displayValue
														: `CSV: ${rawValue} → Excel: ${displayValue}`}
												>
													{displayValue || '\u00a0'}
												</td>{/each}
										</tr>
									{:else}
										<tr>
											<td class="empty-preview" colspan={previewHeaders.length + 1}>
												No data rows to preview.
											</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{:else}
						<div class="preview-loading">Adjust the CSV settings to read this file again.</div>
					{/if}

					<h2 class="section-title settings-title">Conversion settings</h2>
					<div class="fields">
						<label>
							Delimiter
							<select
								bind:value={delimiterChoice}
								onchange={reparseForSettings}
								disabled={isWorking}
							>
								<option value="auto">Auto-detect</option>
								<option value=",">Comma (,)</option>
								<option value=";">Semicolon (;)</option>
								<option value="\t">Tab</option>
								<option value="|">Pipe (|)</option>
							</select>
						</label>
						<label>
							Encoding
							<select
								bind:value={encodingChoice}
								onchange={reparseForSettings}
								disabled={isWorking}
							>
								<option value="auto">Auto-detect</option>
								<option value="utf-8">UTF-8</option>
								<option value="windows-1252">Windows-1252</option>
								<option value="utf-16le">UTF-16 LE</option>
								<option value="utf-16be">UTF-16 BE</option>
							</select>
						</label>
						{#if selectedFiles.length === 1}
							<label>
								Output filename
								<span class="input-suffix">
									<input
										bind:value={filenameInput}
										aria-invalid={!validFilename}
										autocomplete="off"
										spellcheck="false"
									/><span>{filenameInput.toLowerCase().endsWith('.xlsx') ? '' : '.xlsx'}</span>
								</span>
							</label>
						{/if}
						{#if selectedFiles.length === 1}
							<label>
								Worksheet name
								<input bind:value={sheetName} maxlength="31" aria-invalid={!validSheetName} />
							</label>
						{/if}
					</div>
					{#if !validFilename || !validSheetName}
						<p class="field-error" role="alert">
							{validateOutputFilename(filenameInput) ??
								(selectedFiles.length === 1 ? validateWorksheetName(sheetName) : null)}
						</p>
					{/if}
					{#if selectedFiles.length > 1}
						<p class="local-note">
							Each CSV will become a separate Excel file with the same filename.
						</p>
					{/if}

					<div class="checks">
						<label>
							<input type="checkbox" bind:checked={firstRowIsHeader} disabled={isWorking} /> First row
							as header
						</label>
						<label>
							<input type="checkbox" bind:checked={autoFitColumns} disabled={isWorking} /> Auto-fit column
							width
						</label>
					</div>

					<div class="actions">
						<button class="button secondary" type="button" onclick={startOver} disabled={isWorking}>
							← Start over
						</button>
						<button
							class="button primary"
							type="button"
							onclick={convertFile}
							disabled={!canConvert}
						>
							{isWorking && operation === 'convert' ? 'Converting…' : 'Convert to Excel'}
							<span aria-hidden="true">→</span>
						</button>
					</div>
					<p class="local-note">
						Safe numbers stay numeric for Excel formats like Accounting. Leading zeroes are removed
						from numbers while trailing decimal zeroes stay visible; long identifiers and
						formula-like values stay as text.
					</p>
				{/if}
			</section>
		</section>
	{:else}
		{#if !prefersReducedMotion}
			<div class="fullscreen-confetti" aria-hidden="true">
				<Confetti
					x={[-5, 5]}
					y={[0, 0.1]}
					delay={[500, 2000]}
					infinite={true}
					duration={5000}
					amount={200}
					fallDistance="100vh"
				/>
			</div>
		{/if}
		<section class="success panel" aria-labelledby="success-title">
			<div class="celebration" aria-hidden="true">
				<div class="checkmark">✓</div>
				<span class="confetti confetti-one"></span>
				<span class="confetti confetti-two"></span>
				<span class="confetti confetti-three"></span>
				<span class="confetti confetti-four"></span>
				<span class="confetti confetti-five"></span>
				<span class="confetti confetti-six"></span>
			</div>
			<h1 id="success-title">All <em>done!</em></h1>
			<p>
				{generatedFiles.length === 1
					? 'Your Excel file is ready to download.'
					: 'Your Excel files are ready to download.'}
			</p>
			{#each generatedFiles as file, index (`${index}:${file.filename}`)}
				<div class="file-card success-file">
					<div class="file-icon xlsx-file" aria-hidden="true">XLSX</div>
					<div class="file-info">
						<strong>{file.filename}</strong>
						<div class="small">
							{formatFileSize(file.size)} · {file.rows.toLocaleString()} rows · {file.columns.toLocaleString()}
							columns
						</div>
					</div>
					<strong class="ready-label"><span aria-hidden="true">✓</span> Ready</strong>
				</div>
			{/each}
			<button class="button primary download-button" type="button" onclick={downloadFiles}>
				↓ Download {generatedFiles.length === 1 ? 'Excel' : `${generatedFiles.length} Excel files`}
			</button>
			<button class="button secondary another-button" type="button" onclick={startOver}>
				Convert another file
			</button>
		</section>
	{/if}
</main>

<footer class="site-footer" id="faq">
	<span>FlipSheet — Simple tools for everyday data.</span>
	<span>FAQ: Files are read and converted locally. They are never uploaded.</span>
</footer>

<style>
	.fullscreen-confetti {
		position: fixed;
		z-index: 20;
		top: -50px;
		left: 0;
		display: flex;
		width: 100vw;
		height: 100vh;
		justify-content: center;
		overflow: hidden;
		pointer-events: none;
	}
	.site-header {
		background: white;
		border-bottom: 1px solid var(--line);
	}
	.site-nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 20px;
		max-width: 1160px;
		margin: auto;
		padding: 20px 28px;
	}
	.brand {
		display: inline-flex;
		align-items: center;
		color: var(--primary-dark);
		font-size: 28px;
		font-weight: 900;
		letter-spacing: -1px;
		text-decoration: none;
	}
	.brand-mark {
		display: inline-grid;
		place-items: center;
		width: 36px;
		height: 36px;
		margin-right: 10px;
		transform: rotate(-6deg);
		border-radius: 10px;
		background: var(--primary);
		color: white;
		font-size: 20px;
	}
	.brand-accent {
		color: var(--coral);
	}
	.page-main {
		width: min(100%, 960px);
		margin: 0 auto;
		padding: 42px 24px 28px;
	}
	.hero {
		position: relative;
		padding: 0 0 30px;
		text-align: center;
	}
	.ribbon {
		display: inline-block;
		padding: 8px 18px;
		border: 1px solid var(--primary-dark);
		background: var(--cream);
		box-shadow: 4px 4px #e8ddbf;
		color: var(--primary-dark);
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 2px;
	}
	h1 {
		margin: 24px 0 16px;
		color: var(--ink);
		font-size: clamp(32px, 5vw, 54px);
		font-weight: 900;
		letter-spacing: -1.8px;
		line-height: 1.12;
	}
	h1 em {
		color: var(--primary-dark);
		font-style: normal;
	}
	h1 b {
		color: var(--coral);
	}
	.hero p,
	.success > p {
		margin: 8px 0;
		color: var(--muted-ink);
		line-height: 1.6;
	}
	.sticker {
		position: absolute;
		top: 95px;
		width: 65px;
		padding: 15px 8px 8px;
		border: 2px solid currentColor;
		border-radius: 10px;
		background: var(--cream);
		font-weight: 900;
		box-shadow: 0 5px 15px rgb(43 168 162 / 10%);
		will-change: transform;
	}
	.sticker span {
		display: block;
		font-size: 25px;
	}
	.csv-sticker {
		left: 5%;
		transform: rotate(-13deg);
		color: var(--coral);
	}
	.xlsx-sticker {
		right: 5%;
		transform: rotate(12deg);
		color: var(--primary-dark);
	}
	.panel {
		padding: 28px;
		border: 1px solid var(--line);
		border-left: 6px solid var(--primary);
		border-radius: 24px;
		background: white;
		box-shadow: var(--card-glow);
	}
	.drop-zone {
		padding: 30px 16px;
		border: 2px dashed var(--primary);
		border-radius: 18px;
		background: var(--cream);
		text-align: center;
		transition:
			background 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}
	.drop-zone.drag-active {
		border-color: var(--primary-dark);
		background: var(--primary-bg);
		box-shadow: var(--teal-glow);
	}
	.upload-icon {
		display: grid;
		place-items: center;
		width: 72px;
		height: 72px;
		margin: auto;
		transform: rotate(-5deg);
		border-radius: 18px;
		background: #d6ede7;
		color: var(--primary-dark);
	}
	h2 {
		margin: 18px 0 4px;
		color: var(--ink);
		font-size: 24px;
		font-weight: 850;
	}
	.drop-zone > p {
		margin: 8px 0;
		color: var(--muted-ink);
		line-height: 1.6;
	}
	.button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: 44px;
		padding: 13px 26px;
		border-radius: 999px;
		font-weight: 800;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			background 180ms ease;
	}
	.button:active:not(:disabled) {
		transform: scale(0.96);
	}
	.button:disabled {
		cursor: not-allowed;
		opacity: 0.62;
	}
	.primary {
		border: 0;
		background: linear-gradient(135deg, var(--gold), #f4c524);
		color: #2c3e50;
		box-shadow: var(--gold-glow);
	}
	.primary:hover:not(:disabled) {
		box-shadow: 0 6px 22px rgb(255 210 63 / 55%);
	}
	.secondary {
		border: 2px solid var(--primary);
		background: white;
		color: var(--primary-dark);
		box-shadow: var(--teal-glow);
	}
	.secondary:hover:not(:disabled) {
		background: var(--primary-bg);
	}
	.drop-zone .primary {
		margin: 18px 0 12px;
	}
	.small {
		color: var(--muted-ink);
		font-size: 12px;
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		clip-path: inset(50%);
	}
	.panel-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-top: 20px;
	}
	.error-message,
	.field-error {
		margin: 12px 0 0;
		padding: 11px 14px;
		border: 1px solid var(--coral);
		border-radius: 8px;
		background: #fff1eb;
		color: #9c3d28;
		font-size: 13px;
		font-weight: 650;
		line-height: 1.5;
	}
	.progress-state {
		width: min(100%, 430px);
		margin: 18px auto 0;
		text-align: left;
	}
	.progress-copy {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		margin-bottom: 7px;
		color: var(--primary-dark);
		font-size: 12px;
		font-weight: 750;
	}
	.progress-track {
		height: 8px;
		overflow: hidden;
		border-radius: 999px;
		background: #dcebe8;
	}
	.progress-track span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #3cc4bd, var(--primary));
		transition: width 180ms ease;
	}
	.benefits {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 16px;
		margin-top: 28px;
	}
	.benefits article {
		padding: 20px;
		border: 1px solid var(--line);
		border-radius: 16px;
		background: white;
	}
	.benefit-number {
		padding: 6px 9px;
		border-radius: 7px;
		background: var(--primary-bg);
		color: var(--primary-dark);
		font-weight: 800;
	}
	.benefits h3 {
		margin: 15px 0 4px;
		color: var(--ink);
		font-size: 16px;
	}
	.benefits p {
		margin: 8px 0;
	}
	.compact-hero {
		padding-bottom: 30px;
	}
	.compact-hero h1 {
		margin: 24px 0 16px;
	}
	.workspace-panel {
		border-left-color: var(--primary);
	}
	.selected-files {
		display: grid;
		gap: 10px;
		margin-bottom: 8px;
	}
	.file-card {
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
		padding: 15px;
		border-radius: 12px;
		background: var(--primary-bg);
	}
	.file-card.active-file {
		border: 1px solid var(--primary);
	}
	.file-icon {
		flex: 0 0 auto;
		padding: 13px 8px;
		border-radius: 8px;
		background: var(--primary-dark);
		color: white;
		font-size: 12px;
		font-weight: 900;
	}
	.file-info {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.file-info strong {
		display: block;
		overflow-wrap: anywhere;
		color: var(--ink);
	}
	.file-info .small {
		margin-top: 4px;
	}
	.remove-button {
		flex: 0 0 auto;
		padding: 8px 0 8px 8px;
		border: 0;
		background: transparent;
		color: var(--coral-dark);
		font-size: 13px;
		font-weight: 750;
	}
	.remove-button span {
		font-size: 19px;
		vertical-align: -1px;
	}
	.remove-files-button {
		display: block;
		margin: 0 0 18px auto;
	}
	.preview-file-button {
		flex: 0 0 auto;
		padding: 8px 12px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: white;
		color: var(--primary-dark);
		font-size: 12px;
		font-weight: 750;
	}
	.preview-file-button[aria-pressed='true'] {
		border-color: var(--primary-dark);
		background: var(--primary-dark);
		color: white;
	}
	.section-title {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
		margin: 25px 0 15px;
		padding-bottom: 12px;
		border-bottom: 2px dashed #a8d5d1;
		color: var(--primary-dark);
		font-size: 18px;
	}
	.table-wrap {
		overflow: auto;
		border: 1px solid var(--line);
		border-radius: 9px;
		outline-offset: 3px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		white-space: nowrap;
		font-size: 13px;
	}
	th,
	td {
		max-width: 320px;
		overflow: hidden;
		padding: 12px 15px;
		text-align: left;
		text-overflow: ellipsis;
	}
	thead th {
		background: var(--primary-dark);
		color: white;
		font-weight: 800;
	}
	tbody th {
		width: 42px;
		color: var(--muted-ink);
		font-weight: 700;
	}
	tbody tr:nth-child(odd) {
		background: #f5faf9;
	}
	.empty-preview {
		color: var(--muted-ink);
		text-align: center;
	}
	.preview-loading {
		padding: 24px;
		border: 1px dashed var(--line);
		border-radius: 9px;
		color: var(--muted-ink);
		text-align: center;
	}
	.settings-title {
		margin-top: 25px;
	}
	.fields {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 16px;
	}
	.fields label {
		display: block;
		color: var(--ink);
		font-size: 13px;
		font-weight: 700;
	}
	.fields input,
	.fields select {
		width: 100%;
		min-width: 0;
		min-height: 44px;
		margin-top: 7px;
		padding: 10px 11px;
		border: 1px solid #e1dccb;
		border-radius: 9px;
		outline: none;
		background: var(--cream);
		color: var(--ink);
	}
	.fields input:focus-visible,
	.fields select:focus-visible {
		border-color: var(--ring);
		box-shadow: var(--focus-glow);
	}
	.fields input[aria-invalid='true'] {
		border-color: var(--coral);
	}
	.input-suffix {
		display: flex;
		align-items: center;
		margin-top: 7px;
		border: 1px solid #e1dccb;
		border-radius: 9px;
		background: var(--cream);
		color: var(--muted-ink);
	}
	.input-suffix input {
		flex: 1;
		width: 1px;
		margin: 0;
		border: 0;
		background: transparent;
	}
	.input-suffix span {
		padding: 0 11px 0 0;
		color: var(--muted-ink);
		font-size: 13px;
	}
	.input-suffix:focus-within {
		border-color: var(--ring);
		box-shadow: var(--focus-glow);
	}
	.input-suffix input:focus-visible {
		box-shadow: none;
	}
	.checks {
		display: flex;
		flex-wrap: wrap;
		gap: 24px;
		margin: 18px 0;
	}
	.checks label {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--ink);
		font-size: 13px;
		font-weight: 700;
	}
	.checks input {
		width: 16px;
		height: 16px;
		accent-color: var(--primary);
	}
	.actions {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-top: 20px;
	}
	.local-note {
		margin: 14px 0 0;
		color: var(--muted-ink);
		font-size: 12px;
		line-height: 1.5;
		text-align: center;
	}
	.success {
		max-width: 620px;
		margin: 25px auto;
		padding-bottom: 34px;
		border-left: 1px solid var(--line);
		text-align: center;
	}
	.celebration {
		position: relative;
		width: 88px;
		height: 88px;
		margin: 0 auto;
	}
	.checkmark {
		display: grid;
		place-items: center;
		width: 88px;
		height: 88px;
		margin: 0 auto;
		border: 12px solid var(--cream);
		border-radius: 50%;
		background: var(--gold);
		color: var(--primary-dark);
		font-size: 36px;
		font-weight: 900;
		will-change: transform;
	}
	.confetti {
		position: absolute;
		width: 8px;
		height: 12px;
		border-radius: 3px;
		will-change: transform;
	}
	.confetti-one {
		top: 18px;
		left: 4px;
		transform: rotate(-24deg);
		background: var(--coral);
	}
	.confetti-two {
		top: 2px;
		left: 42px;
		transform: rotate(16deg);
		background: var(--primary);
	}
	.confetti-three {
		top: 20px;
		right: 1px;
		transform: rotate(28deg);
		background: var(--sky);
	}
	.confetti-four {
		right: 5px;
		bottom: 15px;
		transform: rotate(-18deg);
		background: var(--gold-dark);
	}
	.confetti-five {
		bottom: 3px;
		left: 37px;
		transform: rotate(26deg);
		background: var(--coral);
	}
	.confetti-six {
		bottom: 18px;
		left: 1px;
		transform: rotate(-32deg);
		background: var(--primary-light);
	}
	.success h1 {
		margin: 18px 0 4px;
		color: var(--primary-dark);
		font-size: 34px;
		line-height: normal;
	}
	.success-file {
		margin: 24px 0 18px;
		text-align: left;
	}
	.xlsx-file {
		background: var(--primary-dark);
	}
	.ready-label {
		flex: 0 0 auto;
		color: var(--primary-dark);
		font-size: 13px;
	}
	.ready-label span {
		color: #27ae60;
	}
	.download-button,
	.another-button {
		display: inline-block;
		width: 100%;
		margin: 6px 0;
	}
	.site-footer {
		display: flex;
		flex-direction: column;
		gap: 5px;
		padding: 20px 16px 28px;
		color: var(--muted-ink);
		font-size: 12px;
		text-align: center;
	}
	.site-footer span:first-child {
		color: var(--primary-dark);
		font-weight: 750;
	}

	@media (max-width: 650px) {
		.site-nav {
			padding: 15px;
			gap: 10px;
		}
		.brand {
			font-size: 23px;
			flex-shrink: 0;
		}
		.brand-mark {
			width: 32px;
			height: 32px;
			margin-right: 7px;
		}
		.sticker {
			display: none;
		}
		.page-main {
			padding: 28px 14px 20px;
		}
		.panel {
			padding: 17px;
		}
		.benefits,
		.fields {
			grid-template-columns: 1fr;
		}
		.actions {
			flex-wrap: wrap;
		}
		.actions .button {
			width: 100%;
		}
		.panel-foot {
			font-size: 10px;
		}
		.file-card {
			gap: 10px;
			padding: 12px;
		}
		.remove-button {
			font-size: 11px;
		}
		.workspace-progress {
			margin-bottom: 18px;
		}
		.table-wrap {
			margin-inline: -2px;
		}
		th,
		td {
			padding: 10px 11px;
		}
	}

	@media (max-width: 380px) {
		.site-nav {
			gap: 6px;
		}
		.brand {
			font-size: 19px;
		}
		.file-icon {
			padding-inline: 6px;
			font-size: 10px;
		}
		.file-info strong {
			font-size: 13px;
		}
	}
</style>
