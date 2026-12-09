<script lang="ts">
	import type { Snippet } from 'svelte';
	type Props = { tono?: 'exito' | 'info' | 'aviso' | 'neutro'; children: Snippet };
	let { tono = 'neutro', children }: Props = $props();
</script>

<span class="badge {tono}"><span class="punto" aria-hidden="true"></span>{@render children()}</span>

<style>
	.badge {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 10px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 600;
		white-space: nowrap;
	}
	.punto { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
	.exito { background: #ECFDF5; color: #047857; }
	.info { background: #EFF6FF; color: #1D4ED8; }
	.aviso { background: #FFF7ED; color: #B45309; }
	.neutro { background: #F3F4F6; color: #4B5563; }
</style>
