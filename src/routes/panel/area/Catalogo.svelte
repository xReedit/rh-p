<script lang="ts">
	// Areas y Roles son la misma pantalla: una lista de nombres con cuantos
	// empleados tiene cada uno, y "Agregar". Mismos endpoints de siempre:
	// GET {recurso}/byListColaborador/{idsede} y POST {recurso}/create.
	import { onMount } from 'svelte';
	import { Plus, RotateCcw, Search } from '@lucide/svelte';
	import { getData, postData } from '$root/services/httpClient.services';
	import { getValueToken } from '$root/services/login.services';
	import Button from '$root/lib/ui/Button.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Drawer from '$root/lib/ui/Drawer.svelte';
	import DataTable from '$root/lib/ui/DataTable.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { filtrar } from '$root/lib/ui/tabla';
	import { payloadNombre, yaExiste, textoEmpleados } from './catalogo';

	type Props = {
		/** 'area' o 'rol': el controlador de la API */
		recurso: 'area' | 'rol';
		/** Campo id de la fila: idarea / idrol */
		idCampo: string;
		titulo: string;
		bajada: string;
		/** Nombre de la columna y del campo: "Área", "Rol" */
		columna: string;
		/** Texto del boton y del panel: "Nueva área", "Nuevo rol" */
		textoNuevo: string;
		ejemplo: string;
		nota: string;
		maxlength?: number;
	};
	let { recurso, idCampo, titulo, bajada, columna, textoNuevo, ejemplo, nota, maxlength }: Props = $props();

	type Item = Record<string, any>;

	let items: Item[] = $state([]);
	let cargando = $state(true);
	let errorCarga = $state('');
	let pagina = $state(1);
	let q = $state('');

	const filas = $derived(filtrar(items, q, (i) => [i.descripcion]));
	const columnas = $derived([{ titulo: columna }, { titulo: 'Empleados', ancho: '40%' }]);

	onMount(() => {
		cargar();
	});

	/** silencioso: recarga tras guardar sin tapar la lista con el esqueleto. Devuelve si pudo. */
	async function cargar(silencioso = false): Promise<boolean> {
		if (!silencioso) {
			cargando = true;
			errorCarga = '';
		}
		let ok = false;
		try {
			const r = await getData(recurso, `byListColaborador/${getValueToken('idsede')}`);
			if (!Array.isArray(r)) throw new Error();
			items = r;
			ok = true;
		} catch {
			if (!silencioso) errorCarga = `No se pudo traer la lista de ${titulo.toLowerCase()}. Revisa tu conexión e intenta otra vez.`;
		}
		cargando = false;
		return ok;
	}

	// ---------- agregar ----------
	let abierto = $state(false);
	let nombre = $state('');
	let error = $state('');
	let guardando = $state(false);
	let resaltada: string | number | null = $state(null);
	let resalteN = $state(0);
	const repetido = $derived(yaExiste(nombre, items));

	function abrir() {
		nombre = '';
		error = '';
		abierto = true;
	}

	async function guardar(e: SubmitEvent) {
		e.preventDefault();
		if (guardando) return;
		const payload = payloadNombre(nombre);
		if (!payload) {
			error = 'Escribe el nombre.';
			return;
		}
		guardando = true;
		error = '';
		let ok = false;
		try {
			const r = await postData(recurso, 'create', payload);
			ok = r.status === 200;
		} catch {
			ok = false;
		}
		if (!ok) {
			error = 'No se pudo guardar. Revisa tu conexión e intenta otra vez.';
			guardando = false;
			return;
		}

		// Guardado: se cierra ya, aunque falle la recarga, para que otro clic no lo duplique.
		abierto = false;
		guardando = false;
		if (await cargar(true)) {
			const nuevo = items.find((i) => i.descripcion === payload.descripcion);
			if (nuevo) {
				q = '';
				resaltada = nuevo[idCampo];
				resalteN++;
				const pos = items.indexOf(nuevo);
				pagina = Math.floor(pos / 10) + 1;
			}
			avisar(`Listo, se agregó ${payload.descripcion}`);
		} else {
			avisar('Guardado, pero no se pudo actualizar la lista. Recarga la página.', 'error');
		}
	}
</script>

<div class="pagina">
	<header class="cab">
		<div>
			<p class="miga">Ajustes / {titulo}</p>
			<h1>{titulo}</h1>
			<p class="bajada">{bajada}</p>
		</div>
		<Button variante="primario" icon={Plus} onclick={abrir} disabled={cargando || !!errorCarga}>{textoNuevo}</Button>
	</header>

	{#if errorCarga}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorCarga}</span>
			<Button onclick={() => cargar()} icon={RotateCcw}>Reintentar</Button>
		</div>
	{:else}
		<label class="buscar">
			<Search size={16} aria-hidden="true" />
			<input type="search" bind:value={q} oninput={() => (pagina = 1)} placeholder="Buscar por nombre"
				aria-label="Buscar en {titulo.toLowerCase()}" />
		</label>

		<div class="tabla-corta">
			<DataTable etiqueta={titulo} {filas} {columnas} clave={(i) => i[idCampo]} {cargando} bind:pagina
				{resaltada} {resalteN} por={10}>
				{#snippet fila(i)}
					<td class="nom">{i.descripcion}</td>
					<td class="tenue">{textoEmpleados(i.cantidad)}</td>
				{/snippet}
				{#snippet vacio()}
					{#if q.trim()}
						Nada coincide con "{q.trim()}".
					{:else}
						Todavía no hay ninguno. Agrega el primero con "{textoNuevo}".
					{/if}
				{/snippet}
			</DataTable>
		</div>
	{/if}
</div>

<Drawer bind:abierto titulo={textoNuevo} bloqueado={guardando}>
	<p class="nota">{nota}</p>
	<form id="form-{recurso}" class="form" onsubmit={guardar}>
		<Field label="Nombre" {error}
			ayuda={repetido ? 'Ya hay uno con ese nombre. Si es el mismo, no hace falta crearlo otra vez.' : ''}>
			<input bind:value={nombre} {maxlength} placeholder={ejemplo} autocomplete="off" class="mayus" />
		</Field>
	</form>
	{#snippet pie()}
		<Button onclick={() => (abierto = false)} disabled={guardando}>Cancelar</Button>
		<Button variante="primario" type="submit" form="form-{recurso}" cargando={guardando}>
			{guardando ? 'Guardando' : 'Guardar'}
		</Button>
	{/snippet}
</Drawer>

<style>
	.pagina { display: flex; flex-direction: column; gap: 20px; max-width: 760px; font-size: 14px; color: #111827; }
	.cab { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.bajada { margin: 6px 0 0; max-width: 520px; font-size: 14px; line-height: 1.5; color: #4B5563; }
	.buscar {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 42px;
		padding: 0 12px;
		border: 1px solid #D1D5DB;
		border-radius: 10px;
		background: #fff;
		color: #6B7280;
		transition: border-color var(--t-medio) var(--ease), box-shadow var(--t-medio) var(--ease);
	}
	.buscar:focus-within { border-color: var(--acento); box-shadow: 0 0 0 3px rgb(37 99 235 / .15); }
	.buscar input {
		flex: 1;
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
		outline: 0;
		box-shadow: none;
		background: transparent;
		color: #111827;
		font: inherit;
	}
	/* Dos columnas: entra en un celular sin scroll de costado */
	.tabla-corta :global(table) { min-width: 0; }
	.nom { font-weight: 600; }
	.tenue { color: #374151; }
	.error-carga {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 16px;
		border: 1px solid #FECACA;
		border-radius: 12px;
		background: #FEF2F2;
		color: #991B1B;
	}
	.form { display: flex; flex-direction: column; gap: 16px; }
	.mayus { text-transform: uppercase; }
	.mayus::placeholder { text-transform: none; }
	.nota { margin: 0; padding: 12px 14px; border-radius: 10px; background: #F9FAFB; color: #374151; font-size: 13px; line-height: 1.5; }
</style>
