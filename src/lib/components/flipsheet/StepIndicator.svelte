<script lang="ts">
	let { current }: { current: 1 | 2 | 3 } = $props();
	const steps = ['Upload file', 'Configure', 'Download'];
</script>

<nav class="steps" aria-label="Conversion progress">
	{#each steps as label, index (label)}
		<div class="step" class:active={current === index + 1} class:complete={current > index + 1}>
			<span class="step-number" aria-hidden="true">{current > index + 1 ? '✓' : index + 1}</span>
			<span class="step-label" aria-current={current === index + 1 ? 'step' : undefined}>
				{label}
			</span>
		</div>
		{#if index < steps.length - 1}
			<span class="step-divider" aria-hidden="true"></span>
		{/if}
	{/each}
</nav>

<style>
	.steps {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-bottom: 24px;
		color: var(--muted-foreground);
		font-size: 13px;
		font-weight: 800;
	}

	.step {
		display: flex;
		align-items: center;
		gap: 9px;
		white-space: nowrap;
	}

	.step-number {
		display: grid;
		flex: 0 0 auto;
		place-items: center;
		width: 32px;
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--primary-bg);
		color: var(--primary-dark);
	}

	.step.active {
		color: var(--primary-dark);
	}
	.step.active .step-number {
		background: var(--primary);
		color: white;
	}
	.step.complete .step-number {
		background: #d8eee9;
		color: var(--primary-dark);
	}

	.step-divider {
		flex: 1 1 auto;
		min-width: 12px;
		border-top: 2px dashed #bbdad7;
	}

	@media (max-width: 650px) {
		.steps {
			gap: 5px;
			font-size: 10px;
		}
		.step {
			gap: 4px;
		}
		.step-number {
			width: 24px;
		}
		.step-divider {
			min-width: 5px;
		}
	}

	@media (max-width: 380px) {
		.steps {
			gap: 3px;
			font-size: 9px;
		}
		.step {
			gap: 3px;
		}
		.step-number {
			width: 22px;
		}
		.step-divider {
			min-width: 3px;
		}
	}
</style>
