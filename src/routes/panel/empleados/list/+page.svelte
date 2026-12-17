<script lang="ts">
	// Empleados: piloto del kit (diseño A).
	//
	// La baja no borra: el D.S. 004-2006-TR obliga a guardar el registro de
	// jornada 5 anos. Solo deja de aparecer en el dia, los reportes y la planilla,
	// y se puede recuperar desde "De baja".
	import { onMount } from 'svelte';
	import { Plus, Pencil, UserMinus, RotateCcw, Search, ExternalLink, IdCard } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { getData, postDataJSON, putData } from '$root/services/httpClient.services';
	import { getValueToken } from '$root/services/login.services';
	import { convertValuesUpperCase } from '$root/services/utils';
	import Button from '$root/lib/ui/Button.svelte';
	import IconButton from '$root/lib/ui/IconButton.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Segmented from '$root/lib/ui/Segmented.svelte';
	import Badge from '$root/lib/ui/Badge.svelte';
	import Avatar from '$root/lib/ui/Avatar.svelte';
	import StatCard from '$root/lib/ui/StatCard.svelte';
	import Drawer from '$root/lib/ui/Drawer.svelte';
	import DataTable from '$root/lib/ui/DataTable.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { filtrar } from '$root/lib/ui/tabla';
	import { resumen } from './empleados';

	type Colab = Record<string, any>;

	let todos: Colab[] = $state([]);
	let cargando = $state(true);
	let errorCarga = $state('');

	let vista = $state('act');
	let version = $state(0);
	let pagina = $state(1);
	let q = $state('');

	const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
	const nombre = (c: Colab) => `${c.nombres || ''} ${c.apellidos || ''}`.trim();
	const lugar = (c: Colab) => [c.nom_sede, c.ciudad_sede].filter(Boolean).join(' · ');
	const fecha = (f?: string | null) => (f ? String(f).slice(0, 10).split('-').reverse().join('/') : '—');

	const stats = $derived(cargando || errorCarga ? null : resumen(todos as any, hoy));
	const base = $derived(todos.filter((c) => (vista === 'act' ? c.estado === 0 : c.estado !== 0)));
	const filas = $derived(filtrar(base, q, (c) => [nombre(c), c.dni]));

	const columnas = $derived([
		{ titulo: 'Empleado' },
		{ titulo: 'Lugar de trabajo' },
		{ titulo: vista === 'act' ? 'Ingreso' : 'Baja' },
		{ titulo: 'Estado' },
		{ titulo: 'Acciones', oculto: true, derecha: true, ancho: '120px' }
	]);

	onMount(() => {
		miSede = Number(getValueToken('idsede')) || 0;
		cargar();
	});

	async function cargar() {
		cargando = true;
		errorCarga = '';
		try {
			const r = await getData('colaborador', `byIdorg/${getValueToken('idorg')}`);
			if (!Array.isArray(r)) throw new Error();
			todos = r;
		} catch {
			errorCarga = 'No se pudo traer la lista de empleados. Revisa tu conexion e intenta otra vez.';
		}
		cargando = false;
	}

	function cambiarVista() {
		pagina = 1;
		version++;
	}

	// ---------- edicion rapida ----------
	// La API, al actualizar, pone el local del usuario que entro (token). Editar
	// aqui a alguien de OTRO local lo moveria de local sin aviso: se bloquea.
	let miSede = $state(0); // se lee del token en onMount (en el servidor no hay localStorage)
	let editando = $state(false);
	let actual: Colab | null = $state(null);
	let form = $state({ nombres: '', apellidos: '', dni: '', telefono: '', correo: '' });
	let guardando = $state(false);
	let errorEdit = $state('');
	let resaltada: number | null = $state(null);
	let resalteN = $state(0);
	const otroLocal = $derived(!!actual && miSede > 0 && Number(actual.idsede) !== miSede);

	function abrirEdicion(c: Colab) {
		actual = c;
		form = {
			nombres: c.nombres || '',
			apellidos: c.apellidos || '',
			dni: c.dni || '',
			telefono: c.telefono || '',
			correo: c.correo || ''
		};
		errorEdit = '';
		editando = true;
	}

	async function guardar(e: SubmitEvent) {
		e.preventDefault();
		if (!actual || otroLocal) return;
		if (!form.nombres.trim()) {
			errorEdit = 'Escribe el nombre.';
			return;
		}
		guardando = true;
		errorEdit = '';
		const payload = convertValuesUpperCase({ ...form }) as Record<string, string>;
		try {
			const r = await putData('colaborador', `update/${actual.idcolaborador}`, payload);
			if (r.status !== 200) throw new Error();
			const id = actual.idcolaborador;
			todos = todos.map((c) => (c.idcolaborador === id ? { ...c, ...payload } : c));
			editando = false;
			resaltada = id;
			resalteN++;
			avisar('Cambios guardados');
		} catch {
			errorEdit = 'No se pudo guardar. Revisa tu conexion e intenta otra vez.';
		}
		guardando = false;
	}

	// ---------- baja y recuperar (mismos endpoints que antes) ----------
	let dandoBaja = $state(false);
	let sel: Colab | null = $state(null);
	let fbaja = $state('');
	let mbaja = $state('');
	let errorBaja = $state('');
	let guardandoBaja = $state(false);

	function abrirBaja(c: Colab) {
		sel = c;
		fbaja = hoy;
		mbaja = '';
		errorBaja = '';
		dandoBaja = true;
	}

	async function confirmarBaja(e: SubmitEvent) {
		e.preventDefault();
		if (!sel) return;
		if (!mbaja.trim()) {
			errorBaja = 'Escribe por que deja de trabajar.';
			return;
		}
		guardandoBaja = true;
		errorBaja = '';
		try {
			const r = await postDataJSON('asistencia-rrhh', 'personal/baja', {
				idcolaborador: sel.idcolaborador,
				fecha: fbaja,
				motivo: mbaja.trim()
			});
			if (!r?.success) throw new Error(r?.error || 'No se pudo dar de baja.');
			const quien = nombre(sel);
			dandoBaja = false;
			avisar(`${quien} quedo de baja. Lo recuperas en "De baja" si fue un error.`);
			await cargar();
		} catch (err: any) {
			errorBaja = err?.message || 'No se pudo dar de baja.';
		}
		guardandoBaja = false;
	}

	let recuperando: number | null = $state(null);
	async function recuperar(c: Colab) {
		recuperando = c.idcolaborador;
		try {
			const r = await postDataJSON('asistencia-rrhh', 'personal/reactivar', { idcolaborador: c.idcolaborador });
			if (!r?.success) throw new Error(r?.error || 'No se pudo recuperar.');
			avisar(`${nombre(c)} esta activo otra vez. Si marcaba con celular, tiene que volver a enrolarse.`);
			await cargar();
		} catch (err: any) {
			avisar(err?.message || 'No se pudo recuperar.', 'error');
		}
		recuperando = null;
	}
</script>

<div class="pagina">
	<header class="cab">
		<div>
			<p class="miga">Personas / Empleados</p>
			<h1>Empleados</h1>
		</div>
		<Button variante="primario" icon={Plus} href="./file/datos">Nuevo empleado</Button>
	</header>

	<section class="stats" aria-label="Resumen">
		<StatCard titulo="Activos" valor={stats?.activos ?? null} />
		<StatCard titulo="De baja" valor={stats?.deBaja ?? null} />
		<StatCard titulo="Ingresaron este mes" valor={stats?.ingresosMes ?? null} />
		<StatCard titulo="Bajas este mes" valor={stats?.bajasMes ?? null} tono={stats?.bajasMes ? 'aviso' : 'normal'} />
	</section>

	{#if errorCarga}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorCarga}</span>
			<Button onclick={cargar} icon={RotateCcw}>Reintentar</Button>
		</div>
	{:else}
		<div class="herramientas">
			<label class="buscar">
				<Search size={16} aria-hidden="true" />
				<input type="search" bind:value={q} oninput={() => (pagina = 1)} placeholder="Buscar por nombre o DNI"
					aria-label="Buscar empleado" />
			</label>
			<Segmented label="Estado" bind:valor={vista} onchange={cambiarVista}
				opciones={[{ valor: 'act', texto: 'Activos' }, { valor: 'baja', texto: 'De baja' }]} />
		</div>

		<DataTable etiqueta="Empleados" {filas} {columnas} clave={(c) => c.idcolaborador} {cargando} {version}
			bind:pagina {resaltada} {resalteN} por={10}>
			{#snippet fila(c)}
				<td>
					<div class="persona">
						<Avatar nombre={nombre(c)} />
						<div>
							<a class="nom" href="./file/datos?id={c.idcolaborador}">{nombre(c)}</a>
							<div class="sub">DNI {c.dni || '—'}</div>
						</div>
					</div>
				</td>
				<td class="tenue">{lugar(c) || '—'}</td>
				<td class="tenue">
					{#if vista === 'act'}
						{fecha(c.f_ingreso)}
					{:else}
						{fecha(c.f_baja)}{#if c.motivo_baja}<div class="sub">{c.motivo_baja}</div>{/if}
					{/if}
				</td>
				<td>
					{#if c.estado === 0}<Badge tono="exito">Activo</Badge>{:else}<Badge>De baja</Badge>{/if}
				</td>
				<td>
					<div class="acciones">
						{#if vista === 'act'}
							<IconButton label="Ver ficha de {nombre(c)}" icon={IdCard} onclick={() => goto(`./file/datos?id=${c.idcolaborador}`)} />
							<IconButton label="Editar a {nombre(c)}" icon={Pencil} onclick={() => abrirEdicion(c)} />
							<IconButton label="Dar de baja a {nombre(c)}" icon={UserMinus} tono="peligro" onclick={() => abrirBaja(c)} />
						{:else}
							<Button icon={RotateCcw} cargando={recuperando === c.idcolaborador} onclick={() => recuperar(c)}>Recuperar</Button>
						{/if}
					</div>
				</td>
			{/snippet}
			{#snippet vacio()}
				{#if q.trim()}
					Nadie coincide con "{q.trim()}". Prueba con el DNI o solo el apellido.
				{:else if vista === 'act'}
					Todavia no hay empleados. Agrega el primero con "Nuevo empleado".
				{:else}
					No hay nadie de baja.
				{/if}
			{/snippet}
		</DataTable>
	{/if}
</div>

<Drawer bind:abierto={editando} titulo="Editar empleado" subtitulo={actual ? `DNI ${actual.dni || '—'} · ${lugar(actual)}` : ''}
	bloqueado={guardando}>
	{#snippet cabecera()}
		{#if actual}<Avatar nombre={nombre(actual)} size={44} />{/if}
	{/snippet}
	{#if otroLocal}
		<p class="nota">
			Esta persona esta registrada en otro local y aqui no se puede editar: guardar la cambiaria de local.
			Para editarla, entra con el usuario de ese local (cambiar de local en el menu no alcanza).
		</p>
	{/if}
	<form id="form-editar" class="form" onsubmit={guardar}>
		<Field label="Nombres"><input bind:value={form.nombres} required disabled={otroLocal} autocomplete="off" /></Field>
		<Field label="Apellidos"><input bind:value={form.apellidos} disabled={otroLocal} autocomplete="off" /></Field>
		<Field label="DNI"><input bind:value={form.dni} inputmode="numeric" maxlength="12" disabled={otroLocal} autocomplete="off" /></Field>
		<Field label="Telefono"><input bind:value={form.telefono} inputmode="tel" disabled={otroLocal} autocomplete="off" /></Field>
		<Field label="Correo"><input bind:value={form.correo} type="email" disabled={otroLocal} autocomplete="off" /></Field>
		{#if errorEdit}<p class="err" role="alert">{errorEdit}</p>{/if}
	</form>
	{#if actual && !otroLocal}
		<a class="ficha" href="./file/datos?id={actual.idcolaborador}">
			Ficha completa y contratos <ExternalLink size={14} aria-hidden="true" />
		</a>
	{/if}
	{#snippet pie()}
		<Button onclick={() => (editando = false)} disabled={guardando}>Cancelar</Button>
		<Button variante="primario" type="submit" form="form-editar" cargando={guardando} disabled={otroLocal}>
			{guardando ? 'Guardando' : 'Guardar cambios'}
		</Button>
	{/snippet}
</Drawer>

<Drawer bind:abierto={dandoBaja} titulo="Dar de baja" subtitulo={sel ? nombre(sel) : ''} bloqueado={guardandoBaja}>
	<p class="nota">
		Deja de aparecer en el marcador, los reportes y la planilla. Su historial se guarda y lo puedes recuperar
		despues.
	</p>
	<form id="form-baja" class="form" onsubmit={confirmarBaja}>
		<Field label="Ultimo dia de trabajo"><input type="date" bind:value={fbaja} required /></Field>
		<Field label="Motivo" error={errorBaja}>
			<input bind:value={mbaja} maxlength="150" placeholder="Renuncia, fin de contrato, despido..." />
		</Field>
	</form>
	{#snippet pie()}
		<Button onclick={() => (dandoBaja = false)} disabled={guardandoBaja}>Cancelar</Button>
		<Button variante="peligro" type="submit" form="form-baja" cargando={guardandoBaja}>
			{guardandoBaja ? 'Guardando' : 'Dar de baja'}
		</Button>
	{/snippet}
</Drawer>

<style>
	.pagina { display: flex; flex-direction: column; gap: 20px; font-size: 14px; color: #111827; }
	.cab { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }
	.herramientas { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
	.buscar {
		flex: 1 1 260px;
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
	.persona { display: flex; align-items: center; gap: 12px; }
	.nom { display: block; font-weight: 600; color: inherit; text-decoration: none; }
	.nom:hover { color: var(--acento); text-decoration: underline; }
	.sub { font-size: 12px; color: #4B5563; }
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
	.form { display: flex; flex-direction: column; gap: 16px; }
	.nota { margin: 0; padding: 12px 14px; border-radius: 10px; background: #F9FAFB; color: #374151; font-size: 13px; line-height: 1.5; }
	.err { margin: 0; color: #B91C1C; font-size: 13px; }
	.ficha { display: inline-flex; align-items: center; gap: 6px; color: var(--acento); font-weight: 600; text-decoration: none; }
	.ficha:hover { text-decoration: underline; }
</style>
