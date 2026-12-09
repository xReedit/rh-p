<script lang="ts">
	import type { Snippet } from 'svelte';
	// Panel que entra desde la derecha. Se usa en vez de un modal: la lista
	// sigue a la vista y uno no pierde donde estaba.
	//
	// Siempre montado (oculto con `inert` + visibility) para poder animar
	// tambien la salida. Escape, la X y el clic afuera cierran; mientras
	// `bloqueado` (guardando) no se puede cerrar.
	type Props = {
		abierto: boolean;
		titulo: string;
		subtitulo?: string;
		bloqueado?: boolean;
		cabecera?: Snippet;
		children: Snippet;
		pie?: Snippet;
	};
	let { abierto = $bindable(false), titulo, subtitulo = '', bloqueado = false, cabecera, children, pie }: Props =
		$props();

	let panel: HTMLElement | undefined = $state();
	let antes: HTMLElement | null = null;

	function cerrar() {
		if (!bloqueado) abierto = false;
	}

	// Foco al primer campo al abrir; al cerrar, vuelve a donde estaba
	$effect(() => {
		if (abierto) {
			antes = document.activeElement as HTMLElement | null;
			setTimeout(() => panel?.querySelector<HTMLElement>('input, select, textarea, button:not(.x)')?.focus(), 60);
		} else if (antes) {
			antes.focus?.();
			antes = null;
		}
	});
</script>

<svelte:window onkeydown={(e) => { if (abierto && e.key === 'Escape') cerrar(); }} />

<button type="button" class="fondo" class:abierto tabindex="-1" aria-label="Cerrar panel" onclick={cerrar}></button>

<div class="panel" class:abierto bind:this={panel} role="dialog" aria-modal="true" aria-label={titulo}
	inert={!abierto}>
	<header class="cab">
		{@render cabecera?.()}
		<div class="txt">
			<h2>{titulo}</h2>
			{#if subtitulo}<p>{subtitulo}</p>{/if}
		</div>
		<button type="button" class="x" aria-label="Cerrar" onclick={cerrar} disabled={bloqueado}>
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
				stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
		</button>
	</header>
	<div class="cuerpo">{@render children()}</div>
	{#if pie}<footer class="pie">{@render pie()}</footer>{/if}
</div>

<style>
	.fondo {
		position: fixed;
		inset: 0;
		z-index: 40;
		margin: 0;
		padding: 0;
		border: 0;
		border-radius: 0;
		box-shadow: none;
		background: rgb(17 24 39 / .28);
		opacity: 0;
		pointer-events: none;
		cursor: default;
		transition: opacity var(--t-salida) var(--ease);
	}
	.fondo.abierto { opacity: 1; pointer-events: auto; transition-duration: var(--t-lento); }

	.panel {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		z-index: 41;
		display: flex;
		flex-direction: column;
		width: 420px;
		max-width: 100%;
		background: #fff;
		box-shadow: -12px 0 32px rgb(17 24 39 / .12);
		transform: translateX(104%);
		visibility: hidden;
		transition: transform var(--t-salida) var(--ease), visibility var(--t-salida);
	}
	/* Al abrir, visible al instante (si no, Chrome lo deja oculto ~100 ms y el
	   foco no entra); al cerrar, se oculta recien cuando termina de salir. */
	.panel.abierto {
		transform: none;
		visibility: visible;
		transition: transform var(--t-lento) var(--ease), visibility 0s;
	}

	.cab { display: flex; align-items: center; gap: 12px; padding: 20px 24px; border-bottom: 1px solid #E5E7EB; }
	.txt { flex: 1; min-width: 0; }
	h2 { margin: 0; font-size: 17px; font-weight: 700; color: #111827; }
	.txt p { margin: 2px 0 0; font-size: 13px; color: #4B5563; }
	.x {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 40px;
		height: 40px;
		margin: 0;
		padding: 0;
		border: 1px solid #E5E7EB;
		border-radius: 10px;
		background: #fff;
		box-shadow: none;
		color: #374151;
		cursor: pointer;
		transition: background-color var(--t-medio) var(--ease), transform var(--t-rapido) var(--ease);
	}
	.x:hover:not(:disabled) { background: #F9FAFB; }
	.x:active:not(:disabled) { transform: scale(.94); }
	.cuerpo { flex: 1; overflow-y: auto; padding: 20px 24px; display: flex; flex-direction: column; gap: 16px; }
	.pie { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; padding: 16px 24px; border-top: 1px solid #E5E7EB; }
</style>
