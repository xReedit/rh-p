<script lang="ts">
	import { page } from '$app/state';
	import { MENU, activo } from './menu';
	import SedeEnBarra from '$root/components/SedeEnBarra.svelte';
	import MenuSesion from '$root/components/MenuSesion.svelte';

	// En celular el menu es un panel: al tocar una opcion se cierra.
	let { onnavegar }: { onnavegar?: () => void } = $props();
</script>

<nav class="side" aria-label="Menú principal">
	<div class="marca">
		<a href="/panel" class="logo" onclick={onnavegar}>
			<span class="iso" aria-hidden="true">P</span>
			<span>Papaya RRHH</span>
		</a>
		<MenuSesion claro />
	</div>

	<SedeEnBarra claro />

	{#each MENU as g (g.titulo)}
		<div class="grupo">
			<div class="gt">{g.titulo}</div>
			{#each g.items as it (it.href)}
				{@const on = activo(page.url.pathname, it)}
				<a href={it.href} class="item" class:on aria-current={on ? 'page' : undefined} onclick={onnavegar}>
					<it.icon size={18} aria-hidden="true" />
					{it.texto}
				</a>
			{/each}
		</div>
	{/each}
</nav>

<style>
	.side { display: flex; flex-direction: column; gap: 20px; padding: 20px 14px 28px; }
	.marca { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 4px 0 8px; }
	.logo { display: flex; align-items: center; gap: 10px; color: #111827; font-weight: 700; font-size: 15px; text-decoration: none; }
	.iso {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		border-radius: 8px;
		background: var(--acento);
		color: #fff;
		font-weight: 700;
	}
	.grupo { display: flex; flex-direction: column; gap: 2px; }
	.gt {
		padding: 4px 10px;
		font-size: 11px;
		font-weight: 600;
		letter-spacing: .06em;
		text-transform: uppercase;
		color: #6B7280;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 40px;
		padding: 0 10px;
		border-radius: 8px;
		color: #374151;
		font-size: 14px;
		text-decoration: none;
		transition: background-color var(--t-medio) var(--ease), color var(--t-medio) var(--ease);
	}
	.item:hover { background: #F3F4F6; color: #111827; }
	.item.on { background: var(--acento-suave); color: var(--acento); font-weight: 600; }
	.item:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
</style>
