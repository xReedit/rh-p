<script lang="ts">
	// Selector de dos o tres opciones (Activos / De baja). El fondo blanco se
	// desliza a la opcion elegida: se ve hacia donde cambio la vista.
	type Opcion = { valor: string; texto: string };
	type Props = {
		opciones: Opcion[];
		valor: string;
		label: string;
		onchange?: (valor: string) => void;
	};
	let { opciones, valor = $bindable(), label, onchange }: Props = $props();

	const indice = $derived(Math.max(0, opciones.findIndex((o) => o.valor === valor)));

	function elegir(v: string) {
		if (v === valor) return;
		valor = v;
		onchange?.(v);
	}
</script>

<div class="seg" role="group" aria-label={label} style="--n: {opciones.length}">
	<span class="ind" style="transform: translateX({indice * 100}%)" aria-hidden="true"></span>
	{#each opciones as o (o.valor)}
		<button type="button" class:on={o.valor === valor} aria-pressed={o.valor === valor} onclick={() => elegir(o.valor)}>
			{o.texto}
		</button>
	{/each}
</div>

<style>
	.seg {
		position: relative;
		display: inline-grid;
		grid-template-columns: repeat(var(--n), minmax(96px, 1fr));
		padding: 3px;
		border-radius: 10px;
		background: #F3F4F6;
	}
	.ind {
		position: absolute;
		top: 3px;
		bottom: 3px;
		left: 3px;
		width: calc((100% - 6px) / var(--n));
		border-radius: 8px;
		background: #fff;
		box-shadow: 0 1px 2px rgb(0 0 0 / .08);
		transition: transform 280ms var(--ease);
	}
	button {
		position: relative;
		min-height: 34px;
		margin: 0;
		padding: 0 14px;
		border: 0;
		border-radius: 8px;
		background: transparent;
		box-shadow: none;
		font: inherit;
		font-size: 14px;
		font-weight: 600;
		color: #4B5563;
		cursor: pointer;
		transition: color var(--t-medio) var(--ease);
	}
	button.on { color: #111827; }
	button:hover:not(.on) { color: #111827; }
	button:focus-visible { outline: 2px solid var(--acento); outline-offset: 1px; }
</style>
