<script lang="ts">
	import type { Snippet } from 'svelte';
	// Bloque de un formulario largo: titulo y explicacion a la izquierda, campos a la derecha.
	// Las secciones seguidas se separan con una linea; en celular se apilan.
	type Props = { titulo: string; descripcion?: string; children: Snippet };
	let { titulo, descripcion = '', children }: Props = $props();
</script>

<section class="sec">
	<header>
		<h2>{titulo}</h2>
		{#if descripcion}<p>{descripcion}</p>{/if}
	</header>
	<div class="campos">{@render children()}</div>
</section>

<style>
	.sec { display: grid; grid-template-columns: minmax(180px, 240px) 1fr; gap: 16px 40px; padding: 28px 0; }
	.sec:not(:first-child) { border-top: 1px solid #EEF0F3; }
	h2 { margin: 0; font-size: 15px; font-weight: 600; color: #111827; }
	p { margin: 6px 0 0; font-size: 13px; line-height: 1.5; color: #4B5563; }
	.campos { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 18px 20px; align-content: start; }
	@media (max-width: 767px) {
		.sec { grid-template-columns: 1fr; padding: 22px 0; }
	}
</style>
