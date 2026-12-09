<script lang="ts">
	// Marco del panel (diseño A): menu lateral claro + contenido.
	//
	// La sesion se revisa UNA vez al entrar al panel, sin frenar la pantalla.
	// Si el token vence a mitad del trabajo, httpClient (revisarSesion) lleva al login.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { fade } from 'svelte/transition';
	import { Menu as IconoMenu } from '@lucide/svelte';
	import { isLogin } from '$root/services/login.services';
	import Sidebar from '$root/lib/shell/Sidebar.svelte';
	import { claveSeccion } from '$root/lib/shell/menu';
	import Toaster from '$root/lib/ui/Toaster.svelte';
	import { dur } from '$root/lib/ui/motion';

	let { children } = $props();
	let menuMovil = $state(false);

	// Pantallas ya pasadas al kit: van sobre el fondo gris, sin la tarjeta
	// blanca. Las demas se ven como siempre hasta que les toque.
	// ponytail: lista a mano; se borra cuando todas esten migradas.
	const RUTAS_KIT = ['/panel/empleados/list', '/panel/empleados/file'];
	const conKit = $derived(RUTAS_KIT.some((r) => page.url.pathname.startsWith(r)));

	onMount(() => {
		isLogin();
	});
</script>

<svelte:window onkeydown={(e) => { if (menuMovil && e.key === 'Escape') menuMovil = false; }} />

<div class="shell">
	<aside class="lateral" class:abierto={menuMovil}>
		<Sidebar onnavegar={() => (menuMovil = false)} />
	</aside>
	<button type="button" class="velo" class:abierto={menuMovil} tabindex="-1" aria-label="Cerrar menú"
		onclick={() => (menuMovil = false)}></button>

	<div class="principal">
		<header class="barra-movil">
			<button type="button" class="abrir" aria-label="Abrir menú" aria-expanded={menuMovil}
				onclick={() => (menuMovil = true)}>
				<IconoMenu size={20} aria-hidden="true" />
			</button>
			<span>Papaya RRHH</span>
		</header>

		{#key claveSeccion(page.url.pathname)}
			<main class="contenido" in:fade={{ duration: dur(200) }}>
				{#if conKit}
					{@render children()}
				{:else}
					<div class="tarjeta">{@render children()}</div>
				{/if}
			</main>
		{/key}
	</div>
</div>

<Toaster />

<style>
	.shell { display: flex; min-height: 100vh; background: #F6F7F9; }

	.lateral {
		position: sticky;
		top: 0;
		flex: 0 0 248px;
		height: 100vh;
		overflow-y: auto;
		border-right: 1px solid #E5E7EB;
		background: #fff;
	}
	.velo { display: none; }
	.principal { flex: 1; min-width: 0; }
	.barra-movil { display: none; }
	.contenido { max-width: 1280px; margin: 0 auto; padding: 28px 32px 48px; box-sizing: border-box; }
	/* overflow: las tablas anchas de pantallas viejas scrollean dentro de la tarjeta, no la pagina */
	.tarjeta { overflow-x: auto; border: 2px solid #E5E7EB; border-radius: 0.5rem; background: #fff; }

	/* Celular y tablet: el menu sale de la izquierda como panel */
	@media (max-width: 1023px) {
		.lateral {
			position: fixed;
			inset: 0 auto 0 0;
			z-index: 45;
			width: min(280px, 85vw);
			transform: translateX(-100%);
			visibility: hidden;
			box-shadow: 12px 0 32px rgb(17 24 39 / .12);
			transition: transform var(--t-salida) var(--ease), visibility var(--t-salida);
		}
		.lateral.abierto { transform: none; visibility: visible; transition: transform var(--t-lento) var(--ease), visibility 0s; }
		.velo {
			display: block;
			position: fixed;
			inset: 0;
			z-index: 44;
			margin: 0;
			padding: 0;
			border: 0;
			border-radius: 0;
			box-shadow: none;
			background: rgb(17 24 39 / .28);
			opacity: 0;
			pointer-events: none;
			transition: opacity var(--t-salida) var(--ease);
		}
		.velo.abierto { opacity: 1; pointer-events: auto; transition-duration: var(--t-lento); }
		.barra-movil {
			position: sticky;
			top: 0;
			z-index: 30;
			display: flex;
			align-items: center;
			gap: 12px;
			min-height: 56px;
			padding: 0 12px;
			border-bottom: 1px solid #E5E7EB;
			background: #fff;
			font-weight: 700;
		}
		.abrir {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			width: 44px;
			height: 44px;
			margin: 0;
			padding: 0;
			border: 0;
			border-radius: 10px;
			background: transparent;
			box-shadow: none;
			color: #111827;
		}
		.abrir:hover { background: #F3F4F6; }
		.contenido { padding: 20px 16px 40px; }
	}
</style>
