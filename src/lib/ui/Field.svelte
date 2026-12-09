<script lang="ts">
	import type { Snippet } from 'svelte';
	// Etiqueta + campo + error. El <input>/<select> lo pone quien lo usa; aqui
	// solo se le da el estilo del kit (y le gana a la regla global de micss.css).
	type Props = { label: string; error?: string; ayuda?: string; children: Snippet };
	let { label, error = '', ayuda = '', children }: Props = $props();
</script>

<label class="campo" class:con-error={!!error}>
	<span class="etq">{label}</span>
	{@render children()}
	{#if ayuda && !error}<span class="ayuda">{ayuda}</span>{/if}
	{#if error}<span class="err" role="alert">{error}</span>{/if}
</label>

<style>
	.campo { display: flex; flex-direction: column; gap: 6px; }
	.etq { font-size: 14px; font-weight: 500; color: #111827; }
	.campo :global(input),
	.campo :global(select),
	.campo :global(textarea) {
		display: block;
		width: 100%;
		min-height: 42px;
		margin: 0;
		padding: 0 12px;
		box-sizing: border-box;
		border: 1px solid #D1D5DB;
		border-radius: 10px;
		background: #fff;
		color: #111827;
		font: inherit;
		font-size: 14px;
		transition: border-color var(--t-medio) var(--ease), box-shadow var(--t-medio) var(--ease);
	}
	.campo :global(textarea) { padding: 10px 12px; }
	.campo :global(input:focus),
	.campo :global(select:focus),
	.campo :global(textarea:focus) {
		outline: 0;
		border-color: var(--acento);
		box-shadow: 0 0 0 3px rgb(37 99 235 / .15);
	}
	.con-error :global(input),
	.con-error :global(select) { border-color: #DC2626; }
	.ayuda { font-size: 12px; color: #4B5563; }
	.err { font-size: 13px; color: #B91C1C; animation: ui-entra var(--t-medio) var(--ease) both; }
</style>
