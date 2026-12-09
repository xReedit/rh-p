<script lang="ts">
	import { fly, fade } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import { avisos } from './toast.svelte';
	import { dur } from './motion';
	// Se monta una vez (en el layout del panel). Las pantallas llaman avisar().
</script>

<div class="zona" role="status" aria-live="polite">
	{#each avisos as a (a.id)}
		<div class="aviso {a.tono}" in:fly={{ y: 12, duration: dur(300), easing: quintOut }} out:fade={{ duration: dur(180) }}>
			{#if a.tono === 'exito'}
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34D399" stroke-width="2.4"
					stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
			{:else}
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FCA5A5" stroke-width="2.4"
					stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></svg>
			{/if}
			{a.texto}
		</div>
	{/each}
</div>

<style>
	.zona {
		position: fixed;
		right: 24px;
		bottom: 24px;
		z-index: 60;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 8px;
		pointer-events: none;
	}
	.aviso {
		display: flex;
		align-items: center;
		gap: 10px;
		max-width: min(420px, calc(100vw - 48px));
		padding: 12px 16px;
		border-radius: 12px;
		background: #111827;
		color: #F9FAFB;
		font-size: 14px;
		box-shadow: 0 10px 30px rgb(17 24 39 / .25);
	}
	svg { flex: none; }
</style>
