<script lang="ts">
	let players = $state(['Kamu', 'Pemain 2']);
	let playerName = $state('');
	let targetScore = $state(200);
	let notice = $state('');

	function addPlayer(event: SubmitEvent) {
		event.preventDefault();
		const name = playerName.trim();
		if (!name || players.length >= 10) return;
		players = [...players, name];
		playerName = '';
		notice = `${name} ditambahkan ke meja.`;
	}

	function removePlayer(index: number) {
		players = players.filter((_, playerIndex) => playerIndex !== index);
		notice = 'Pemain dihapus dari meja.';
	}
</script>

<svelte:head>
	<title>Flip7 — Siap main?</title>
	<meta
		name="description"
		content="Siapkan pemain dan target skor untuk sesi Flip7 berikutnya."
	/>
</svelte:head>

<main class="setup-page">
	<div class="decor decor-one" aria-hidden="true"></div>
	<div class="decor decor-two" aria-hidden="true"></div>

	<header class="topbar">
		<a class="wordmark" href="/" aria-label="Flip7 beranda">FLIP<span>7</span></a>
		<span class="topbar-note"><span class="live-dot"></span> Papan skor teman-teman</span>
	</header>

	<section class="setup-shell" aria-labelledby="page-title">
		<div class="brand-lockup" aria-label="Flip7, permainan kartu seru">
			<div class="card-fan" aria-hidden="true">
				<span class="fan-card fan-red">7</span>
				<span class="fan-card fan-blue">3</span>
				<span class="fan-card fan-green">5</span>
				<span class="fan-card fan-yellow">1</span>
				<span class="fan-card fan-purple">9</span>
			</div>
			<div class="logo-plaque"><span class="logo-flip">FLIP</span><span class="logo-seven">7</span></div>
			<div class="ribbon"><span>Ayo bikin suasana ramai!</span></div>
		</div>

		<div class="intro-copy">
			<p class="eyebrow"><span>✦</span> MALAM INI, KAMU YANG BAGI KARTU</p>
			<h1 id="page-title">Siap main <span>Flip7?</span></h1>
			<p class="intro-description">Kumpulkan teman-temanmu. Kita lihat siapa yang paling jago ambil risiko.</p>
		</div>

		<div class="setup-card">
			<div class="section-heading">
				<div>
					<p class="step-label">LANGKAH 1</p>
					<h2>Siapa saja yang ikut?</h2>
				</div>
				<span class="player-count">{players.length}<span> / 10</span></span>
			</div>

			<div class="player-list" aria-label="Daftar pemain">
				{#each players as player, index (index)}
					<div class="player-row">
						<span class="player-avatar avatar-{index % 5}" aria-hidden="true">{player.slice(0, 1).toUpperCase()}</span>
						<span class="player-name">{player}</span>
						{#if index === 0}
							<span class="you-badge">KAMU</span>
						{:else}
						<button
							class="remove-player"
							type="button"
							aria-label={`Hapus ${player}`}
							disabled={players.length <= 2}
							onclick={() => removePlayer(index)}
						>×</button>
						{/if}
					</div>
				{/each}
			</div>

			<form class="add-player-form" onsubmit={addPlayer}>
				<label class="sr-only" for="player-name">Nama pemain baru</label>
				<input
					id="player-name"
					bind:value={playerName}
					maxlength="24"
					placeholder="Tulis nama pemain"
					class="player-input"
				/>
				<button class="add-button" type="submit" disabled={!playerName.trim() || players.length >= 10}>
					<span aria-hidden="true">+</span> Tambah
				</button>
			</form>

			<div class="dashed-divider"></div>

			<div class="section-heading target-heading">
				<div>
					<p class="step-label">LANGKAH 2</p>
					<h2>Target skor kemenangan</h2>
				</div>
				<span class="target-icon" aria-hidden="true">🏆</span>
			</div>

			<div class="score-options" role="group" aria-label="Pilih target skor">
				{#each [100, 200, 300] as score}
					<button
						class:score-selected={targetScore === score}
						class="score-option"
						type="button"
						aria-pressed={targetScore === score}
						onclick={() => (targetScore = score)}
					>
						<span>{score}</span><small>poin</small>
					</button>
				{/each}
			</div>

			<button class="start-button" type="button" onclick={() => (notice = `Meja siap! Target kemenangan ${targetScore} poin.`)}>
				<span>Mulai permainan</span><span class="button-arrow" aria-hidden="true">→</span>
			</button>
			<p class="start-hint">{players.length} pemain <span>·</span> target {targetScore} poin <span>·</span> seru-seruan dimulai</p>
			<p class="sr-only" aria-live="polite">{notice}</p>
		</div>

		<footer class="page-footer"><span>♠</span> Dibuat untuk momen yang susah dilupain <span>♠</span></footer>
	</section>
</main>

<style>
	.setup-page {
		position: relative;
		isolation: isolate;
		min-height: 100svh;
		overflow: hidden;
		padding: 0 24px 36px;
		background:
			radial-gradient(ellipse at 50% 2%, rgb(60 196 189 / 14%), transparent 38rem),
			var(--background);
	}

	.decor {
		position: absolute;
		z-index: -1;
		width: 220px;
		aspect-ratio: 1;
		border-radius: 50%;
		filter: blur(2px);
		opacity: 0.72;
		pointer-events: none;
	}

	.decor-one {
		top: 360px;
		left: -150px;
		background: radial-gradient(circle, rgb(255 210 63 / 18%), transparent 70%);
	}

	.decor-two {
		right: -150px;
		bottom: 30px;
		background: radial-gradient(circle, rgb(239 108 74 / 12%), transparent 70%);
	}

	.topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: min(100%, 1080px);
		min-height: 76px;
		margin: 0 auto;
	}

	.wordmark {
		color: var(--primary-dark);
		font-size: 21px;
		font-weight: 900;
		letter-spacing: -1.2px;
		text-decoration: none;
	}

	.wordmark span {
		color: var(--gold-dark);
	}

	.topbar-note {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--muted-foreground);
		font-size: 12px;
		font-weight: 650;
	}

	.live-dot {
		width: 8px;
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--success);
		box-shadow: 0 0 0 4px rgb(39 174 96 / 12%);
	}

	.setup-shell {
		width: min(100%, 540px);
		margin: 0 auto;
	}

	.brand-lockup {
		position: relative;
		display: grid;
		justify-items: center;
		width: fit-content;
		margin: 8px auto 26px;
		padding: 34px 28px 24px;
		transform: rotate(-2deg);
	}

	.card-fan {
		position: absolute;
		inset: 5px 0 auto;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		height: 72px;
	}

	.fan-card {
		position: absolute;
		display: grid;
		place-items: center;
		width: 47px;
		height: 66px;
		border: 2px solid white;
		border-radius: 8px;
		color: white;
		font-size: 24px;
		font-weight: 900;
		box-shadow: 0 4px 8px rgb(25 70 75 / 14%);
		transform-origin: bottom center;
	}

	.fan-red { background: #e05c5c; transform: rotate(-25deg) translateY(1px); }
	.fan-blue { background: #3a7dc9; transform: rotate(-13deg) translateY(-7px); }
	.fan-green { background: #5bad6f; transform: translateY(-10px); }
	.fan-yellow { background: #c9a227; transform: rotate(13deg) translateY(-7px); }
	.fan-purple { background: #a855a8; transform: rotate(25deg) translateY(1px); }

	.logo-plaque {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 2px;
		margin-top: 49px;
		padding: 0 15px 2px;
		border: 3px solid #234c4c;
		border-radius: 8px;
		background: var(--cream);
		box-shadow: 3px 4px 0 #234c4c;
		transform: skewX(-5deg);
	}

	.logo-flip {
		color: var(--primary-dark);
		font-size: clamp(45px, 12vw, 64px);
		font-weight: 950;
		letter-spacing: -4px;
		line-height: 0.95;
		text-shadow: 1px 2px rgb(30 140 134 / 15%);
	}

	.logo-seven {
		color: var(--gold);
		font-size: clamp(70px, 18vw, 96px);
		font-weight: 950;
		letter-spacing: -7px;
		line-height: 0.83;
		text-shadow:
			-2px -2px 0 #284b4a,
			2px -2px 0 #284b4a,
			-2px 2px 0 #284b4a,
			2px 2px 0 #284b4a,
			4px 5px 0 #284b4a;
		transform: rotate(5deg) skewX(5deg);
	}

	.ribbon {
		position: relative;
		z-index: 2;
		margin-top: 12px;
		padding: 7px 16px 8px;
		border: 2px solid #284b4a;
		border-radius: 5px;
		background: var(--cream);
		color: var(--primary-dark);
		font-size: 11px;
		font-weight: 900;
		letter-spacing: 1.2px;
		text-transform: uppercase;
		box-shadow: 0 3px 0 rgb(40 75 74 / 18%);
	}

	.ribbon::before,
	.ribbon::after {
		position: absolute;
		z-index: -1;
		top: 5px;
		width: 22px;
		height: 22px;
		border: 2px solid #284b4a;
		background: #f0e8d6;
		content: '';
	}

	.ribbon::before { left: -12px; transform: skewY(28deg); }
	.ribbon::after { right: -12px; transform: skewY(-28deg); }

	.intro-copy {
		margin: 0 auto 25px;
		text-align: center;
	}

	.eyebrow,
	.step-label {
		margin: 0;
		color: var(--primary-dark);
		font-size: 10px;
		font-weight: 850;
		letter-spacing: 1.4px;
	}

	.eyebrow span { color: var(--coral); }

	h1 {
		margin: 9px 0 6px;
		color: var(--foreground);
		font-size: clamp(29px, 7vw, 39px);
		font-weight: 900;
		letter-spacing: -1.6px;
		line-height: 1.08;
	}

	h1 span { color: var(--primary); }

	.intro-description {
		max-width: 370px;
		margin: 0 auto;
		color: var(--muted-foreground);
		font-size: 14px;
		line-height: 1.6;
	}

	.setup-card {
		padding: 25px;
		border: 1px solid rgb(43 168 162 / 12%);
		border-radius: var(--radius-feature);
		background: var(--card);
		box-shadow: var(--shadow-card);
	}

	.section-heading {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}

	.section-heading h2 {
		margin: 4px 0 0;
		color: var(--foreground);
		font-size: 17px;
		font-weight: 850;
		letter-spacing: -0.35px;
	}

	.player-count {
		padding: 6px 10px;
		border-radius: 999px;
		background: var(--primary-bg);
		color: var(--primary-dark);
		font-size: 12px;
		font-weight: 900;
	}

	.player-count span { color: var(--muted-foreground); font-weight: 650; }

	.player-list {
		display: grid;
		gap: 9px;
		margin-top: 17px;
	}

	.player-row {
		display: flex;
		align-items: center;
		gap: 11px;
		min-height: 55px;
		padding: 7px 10px;
		border: 1px solid #edf2ef;
		border-radius: var(--radius-md);
		background: white;
	}

	.player-avatar {
		display: grid;
		flex: 0 0 auto;
		place-items: center;
		width: 36px;
		aspect-ratio: 1;
		border: 2px solid white;
		border-radius: 50%;
		color: white;
		font-size: 13px;
		font-weight: 850;
		box-shadow: 0 2px 8px rgb(30 80 70 / 14%);
	}

	.avatar-0 { background: #e05c5c; }
	.avatar-1 { background: #e07a2f; }
	.avatar-2 { background: #c9a227; }
	.avatar-3 { background: #5bad6f; }
	.avatar-4 { background: #2a9d8f; }

	.player-name { flex: 1; color: var(--foreground); font-size: 14px; font-weight: 750; }

	.you-badge {
		padding: 5px 8px;
		border-radius: 999px;
		background: #fff1b8;
		color: #765a00;
		font-size: 9px;
		font-weight: 900;
		letter-spacing: 0.7px;
	}

	.remove-player {
		display: grid;
		place-items: center;
		width: 34px;
		min-height: 34px;
		border: 0;
		border-radius: 50%;
		background: transparent;
		color: #849390;
		font-size: 23px;
		cursor: pointer;
	}

	.remove-player:hover:not(:disabled) { background: #fff0eb; color: var(--coral-dark); }
	.remove-player:disabled { cursor: not-allowed; opacity: 0.3; }

	.add-player-form {
		display: flex;
		gap: 9px;
		margin-top: 11px;
	}

	.player-input {
		width: 100%;
		min-width: 0;
		min-height: 48px;
		padding: 0 14px;
		border: 1px solid #e0e0e0;
		border-radius: var(--radius-sm);
		outline: none;
		background: var(--cream);
		color: var(--foreground);
		font: inherit;
		font-size: 13px;
		transition: border-color 160ms ease, box-shadow 160ms ease;
	}

	.player-input::placeholder { color: #8c9995; }
	.player-input:focus-visible { border-color: var(--sky); box-shadow: var(--shadow-focus); }

	.add-button {
		display: inline-flex;
		flex: 0 0 auto;
		align-items: center;
		justify-content: center;
		gap: 5px;
		min-width: 94px;
		min-height: 48px;
		padding: 0 14px;
		border: 1px solid var(--primary);
		border-radius: 999px;
		background: white;
		color: var(--primary);
		font: inherit;
		font-size: 12px;
		font-weight: 850;
		cursor: pointer;
		transition: background 160ms ease, transform 160ms ease, box-shadow 160ms ease;
	}

	.add-button span { font-size: 19px; line-height: 1; }
	.add-button:hover:not(:disabled) { background: var(--primary-bg); box-shadow: var(--shadow-teal-glow); }
	.add-button:active:not(:disabled) { transform: scale(0.96); }
	.add-button:disabled { cursor: not-allowed; opacity: 0.45; }

	.dashed-divider {
		margin: 23px 0 21px;
		border-top: 2px dashed #cfe5e1;
	}

	.target-icon {
		display: grid;
		place-items: center;
		width: 38px;
		aspect-ratio: 1;
		border-radius: 12px;
		background: #fff5cc;
		font-size: 19px;
	}

	.score-options {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 10px;
		margin-top: 15px;
	}

	.score-option {
		display: grid;
		place-content: center;
		gap: 1px;
		min-height: 65px;
		border: 1px solid #e5ece8;
		border-radius: var(--radius-md);
		background: white;
		color: #60736e;
		font: inherit;
		cursor: pointer;
		transition: transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1), border-color 160ms ease, background 160ms ease, box-shadow 160ms ease;
	}

	.score-option span { font-size: 20px; font-weight: 900; line-height: 1.1; }
	.score-option small { font-size: 10px; font-weight: 650; }
	.score-option:hover { transform: translateY(-2px); }
	.score-option:active { transform: scale(0.96); }
	.score-option.score-selected {
		border-color: var(--gold-dark);
		background: linear-gradient(145deg, #fff9df, #fff0b4);
		color: #695000;
		box-shadow: 0 4px 14px rgb(255 210 63 / 28%);
	}

	.start-button {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14px;
		width: 100%;
		min-height: 60px;
		margin-top: 20px;
		padding: 0 20px;
		border: 0;
		border-radius: 999px;
		background: linear-gradient(135deg, var(--gold-light), var(--gold-dark));
		color: #2c3e50;
		font: inherit;
		font-size: 15px;
		font-weight: 900;
		letter-spacing: 0.3px;
		box-shadow: var(--shadow-accent-glow);
		cursor: pointer;
		transition: transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 180ms ease, opacity 160ms ease;
	}

	.start-button:hover { box-shadow: 0 6px 25px rgb(230 184 0 / 48%); transform: translateY(-2px); }
	.start-button:active { opacity: 0.92; transform: scale(0.96); }
	.button-arrow { font-size: 20px; transition: transform 160ms ease; }
	.start-button:hover .button-arrow { transform: translateX(3px); }

	.start-hint {
		margin: 11px 0 0;
		color: var(--muted-foreground);
		font-size: 11px;
		text-align: center;
	}

	.start-hint span { margin: 0 4px; color: var(--coral); }

	.page-footer {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 9px;
		margin-top: 24px;
		color: #80908b;
		font-size: 11px;
	}

	.page-footer span { color: var(--primary); font-size: 13px; }

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	:focus-visible { outline: 3px solid rgb(93 173 226 / 65%); outline-offset: 3px; }

	@media (min-width: 720px) {
		.setup-page { padding-inline: 32px; }
		.topbar { min-height: 86px; }
		.setup-shell { width: min(100%, 560px); }
		.brand-lockup { margin-top: 14px; }
		.setup-card { padding: 30px; }
	}

	@media (max-width: 420px) {
		.setup-page { padding-inline: 16px; }
		.topbar { min-height: 62px; }
		.topbar-note { font-size: 10px; }
		.setup-card { padding: 19px 16px; }
		.section-heading h2 { font-size: 15px; }
		.add-button { min-width: 86px; padding-inline: 10px; }
	}
</style>
