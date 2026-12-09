<script lang="ts">
	import { iniciales } from './iniciales';
	// Iniciales sobre un color que sale del nombre: la misma persona tiene
	// siempre el mismo color, y ayuda a encontrarla de un vistazo.
	type Props = { nombre: string; size?: number };
	let { nombre, size = 36 }: Props = $props();

	const PALETA = [
		['#E0E7FF', '#3730A3'],
		['#FCE7F3', '#9D174D'],
		['#DCFCE7', '#166534'],
		['#FEF3C7', '#92400E'],
		['#E0F2FE', '#075985'],
		['#F3E8FF', '#6B21A8']
	];
	const color = $derived.by(() => {
		let h = 0;
		for (const c of nombre || '') h = (h * 31 + c.charCodeAt(0)) >>> 0;
		return PALETA[h % PALETA.length];
	});
</script>

<span class="av" aria-hidden="true"
	style="width: {size}px; height: {size}px; font-size: {Math.round(size * 0.36)}px; background: {color[0]}; color: {color[1]}">
	{iniciales(nombre)}
</span>

<style>
	.av {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		border-radius: 50%;
		font-weight: 600;
	}
</style>
