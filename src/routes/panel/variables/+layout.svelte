<script lang="ts">
	// Variables: cabecera + pestañas Ingresos / Descuentos / Aportes.
	// Cada pestaña es su propia ruta y fija su tipo: el layout no guarda estado.
	import { page } from '$app/state';
	import { TrendingUp, TrendingDown, Landmark } from '@lucide/svelte';
	import { TIPOS, ORDEN, pestanaActiva } from './variables';

	let { children } = $props();

	const ICONOS = { 1: TrendingUp, 2: TrendingDown, 3: Landmark };
	const activa = $derived(pestanaActiva(page.url.pathname));
</script>

<div class="variables">
	<header class="cab">
		<p class="miga">Pagos / Variables</p>
		<h1>Variables</h1>
		<p class="bajada">Los conceptos con los que se calcula el pago: lo que se suma, lo que se descuenta y los aportes.</p>
	</header>

	<nav class="pestanas" aria-label="Tipos de variable">
		<div class="pistas">
			{#each ORDEN as tipo, i (tipo)}
				{@const Icono = ICONOS[tipo]}
				<a href={TIPOS[tipo].ruta} class:on={activa === i} aria-current={activa === i ? 'page' : undefined}>
					<Icono size={16} aria-hidden="true" /> {TIPOS[tipo].plural}
				</a>
			{/each}
			{#if activa >= 0}
				<span class="raya" style="transform: translateX({activa * 100}%)" aria-hidden="true"></span>
			{/if}
		</div>
	</nav>

	{@render children()}
</div>

<style>
	.variables { display: flex; flex-direction: column; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; color: #111827; }
	.bajada { margin: 6px 0 0; font-size: 14px; line-height: 1.5; color: #4B5563; }

	.pestanas { margin: 20px 0 18px; border-bottom: 1px solid #E5E7EB; }
	.pistas { position: relative; display: grid; grid-template-columns: repeat(3, 1fr); width: min(100%, 480px); }
	.pestanas a {
		display: inline-flex; align-items: center; justify-content: center; gap: 8px;
		min-height: 44px; color: #4B5563; font-size: 14px; font-weight: 500; text-decoration: none;
		transition: color var(--t-medio) var(--ease);
	}
	.pestanas a:hover { color: #111827; }
	.pestanas a.on { color: var(--acento); font-weight: 600; }
	.raya {
		position: absolute; left: 0; bottom: -1px; width: calc(100% / 3); height: 2px; border-radius: 2px;
		background: var(--acento); transition: transform var(--t-lento) var(--ease);
	}
	@media (max-width: 420px) {
		.pestanas a { gap: 6px; font-size: 13px; }
	}
</style>
