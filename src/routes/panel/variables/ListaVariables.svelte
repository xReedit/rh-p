<script lang="ts">
	// Lista de una pestaña de Variables (ingresos, descuentos o aportes) con su
	// panel para crear/editar y la confirmacion para eliminar. Las tres pestañas
	// usan este mismo componente; solo cambia `tipo`.
	import { onMount } from 'svelte';
	import { Plus, Pencil, Trash2, RotateCcw, Search } from '@lucide/svelte';
	import { getData, postData, postDataJSON, putData } from '$root/services/httpClient.services';
	import { getValueToken } from '$root/services/login.services';
	import Button from '$root/lib/ui/Button.svelte';
	import IconButton from '$root/lib/ui/IconButton.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Segmented from '$root/lib/ui/Segmented.svelte';
	import Badge from '$root/lib/ui/Badge.svelte';
	import Drawer from '$root/lib/ui/Drawer.svelte';
	import DataTable from '$root/lib/ui/DataTable.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { filtrar } from '$root/lib/ui/tabla';
	import {
		TIPOS, valorTexto, esPorcentaje, afectaA, formDesde, elegirModo, modo, validar, payloadVariable, idNuevo,
		type Tipo, type Modo, type FormVariable
	} from './variables';

	type Variable = Record<string, any>;
	let { tipo }: { tipo: Tipo } = $props();
	const t = $derived(TIPOS[tipo]);

	let todas: Variable[] = $state([]);
	let cargando = $state(true);
	let errorCarga = $state('');
	let pagina = $state(1);
	let q = $state('');

	const filas = $derived(filtrar(todas, q, (v) => [v.descripcion, afectaA(v)]));
	const columnas = $derived([
		{ titulo: 'Nombre' },
		{ titulo: 'Valor', ancho: '160px' },
		{ titulo: t.afecta },
		{ titulo: 'Acciones', oculto: true, derecha: true, ancho: '120px' }
	]);

	// A que se suma o resta (sueldo basico, etc.): opciones del selector
	let globales: Variable[] = $state([]);
	let cargandoGlobales = $state(true);
	let errorGlobales = $state('');

	onMount(() => {
		cargar();
		cargarGlobales();
	});

	/** Con `silencio` no muestra el esqueleto (recarga despues de guardar). Devuelve si pudo. */
	async function cargar(silencio = false): Promise<boolean> {
		if (!silencio) cargando = true;
		errorCarga = '';
		let ok = false;
		try {
			const r = await postDataJSON('variables', `byIdTipoVariable/${tipo}`, { idorg: getValueToken('idorg') });
			if (!Array.isArray(r)) throw new Error();
			todas = r;
			ok = true;
		} catch {
			if (!silencio) errorCarga = `No se pudo traer la lista de ${t.plural.toLowerCase()}. Revisa tu conexión e intenta otra vez.`;
		}
		cargando = false;
		return ok;
	}

	async function cargarGlobales() {
		cargandoGlobales = true;
		errorGlobales = '';
		try {
			const r = await getData('variables_globales', `byIdOrg/${getValueToken('idorg')}`);
			if (!Array.isArray(r)) throw new Error();
			globales = r;
		} catch {
			errorGlobales = 'No se pudieron traer las opciones. Revisa tu conexión y toca Reintentar.';
		}
		cargandoGlobales = false;
	}

	// ---------- crear / editar ----------
	let editando = $state(false);
	let actual: Variable | null = $state(null);
	let form: FormVariable = $state(formDesde(null));
	let errores: Partial<Record<keyof FormVariable, string>> = $state({});
	let guardando = $state(false);
	let errorGuardar = $state('');
	let resaltada: string | number | null = $state(null);
	let resalteN = $state(0);

	function abrir(v: Variable | null) {
		actual = v;
		form = formDesde(v);
		errores = {};
		errorGuardar = '';
		editando = true;
	}

	function cambiarModo(m: string) {
		form = elegirModo(form, m as Modo);
		errores = { ...errores, valor: undefined };
	}

	async function guardar(e: SubmitEvent) {
		e.preventDefault();
		if (guardando) return;
		errores = validar(form);
		if (Object.keys(errores).length) return;
		guardando = true;
		errorGuardar = '';
		const original = actual ? $state.snapshot(actual) : null;
		const payload = payloadVariable($state.snapshot(form), tipo, original);
		let ok = false;
		try {
			const r = original
				? await putData('variables', `update/${original.idvariables}`, payload)
				: await postData('variables', 'create', payload);
			ok = r.ok;
		} catch {
			ok = false;
		}
		guardando = false;
		if (!ok) {
			errorGuardar = 'No se pudo guardar. Revisa tu conexión e intenta otra vez.';
			return;
		}
		editando = false;
		avisar(original ? 'Cambios guardados' : `${payload.descripcion} agregado`);

		// Guardar ya salio bien: si falla la recarga no se dice "no se pudo guardar"
		// (otro clic lo duplicaria).
		const antes = todas.map((v) => v.idvariables);
		if (!(await cargar(true))) {
			avisar('Guardado, pero no se pudo actualizar la lista. Recarga la página para verlo.', 'error');
			return;
		}
		resaltada = original ? original.idvariables : idNuevo(antes, todas);
		resalteN++;
	}

	// ---------- eliminar ----------
	let borrando = $state(false);
	let sel: Variable | null = $state(null);
	let eliminando = $state(false);
	let errorEliminar = $state('');

	function pedirEliminar(v: Variable) {
		sel = v;
		errorEliminar = '';
		borrando = true;
	}

	async function eliminar() {
		if (!sel || eliminando) return;
		eliminando = true;
		errorEliminar = '';
		const { idvariables: id, descripcion } = sel;
		try {
			const r = await putData('variables', `removeById/${id}`);
			if (!r.ok) throw new Error();
			todas = todas.filter((v) => v.idvariables !== id);
			borrando = false;
			avisar(`${descripcion} eliminado`);
		} catch {
			errorEliminar = 'No se pudo eliminar. Revisa tu conexión e intenta otra vez.';
		}
		eliminando = false;
	}
</script>

<div class="lista">
	<p class="ayuda">{t.ayuda}</p>

	{#if errorCarga}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorCarga}</span>
			<Button onclick={() => cargar()} icon={RotateCcw}>Reintentar</Button>
		</div>
	{:else}
		<div class="herramientas">
			<label class="buscar">
				<Search size={16} aria-hidden="true" />
				<input type="search" bind:value={q} oninput={() => (pagina = 1)} placeholder="Buscar por nombre"
					aria-label="Buscar {t.singular}" />
			</label>
			<Button variante="primario" icon={Plus} onclick={() => abrir(null)} disabled={cargando}>{t.nuevo}</Button>
		</div>

		<DataTable etiqueta={t.plural} {filas} {columnas} clave={(v) => v.idvariables} {cargando} bind:pagina
			{resaltada} {resalteN} por={10}>
			{#snippet fila(v)}
				<td class="nom">{v.descripcion}</td>
				<td>
					{#if esPorcentaje(v)}<span class="pct">{valorTexto(v)}</span>{:else}<Badge tono="info">Importe fijo</Badge>{/if}
				</td>
				<td class="tenue">{afectaA(v) || '-'}</td>
				<td>
					<div class="acciones">
						<IconButton label="Editar {v.descripcion}" icon={Pencil} onclick={() => abrir(v)} />
						<IconButton label="Eliminar {v.descripcion}" icon={Trash2} tono="peligro" onclick={() => pedirEliminar(v)} />
					</div>
				</td>
			{/snippet}
			{#snippet vacio()}
				{#if q.trim()}
					Ninguno coincide con "{q.trim()}". Prueba con otra palabra.
				{:else}
					Todavía no hay {t.plural.toLowerCase()}. Agrega el primero con "{t.nuevo}".
				{/if}
			{/snippet}
		</DataTable>
	{/if}
</div>

<Drawer bind:abierto={editando} titulo={actual ? `Editar ${t.singular}` : t.nuevo}
	subtitulo={actual ? actual.descripcion : t.ayuda} bloqueado={guardando}>
	<form id="form-variable-{tipo}" class="form" onsubmit={guardar} novalidate>
		<Field label="Nombre" error={errores.descripcion}>
			<input class="mayus" bind:value={form.descripcion} maxlength="100" autocomplete="off"
				placeholder="Ej.: BONO NOCTURNO" />
		</Field>

		<div class="modo">
			<span class="etq">Cómo se calcula</span>
			<Segmented label="Cómo se calcula" valor={modo(form)} onchange={cambiarModo}
				opciones={[{ valor: 'porcentaje', texto: 'Porcentaje' }, { valor: 'fijo', texto: 'Importe fijo' }]} />
		</div>

		{#if modo(form) === 'porcentaje'}
			<Field label="Porcentaje" error={errores.valor} ayuda="Solo el número. Ej.: 10 para el 10%.">
				<input type="number" step="any" inputmode="decimal" bind:value={form.valor} autocomplete="off" />
			</Field>
		{:else}
			<p class="nota">El importe se escribe en la planilla de cada empleado, al agregarle este {t.singular}.</p>
		{/if}

		<Field label={t.afecta} error={errores.idvariables_globales || errorGlobales}>
			<select bind:value={form.idvariables_globales} disabled={cargandoGlobales || !!errorGlobales}>
				<option value={0}>{cargandoGlobales ? 'Cargando opciones...' : 'Elige una opción'}</option>
				{#each globales as g (g.idvariables_globales)}
					<option value={g.idvariables_globales}>{g.descripcion}</option>
				{/each}
			</select>
		</Field>
		{#if errorGlobales}
			<div><Button icon={RotateCcw} onclick={cargarGlobales}>Reintentar</Button></div>
		{/if}

		{#if errorGuardar}<p class="err" role="alert">{errorGuardar}</p>{/if}
	</form>
	{#snippet pie()}
		<Button onclick={() => (editando = false)} disabled={guardando}>Cancelar</Button>
		<Button variante="primario" type="submit" form="form-variable-{tipo}" cargando={guardando}
			disabled={cargandoGlobales || !!errorGlobales}>
			{guardando ? 'Guardando' : 'Guardar'}
		</Button>
	{/snippet}
</Drawer>

<Drawer bind:abierto={borrando} titulo="Eliminar {t.singular}" subtitulo={sel?.descripcion ?? ''} bloqueado={eliminando}>
	<p class="nota">
		{sel?.descripcion} deja de aparecer en esta lista y ya no podrás agregarlo a la planilla.
	</p>
	{#if errorEliminar}<p class="err" role="alert">{errorEliminar}</p>{/if}
	{#snippet pie()}
		<Button onclick={() => (borrando = false)} disabled={eliminando}>Cancelar</Button>
		<Button variante="peligro" icon={Trash2} cargando={eliminando} onclick={eliminar}>
			{eliminando ? 'Eliminando' : 'Eliminar'}
		</Button>
	{/snippet}
</Drawer>

<style>
	.lista { display: flex; flex-direction: column; gap: 16px; font-size: 14px; color: #111827; }
	.ayuda { margin: 0; color: #4B5563; font-size: 14px; }
	.herramientas { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
	.buscar {
		flex: 1 1 240px;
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
	.nom { font-weight: 600; }
	.pct { font-weight: 600; font-variant-numeric: tabular-nums; }
	.tenue { color: #374151; }
	.acciones { display: flex; justify-content: flex-end; gap: 6px; }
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
	.form { display: flex; flex-direction: column; gap: 18px; }
	.mayus { text-transform: uppercase; }
	.modo { display: flex; flex-direction: column; gap: 6px; }
	.etq { font-size: 14px; font-weight: 500; color: #111827; }
	.nota { margin: 0; padding: 12px 14px; border-radius: 10px; background: #F9FAFB; color: #374151; font-size: 13px; line-height: 1.5; }
	.err { margin: 0; color: #B91C1C; font-size: 13px; }
</style>
