<script lang="ts">
	// Asistencia: cabecera + pestañas Día / Ausencias / Por trabajador /
	// Horarios / Calendario / A la boleta. Cada pestaña es su propia ruta.
	// En celular la fila de pestañas se desliza de costado dentro de su franja
	// y la activa se centra sola.
	import { page } from '$app/state';
	import { ClipboardCheck, UserX, UserRound, Clock, CalendarDays, Banknote } from '@lucide/svelte';
	import { reducido } from '$root/lib/ui/motion';
	import { PESTANAS, pestanaActiva, hrefPestana, desplazamiento } from './pestanas';

	let { children } = $props();

	const ICONOS = {
		dia: ClipboardCheck,
		ausencias: UserX,
		ficha: UserRound,
		horarios: Clock,
		calendario: CalendarDays,
		planilla: Banknote
	} as const;

	const activa = $derived(pestanaActiva(page.url.pathname));

	let franja: HTMLElement | undefined = $state();
	let pistas: HTMLElement | undefined = $state();
	let primeraVez = true;

	// Lleva la pestaña activa a la vista (solo mueve la franja, no la página).
	$effect(() => {
		const i = activa;
		if (!franja || !pistas) return;
		const left = desplazamiento(i, pistas.clientWidth / PESTANAS.length, franja.clientWidth, PESTANAS.length);
		franja.scrollTo({ left, behavior: primeraVez || reducido() ? 'auto' : 'smooth' });
		primeraVez = false;
	});
</script>

<div class="asistencia">
	<header class="cab">
		<p class="miga">Personas / Asistencia</p>
		<h1>Asistencia</h1>
		<p class="bajada">Las marcas las registra el personal desde el POS. Aquí se revisan y se llevan a la boleta.</p>
	</header>

	<nav class="pestanas" aria-label="Secciones de asistencia" bind:this={franja}>
		<div class="pistas" bind:this={pistas}>
			{#each PESTANAS as p, i (p.clave)}
				{@const Icono = ICONOS[p.clave as keyof typeof ICONOS]}
				<a href={hrefPestana(p, page.url)} class:on={activa === i} aria-current={activa === i ? 'page' : undefined}>
					<Icono size={16} aria-hidden="true" /> {p.etiqueta}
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
	.asistencia { display: flex; flex-direction: column; min-width: 0; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; color: #111827; }
	.bajada { margin: 6px 0 0; font-size: 14px; line-height: 1.5; color: #4B5563; }

	/* La franja se desliza de costado; la página no. */
	.pestanas {
		margin: 20px 0 18px; max-width: 100%; overflow-x: auto; overscroll-behavior-x: contain;
		border-bottom: 1px solid #E5E7EB; scrollbar-width: none;
	}
	.pestanas::-webkit-scrollbar { display: none; }
	/* Seis columnas iguales para que la raya mida 1/6 y se mueva de a 100%. */
	.pistas {
		position: relative; display: grid; grid-template-columns: repeat(6, 1fr);
		width: clamp(840px, 100%, 960px);
	}
	.pestanas a {
		display: inline-flex; align-items: center; justify-content: center; gap: 8px;
		min-height: 44px; padding: 0 8px; color: #4B5563; font-size: 14px; font-weight: 500;
		text-decoration: none; white-space: nowrap;
		transition: color var(--t-medio) var(--ease);
	}
	.pestanas a:hover { color: #111827; }
	.pestanas a.on { color: var(--acento); font-weight: 600; }
	.raya {
		position: absolute; left: 0; bottom: 0; width: calc(100% / 6); height: 2px; border-radius: 2px;
		background: var(--acento); transition: transform var(--t-lento) var(--ease);
	}
	@media (max-width: 420px) {
		.pestanas a { gap: 6px; font-size: 13px; }
	}
</style>
