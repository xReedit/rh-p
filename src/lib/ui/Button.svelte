<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		variante?: 'primario' | 'secundario' | 'peligro' | 'fantasma';
		/** Componente de @lucide/svelte, p. ej. icon={Plus} */
		icon?: any;
		/** Muestra el giro y bloquea el boton: evita el doble clic que duplica */
		cargando?: boolean;
		href?: string;
		type?: 'button' | 'submit';
		disabled?: boolean;
		title?: string;
		/** id del <form> que envia (botones del pie de un Drawer, fuera del form) */
		form?: string;
		onclick?: (e: MouseEvent) => void;
		children?: Snippet;
	};
	let {
		variante = 'secundario',
		icon: Icono = null,
		cargando = false,
		href,
		type = 'button',
		disabled = false,
		title,
		form,
		onclick,
		children
	}: Props = $props();
</script>

{#snippet contenido()}
	{#if cargando}
		<svg class="ui-gira" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
			stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.22-8.56" /></svg>
	{:else if Icono}
		<Icono size={16} aria-hidden="true" />
	{/if}
	{@render children?.()}
{/snippet}

{#if href}
	<a {href} {title} class="b {variante}">{@render contenido()}</a>
{:else}
	<button {type} {title} {form} class="b {variante}" disabled={disabled || cargando} aria-busy={cargando} {onclick}>
		{@render contenido()}
	</button>
{/if}

<style>
	.b {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: 40px;
		margin: 0;
		padding: 0 16px;
		border: 1px solid transparent;
		border-radius: 10px;
		box-shadow: none;
		font: inherit;
		font-size: 14px;
		font-weight: 600;
		line-height: 1;
		white-space: nowrap;
		text-decoration: none;
		cursor: pointer;
		transition: background-color var(--t-medio) var(--ease), border-color var(--t-medio) var(--ease),
			color var(--t-medio) var(--ease), transform var(--t-rapido) var(--ease), opacity var(--t-medio);
	}
	.b:active:not(:disabled) { transform: scale(.97); }
	.b:disabled { opacity: .5; cursor: default; }
	.b:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }

	.primario { background: var(--acento); color: #fff; }
	.primario:hover:not(:disabled) { background: var(--acento-osc); color: #fff; }
	.secundario { background: #fff; color: #1F2937; border-color: #D1D5DB; font-weight: 500; }
	.secundario:hover:not(:disabled) { background: #F9FAFB; border-color: #9CA3AF; color: #111827; }
	.peligro { background: #DC2626; color: #fff; }
	.peligro:hover:not(:disabled) { background: #B91C1C; color: #fff; }
	.fantasma { background: transparent; color: #374151; font-weight: 500; }
	.fantasma:hover:not(:disabled) { background: #F3F4F6; color: #111827; }
</style>
