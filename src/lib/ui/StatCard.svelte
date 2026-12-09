<script lang="ts">
	type Props = { titulo: string; valor: number | string | null; tono?: 'normal' | 'aviso' };
	let { titulo, valor, tono = 'normal' }: Props = $props();
</script>

<div class="stat">
	<div class="tit">{titulo}</div>
	{#if valor === null}
		<div class="ui-esqueleto" style="width: 48px; height: 24px; margin-top: 8px"></div>
	{:else}
		<div class="val ui-aparece" class:aviso={tono === 'aviso'}>{valor}</div>
	{/if}
</div>

<style>
	.stat { padding: 16px; border: 1px solid #E5E7EB; border-radius: 12px; background: #fff; }
	.tit { font-size: 13px; color: #4B5563; }
	.val { margin-top: 6px; font-size: 24px; font-weight: 700; color: #111827; font-variant-numeric: tabular-nums; }
	.val.aviso { color: #B45309; }
</style>
