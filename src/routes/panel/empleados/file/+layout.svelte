<script lang="ts">
	// Ficha del empleado: cabecera con la persona + pestañas Datos / Contratos.
	import { onDestroy, untrack } from 'svelte';
	import { page } from '$app/state';
	import { ArrowLeft, UserRound, UserRoundPlus, FileText } from '@lucide/svelte';
	import Avatar from '$root/lib/ui/Avatar.svelte';
	import Badge from '$root/lib/ui/Badge.svelte';
	import { getData } from '$root/services/httpClient.services';
	import { ficha } from './ficha.svelte';

	let { children } = $props();

	const id = $derived(page.url.searchParams.get('id') || '');
	const enContratos = $derived(page.url.pathname.endsWith('/contratos'));
	const nombre = $derived(
		ficha.persona ? `${ficha.persona.nombres ?? ''} ${ficha.persona.apellidos ?? ''}`.trim() : ''
	);

	// Se pide a la persona una vez por id (Datos la reusa, no vuelve a pedirla).
	let pedidoPara: string | null = null;
	$effect(() => {
		const actual = id;
		if (actual === pedidoPara) return;
		pedidoPara = actual;
		ficha.error = '';
		// Recien creada en Datos: ya esta, no hace falta pedirla.
		if (actual && String(untrack(() => ficha.persona?.idcolaborador)) === actual) return;
		ficha.persona = null;
		if (!actual) return;
		ficha.cargando = true;
		getData('colaborador', `byId/${actual}`)
			.then((r) => {
				if (pedidoPara !== actual) return;
				ficha.persona = Array.isArray(r) && r[0] ? r[0] : null;
				if (!ficha.persona) ficha.error = 'No encontramos a esta persona. Vuelve a la lista y ábrela otra vez.';
			})
			.catch(() => {
				if (pedidoPara === actual) ficha.error = 'No se pudo cargar la ficha. Revisa tu conexión y recarga la página.';
			})
			.finally(() => {
				if (pedidoPara === actual) ficha.cargando = false;
			});
	});

	// ficha vive en un modulo: al salir se limpia para que la proxima ficha
	// (o "Nuevo empleado") no arranque con la persona anterior ni con datos viejos.
	onDestroy(() => {
		ficha.persona = null;
		ficha.error = '';
		ficha.cargando = false;
	});
</script>

<div class="ficha">
	<a class="volver" href="/panel/empleados/list"><ArrowLeft size={16} aria-hidden="true" /> Empleados</a>

	<header class="cab">
		{#if id && !nombre && ficha.cargando}
			<span class="ui-esqueleto avatar-esq" aria-hidden="true"></span>
			<div><span class="ui-esqueleto linea" aria-hidden="true"></span><span class="sr">Cargando…</span></div>
		{:else}
			{#if nombre}<Avatar {nombre} size={52} />{:else}<span class="avatar-nuevo"><UserRoundPlus size={24} aria-hidden="true" /></span>{/if}
			<div class="ui-aparece">
				<h1>{nombre || 'Nuevo empleado'}</h1>
				<p class="sub">
					{#if ficha.persona}
						DNI {ficha.persona.dni || '-'}
						{#if Number(ficha.persona.estado) === 0}<Badge tono="exito">Activo</Badge>{:else}<Badge tono="neutro">De baja</Badge>{/if}
					{:else}
						Completa sus datos; después podrás agregar su contrato.
					{/if}
				</p>
			</div>
		{/if}
	</header>

	<nav class="pestanas" aria-label="Secciones de la ficha">
		<div class="pistas">
		<a href="/panel/empleados/file/datos{id ? `?id=${id}` : ''}" class:on={!enContratos}
			aria-current={!enContratos ? 'page' : undefined}>
			<UserRound size={16} aria-hidden="true" /> Datos personales
		</a>
		{#if id}
			<a href="/panel/empleados/file/contratos?id={id}" class:on={enContratos}
				aria-current={enContratos ? 'page' : undefined}>
				<FileText size={16} aria-hidden="true" /> Contratos
			</a>
		{:else}
			<span class="off" title="Primero guarda sus datos"><FileText size={16} aria-hidden="true" /> Contratos</span>
		{/if}
		<span class="raya" style="transform: translateX({enContratos ? 100 : 0}%)" aria-hidden="true"></span>
		</div>
	</nav>

	{#if ficha.error}
		<p class="aviso" role="alert">{ficha.error}</p>
	{/if}

	{@render children()}
</div>

<style>
	.ficha { display: flex; flex-direction: column; }
	.volver {
		display: inline-flex; align-items: center; gap: 6px; align-self: flex-start;
		margin: 0 0 14px; padding: 6px 8px 6px 4px; border-radius: 8px;
		color: #4B5563; font-size: 14px; font-weight: 500; text-decoration: none;
		transition: color var(--t-medio) var(--ease), background-color var(--t-medio) var(--ease);
	}
	.volver:hover { color: #111827; background: #EEF0F3; }
	.cab { display: flex; align-items: center; gap: 16px; min-height: 60px; }
	h1 { margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -.01em; color: #111827; }
	.sub { display: flex; align-items: center; gap: 10px; margin: 4px 0 0; font-size: 14px; color: #4B5563; }
	.avatar-nuevo { display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; background: var(--acento-suave); color: var(--acento); }
	.avatar-esq { width: 52px; height: 52px; border-radius: 50%; }
	.linea { display: block; width: 220px; height: 22px; border-radius: 6px; }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

	.pestanas { margin: 24px 0 20px; border-bottom: 1px solid #E5E7EB; }
	.pistas { position: relative; display: grid; grid-template-columns: 1fr 1fr; width: min(100%, 380px); }
	.pestanas a, .off {
		display: inline-flex; align-items: center; justify-content: center; gap: 8px;
		min-height: 44px; color: #4B5563; font-size: 14px; font-weight: 500; text-decoration: none;
		transition: color var(--t-medio) var(--ease);
	}
	.pestanas a:hover { color: #111827; }
	.pestanas a.on { color: var(--acento); font-weight: 600; }
	.off { color: #9CA3AF; cursor: not-allowed; }
	.raya {
		position: absolute; left: 0; bottom: -1px; width: 50%; height: 2px; border-radius: 2px;
		background: var(--acento); transition: transform var(--t-lento) var(--ease);
	}
	.aviso { margin: 0 0 16px; padding: 12px 14px; border-radius: 10px; background: #FEF2F2; color: #991B1B; font-size: 14px; }
</style>
