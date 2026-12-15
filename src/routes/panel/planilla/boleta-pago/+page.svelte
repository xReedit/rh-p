<script lang="ts">
	// Boleta de pago de una persona en un periodo (diseño A).
	// Se abre desde la planilla con ?id=<colaborador>&periodo=AAAA-MM.
	// Se imprime con @media print: sin menu, sin botones, solo la hoja.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { ArrowLeft, Lock, LockOpen, Plus, Printer, RotateCcw, Trash2 } from '@lucide/svelte';
	import { getData, postData, putData } from '$root/services/httpClient.services';
	import { getValueToken } from '$root/services/login.services';
	import { getNomPerido } from '$root/services/utils';
	import Button from '$root/lib/ui/Button.svelte';
	import IconButton from '$root/lib/ui/IconButton.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Badge from '$root/lib/ui/Badge.svelte';
	import Drawer from '$root/lib/ui/Drawer.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { soles, porUnidad, nombreUnidad } from '../montos';
	import {
		ID_SUELDO_BASE, separar, totales, totalPagado, importeConcepto,
		payloadConcepto, payloadSueldoBase, payloadCierre, fechaCorta, sueldoCambio, payloadSueldoDesdeMes, nombreConcepto
	} from './boleta';

	type Fila = Record<string, any>;
	type Tipo = 1 | 2 | 3;

	const TIPOS: Record<Tipo, { titulo: string; uno: string; vacio: string }> = {
		1: { titulo: 'Ingresos', uno: 'ingreso', vacio: 'Sin ingresos.' },
		2: { titulo: 'Descuentos', uno: 'descuento', vacio: 'Sin descuentos.' },
		3: { titulo: 'Aportes', uno: 'aporte', vacio: 'Sin aportes.' }
	};

	let idOrg = '';
	let idColaborador = '';
	/** AAAA-MM-01: asi lo pide la API */
	let periodo = '';
	let nomPeriodo = $state('');
	/** Se llego aqui sin decir de quien es la boleta ni de que periodo (F5, enlace guardado). */
	let faltanDatos = $state(false);

	let cargando = $state(true);
	let errorCarga = $state('');
	let dataSedePrincipal: Fila | null = $state(null);
	let dataColaborador: Fila | null = $state(null);
	let dataBoleta: Fila[] = $state([]);
	let listVariablesMaster: Fila[] = $state([]);
	let idplanilla_perido: number | string | null = $state(null);
	let observacionesCierre = $state('');
	let planillaCerrada = $state(false);

	const listas = $derived(separar(dataBoleta));
	const total = $derived(totales(listas));
	const nombre = $derived(dataColaborador ? `${dataColaborador.nombres ?? ''} ${dataColaborador.apellidos ?? ''}`.trim() : '');

	/** Fecha de registro como siempre se mando: AAAA-MM-DD */
	const hoy = () => new Date().toISOString().split('T')[0];

	onMount(() => {
		idOrg = getValueToken('idorg');
		idColaborador = page.url.searchParams.get('id') || '';
		const p = page.url.searchParams.get('periodo') || '';
		if (!idColaborador || !p) {
			faltanDatos = true;
			cargando = false;
			return;
		}
		nomPeriodo = getNomPerido(p);
		periodo = p + '-01'; // el primer dia
		cargar();
	});

	async function cargar() {
		cargando = true;
		errorCarga = '';
		try {
			await getDataSedePrincipal();
			await getDataBoletaGenerales();
			await getDatosBoleta();
			// Antes de soltar los botones: sin esto "Cerrar planilla" creaba un cierre nuevo.
			// Y antes del sueldo base: con la planilla cerrada la boleta no se toca.
			await getDatosPlanilla();
			await addRowSueldoBasicoMensual();
			await getListVariables();
		} catch {
			errorCarga = 'No se pudo cargar la boleta. Revisa tu conexión e inténtalo otra vez.';
		}
		cargando = false;
	}

	async function getDataSedePrincipal() {
		const r = await getData('sede', `byIdOrg-principal/${idOrg}`);
		dataSedePrincipal = Array.isArray(r) && r[0] ? r[0] : null;
	}

	async function getDataBoletaGenerales() {
		const r = await getData('planilla', `colaborador-datos/${idColaborador}`);
		dataColaborador = Array.isArray(r) && r[0] ? r[0] : null;
	}

	async function getDatosBoleta() {
		const r = await getData('colaborador-boleta', `byIdColaborador/${idColaborador}/${periodo}`);
		dataBoleta = Array.isArray(r) ? r : [];
	}

	async function getListVariables() {
		const r = await getData('variables', 'all');
		listVariablesMaster = Array.isArray(r) ? r : [];
	}

	async function getDatosPlanilla() {
		const r = await getData('planilla', `byIdColaborador/${idColaborador}/${periodo}`);
		const d = Array.isArray(r) && r[0] ? r[0] : null;
		idplanilla_perido = d ? d.idplanilla_periodo : null;
		if (d) observacionesCierre = d.observaciones ?? '';
		planillaCerrada = idplanilla_perido === null ? false : d?.cerrado === '1';
	}

	/** El sueldo base (variable 42) entra solo a la boleta; si cambio en el contrato, se actualiza. */
	async function addRowSueldoBasicoMensual() {
		const sueldo = dataColaborador?.suedo_basico;
		if (sueldo === null || sueldo === undefined || sueldo === '') return;
		const fila = dataBoleta.find((x) => x.idvariables === ID_SUELDO_BASE);
		if (!fila) {
			await postData('colaborador-boleta', 'create', payloadSueldoBase(sueldo, idColaborador, periodo, hoy()));
			await getDatosBoleta();
		} else if (sueldoCambio(fila.importe, sueldo)) {
			// La fila es PERMANENTE (la leen los meses siguientes y los pasados): la API
			// la parte en este mes, asi los meses anteriores conservan su sueldo.
			if (!planillaCerrada) {
				const r = await putData('colaborador-boleta', 'sueldo-base', payloadSueldoDesdeMes(sueldo, idColaborador, periodo));
				if (r?.status === 200) {
					await getDatosBoleta();
					return;
				}
			}
			// Cerrada o sin poder guardar: se muestra el del contrato, como siempre hizo esta pantalla.
			const id = fila.idcolaborador_boleta;
			dataBoleta = dataBoleta.map((x) => (x.idcolaborador_boleta === id ? { ...x, importe: sueldo } : x));
		}
	}

	// ---------- agregar concepto ----------
	let agregando = $state(false);
	let tipoAgregar: Tipo = $state(1);
	let form = $state({ idvariables: null as number | null, valor: '' as string | number, fecha_registro: '', observaciones: '', permanente: false });
	let guardandoConcepto = $state(false);
	let errorConcepto = $state('');
	const opciones = $derived(listVariablesMaster.filter((x) => x.idtipo_variable === tipoAgregar));
	const sel = $derived(opciones.find((x) => x.idvariables === form.idvariables) ?? null);
	const vistaPrevia = $derived(sel ? Number(importeConcepto(sel, form.valor)) : NaN);

	function abrirAgregar(tipo: Tipo) {
		if (planillaCerrada || cargando) return;
		tipoAgregar = tipo;
		const primera = listVariablesMaster.find((x) => x.idtipo_variable === tipo);
		form = { idvariables: primera?.idvariables ?? null, valor: primera?.valor ?? '', fecha_registro: '', observaciones: '', permanente: false };
		errorConcepto = '';
		agregando = true;
	}

	function cambiarConcepto() {
		form.valor = sel?.valor ?? '';
	}

	async function guardarConcepto(e: SubmitEvent) {
		e.preventDefault();
		if (guardandoConcepto || !sel) return;
		if (sel.fijo === '1' && (form.valor === '' || form.valor === null || isNaN(Number(form.valor)))) {
			errorConcepto = 'Escribe el importe.';
			return;
		}
		guardandoConcepto = true;
		errorConcepto = '';
		try {
			const r = await postData('colaborador-boleta', 'create', payloadConcepto(sel, form, idColaborador, periodo, hoy()));
			if (!r.ok) throw new Error();
		} catch {
			errorConcepto = 'No se pudo agregar. Revisa tu conexión e inténtalo otra vez.';
			guardandoConcepto = false;
			return;
		}
		agregando = false;
		avisar(`${sel.descripcion ?? 'Concepto'} agregado`);
		try {
			await getDatosBoleta();
		} catch {
			avisar('Se agregó, pero no se pudo actualizar la boleta. Recarga la página.', 'error');
		}
		guardandoConcepto = false;
	}

	// ---------- quitar concepto ----------
	let quitando = $state(false);
	let aQuitar: Fila | null = $state(null);
	let guardandoQuitar = $state(false);
	let errorQuitar = $state('');

	function pedirQuitar(f: Fila) {
		if (planillaCerrada || cargando) return;
		aQuitar = f;
		errorQuitar = '';
		quitando = true;
	}

	async function confirmarQuitar() {
		if (!aQuitar || guardandoQuitar) return;
		guardandoQuitar = true;
		errorQuitar = '';
		try {
			const r = await putData('colaborador-boleta', 'remove', $state.snapshot(aQuitar));
			if (!r.ok) throw new Error();
			const id = aQuitar.idcolaborador_boleta;
			dataBoleta = dataBoleta.filter((x) => x.idcolaborador_boleta !== id);
			quitando = false;
			avisar(`${aQuitar.nom_variable} quitado de la boleta`);
		} catch {
			errorQuitar = 'No se pudo quitar. Revisa tu conexión e inténtalo otra vez.';
		}
		guardandoQuitar = false;
	}

	// ---------- cerrar / abrir el periodo ----------
	// Cerrar marca la boleta como pagada: el neto aparece en la planilla y se habilita imprimir.
	let confirmCierre = $state(false);
	let accion: '0' | '1' = $state('1');
	let guardandoCierre = $state(false);
	let errorCierre = $state('');

	function pedirCierre() {
		accion = '1';
		errorCierre = '';
		confirmCierre = true;
	}

	function pedirApertura() {
		accion = '0';
		errorCierre = '';
		confirmCierre = true;
	}

	async function guardarCierre() {
		if (guardandoCierre || cargando || errorCarga) return;
		guardandoCierre = true;
		errorCierre = '';
		const cerrar = accion === '1';
		const payload = payloadCierre({
			idcolaborador: idColaborador,
			periodo,
			observaciones: observacionesCierre ?? '',
			total: totalPagado(listas.descuentos, total.neto),
			cerrado: accion,
			idusuario: getValueToken('id')
		});
		const nuevo = idplanilla_perido === null;
		try {
			const r = nuevo
				? await postData('planilla', 'create-cierre-periodo', { ...payload })
				: await putData('planilla', `update-cierre-periodo/${idplanilla_perido}`, payload);
			if (!r.ok) throw new Error();
		} catch {
			errorCierre = 'No se pudo guardar. Revisa tu conexión e inténtalo otra vez.';
			guardandoCierre = false;
			return;
		}
		planillaCerrada = cerrar;
		confirmCierre = false;
		avisar(cerrar ? 'Planilla cerrada. Ya puedes imprimir la boleta.' : 'Planilla abierta. Ya puedes cambiarla.');
		// Recien creado: se trae su id para que el proximo cambio actualice y no cree otro
		if (nuevo) await refrescarIdCierre();
		guardandoCierre = false;
	}

	async function refrescarIdCierre() {
		try {
			const r = await getData('planilla', `byIdColaborador/${idColaborador}/${periodo}`);
			const d = Array.isArray(r) && r[0] ? r[0] : null;
			if (d) idplanilla_perido = d.idplanilla_periodo;
		} catch {
			avisar('Recarga la página antes de volver a abrir o cerrar esta planilla.', 'error');
		}
	}

	function imprimir() {
		window.print();
	}
</script>

<svelte:head><title>Boleta de pago</title></svelte:head>

<div class="boleta">
	<a class="volver no-imprimir" href="/panel/planilla/list"><ArrowLeft size={16} aria-hidden="true" /> Planilla</a>

	{#if faltanDatos}
		<div class="aviso ui-entra" role="alert">
			<b>Falta elegir la boleta.</b>
			<p>
				Una boleta se abre desde la planilla de un periodo, eligiendo a la persona.
				<a href="/panel/planilla/list">Ir a la planilla</a>
			</p>
		</div>
	{:else}
		<header class="cab no-imprimir">
			<div>
				<p class="miga">Pagos / Planilla</p>
				<h1>Boleta de pago</h1>
				<p class="sub">
					{#if nombre}{`${nombre} · `}{/if}{nomPeriodo}
					{#if !cargando && !errorCarga}
						{#if planillaCerrada}<Badge tono="exito">Cerrada</Badge>{:else}<Badge tono="aviso">Abierta</Badge>{/if}
					{/if}
				</p>
			</div>
		</header>

		{#if errorCarga}
			<div class="error-carga ui-entra no-imprimir" role="alert">
				<span>{errorCarga}</span>
				<Button onclick={cargar} icon={RotateCcw}>Reintentar</Button>
			</div>
		{/if}

		{#if planillaCerrada}
			<p class="nota no-imprimir">La planilla de este periodo está cerrada. Para cambiar algo, primero ábrela.</p>
		{/if}

		<article id="boleta-imprimir" class="hoja ui-entra" aria-busy={cargando}>
			<header class="hoja-cab">
				<div>
					<h2>Boleta de pago</h2>
					{#if cargando && !dataSedePrincipal}
						<span class="ui-esqueleto" style="display: block; width: 240px; margin-top: 8px"></span>
					{:else}
						<p><b>Empleador:</b> {dataSedePrincipal?.nombre ?? '-'}{#if dataSedePrincipal?.ruc}{` · RUC ${dataSedePrincipal.ruc}`}{/if}</p>
					{/if}
				</div>
				<div class="periodo">
					<span>Periodo</span>
					<b>{nomPeriodo}</b>
				</div>
			</header>

			{#if cargando && !dataColaborador}
				<div class="datos" aria-hidden="true">
					{#each [1, 2, 3] as _}
						<div class="grupo">
							{#each [70, 55, 80, 45] as w}<span class="ui-esqueleto" style="display: block; width: {w}%; margin: 10px 0"></span>{/each}
						</div>
					{/each}
				</div>
			{:else}
				<div class="datos">
					<dl class="grupo">
						<div><dt>Trabajador</dt><dd>{nombre || '-'}</dd></div>
						<div><dt>DNI</dt><dd>{dataColaborador?.dni ?? '-'}</dd></div>
						<div><dt>Cargo</dt><dd>{dataColaborador?.cargo ?? '-'}</dd></div>
						<div><dt>Área</dt><dd>{dataColaborador?.nom_area ?? '-'}</dd></div>
						<div><dt>Lugar de trabajo</dt><dd>{[dataColaborador?.nom_sede, dataColaborador?.ciudad_sede].filter(Boolean).join(' ') || '-'}</dd></div>
					</dl>
					<dl class="grupo">
						<div><dt>Tipo de contrato</dt><dd>{dataColaborador?.tipo_contrato ?? '-'}</dd></div>
						<div><dt>Inicio</dt><dd>{fechaCorta(dataColaborador?.fecha_empieza)}</dd></div>
						<div><dt>Periodo de remuneración</dt><dd>{nombreUnidad(dataColaborador?.unidad_remuneracion)}</dd></div>
						<div><dt>Horas de trabajo</dt><dd>{dataColaborador?.horas ? `${dataColaborador.horas} h` : '-'}</dd></div>
						<div>
							<dt>Sueldo base</dt>
							<dd>{soles(dataColaborador?.suedo_basico)} {porUnidad(dataColaborador?.unidad_remuneracion)}</dd>
						</div>
					</dl>
					<dl class="grupo">
						<div><dt>Entidad bancaria</dt><dd>{dataColaborador?.nom_banco || '-'}</dd></div>
						<div><dt>Cuenta bancaria</dt><dd>{dataColaborador?.cuenta || '-'}</dd></div>
					</dl>
				</div>
			{/if}

			<div class="conceptos">
				{@render bloque(1, listas.ingresos, total.ingresos)}
				<div class="col">
					{@render bloque(2, listas.descuentos, total.descuentos)}
					{@render bloque(3, listas.aportes, total.aportes)}
				</div>
			</div>

			<div class="totales">
				<div><span>Total ingresos</span><b>{soles(total.ingresos)}</b></div>
				<div><span>Total descuentos</span><b>{soles(total.descuentos)}</b></div>
			</div>
			<div class="neto"><span>Neto a pagar</span><b>{soles(total.neto)}</b></div>
		</article>

		<footer class="pie no-imprimir">
			<div class="obs">
				<Field label="Observaciones del periodo" ayuda="Se guardan al cerrar o abrir la planilla.">
					<textarea rows="2" bind:value={observacionesCierre} disabled={cargando} placeholder="Opcional"></textarea>
				</Field>
			</div>
			<div class="botones">
				{#if planillaCerrada}
					<Button icon={LockOpen} disabled={cargando || !!errorCarga} onclick={pedirApertura}>Abrir planilla</Button>
				{:else}
					<Button variante="primario" icon={Lock} disabled={cargando || !!errorCarga} onclick={pedirCierre}>Cerrar planilla</Button>
				{/if}
				<Button icon={Printer} disabled={!planillaCerrada || cargando} onclick={imprimir}
					title={planillaCerrada ? 'Imprimir boleta' : 'Para imprimir, primero cierra la planilla'}>Imprimir boleta</Button>
			</div>
		</footer>
	{/if}
</div>

{#snippet bloque(tipo: Tipo, items: Fila[], suma: number)}
	<section class="bloque">
		<header class="bloque-cab">
			<h3>{TIPOS[tipo].titulo}</h3>
			<span class="suma">{soles(suma)}</span>
			<span class="no-imprimir">
				<Button variante="fantasma" icon={Plus} disabled={planillaCerrada || cargando || !!errorCarga}
					onclick={() => abrirAgregar(tipo)}>Agregar</Button>
			</span>
		</header>
		{#if cargando && items.length === 0}
			<span class="ui-esqueleto" style="display: block; width: 60%; margin: 14px 0"></span>
		{:else if items.length === 0}
			<p class="vacio">{TIPOS[tipo].vacio}</p>
		{:else}
			<ul>
				{#each items as f (f.idcolaborador_boleta)}
					<li class="ui-aparece">
						<div class="concepto">
							<span class="nom">{nombreConcepto(f, dataColaborador?.unidad_remuneracion)}</span>
							{#if f.fecha_registro || f.observaciones}
								<span class="det">{f.fecha_registro ? fechaCorta(f.fecha_registro) : ''}{f.fecha_registro && f.observaciones ? ' · ' : ''}{f.observaciones ?? ''}</span>
							{/if}
						</div>
						<span class="imp">{soles(f.importe)}</span>
						{#if !planillaCerrada}
							<span class="no-imprimir">
								<IconButton label="Quitar {f.nom_variable}" icon={Trash2} tono="peligro" disabled={cargando}
									onclick={() => pedirQuitar(f)} />
							</span>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/snippet}

<Drawer bind:abierto={agregando} titulo="Agregar {TIPOS[tipoAgregar].uno}" subtitulo={nombre ? `${nombre} · ${nomPeriodo}` : nomPeriodo}
	bloqueado={guardandoConcepto}>
	{#if opciones.length === 0}
		<p class="nota">
			No hay conceptos de {TIPOS[tipoAgregar].titulo.toLowerCase()} creados.
			Créalos en <a href="/panel/variables/ingresos">Variables</a> y vuelve aquí.
		</p>
	{:else}
		<form id="form-concepto" class="form" onsubmit={guardarConcepto}>
			<Field label="Concepto">
				<select bind:value={form.idvariables} onchange={cambiarConcepto} required>
					{#each opciones as v (v.idvariables)}
						<option value={v.idvariables}>{v.descripcion}</option>
					{/each}
				</select>
			</Field>
			{#if sel?.fijo === '1'}
				<Field label="Importe (S/)" error={errorConcepto === 'Escribe el importe.' ? errorConcepto : ''}>
					<input type="number" step="0.01" min="0" inputmode="decimal" bind:value={form.valor} required />
				</Field>
			{:else if sel?.fijo}
				<p class="nota">{sel.valor} % de {sel.variables_globales?.descripcion ?? 'su base'}</p>
			{/if}
			{#if sel && !isNaN(vistaPrevia)}
				<p class="previa">Se agrega <b>{soles(vistaPrevia)}</b></p>
			{/if}
			<Field label="Fecha de registro">
				<input type="date" bind:value={form.fecha_registro} />
			</Field>
			<Field label="Observaciones">
				<input bind:value={form.observaciones} maxlength="150" placeholder="Motivo del registro" autocomplete="off" />
			</Field>
			<label class="check">
				<input type="checkbox" bind:checked={form.permanente} />
				<span>
					Repetir todos los periodos
					<small>Se mantiene en la boleta de cada periodo hasta que lo quites.</small>
				</span>
			</label>
			{#if errorConcepto && errorConcepto !== 'Escribe el importe.'}<p class="err" role="alert">{errorConcepto}</p>{/if}
		</form>
	{/if}
	{#snippet pie()}
		<Button onclick={() => (agregando = false)} disabled={guardandoConcepto}>Cancelar</Button>
		<Button variante="primario" type="submit" form="form-concepto" cargando={guardandoConcepto} disabled={!sel}>
			{guardandoConcepto ? 'Agregando' : 'Agregar'}
		</Button>
	{/snippet}
</Drawer>

<Drawer bind:abierto={quitando} titulo="Quitar de la boleta" subtitulo={aQuitar?.nom_variable ?? ''} bloqueado={guardandoQuitar}>
	<p class="nota">
		Se quita <b>{aQuitar?.nom_variable}</b> ({soles(aQuitar?.importe)}) de la boleta de este periodo.
	</p>
	{#if errorQuitar}<p class="err" role="alert">{errorQuitar}</p>{/if}
	{#snippet pie()}
		<Button onclick={() => (quitando = false)} disabled={guardandoQuitar}>Cancelar</Button>
		<Button variante="peligro" icon={Trash2} cargando={guardandoQuitar} onclick={confirmarQuitar}>
			{guardandoQuitar ? 'Quitando' : 'Quitar'}
		</Button>
	{/snippet}
</Drawer>

<Drawer bind:abierto={confirmCierre} titulo={accion === '1' ? 'Cerrar planilla' : 'Abrir planilla'}
	subtitulo={nombre ? `${nombre} · ${nomPeriodo}` : nomPeriodo} bloqueado={guardandoCierre}>
	{#if accion === '1'}
		<p class="nota">
			Al cerrar, este periodo queda como <b>pagado</b>: el neto aparece en la planilla y se puede imprimir la boleta.
			Mientras esté cerrada no se pueden agregar ni quitar conceptos.
		</p>
		<p class="previa">Neto a pagar <b>{soles(total.neto)}</b></p>
	{:else}
		<p class="nota">Al abrir, puedes volver a agregar o quitar conceptos de este periodo.</p>
	{/if}
	{#if errorCierre}<p class="err" role="alert">{errorCierre}</p>{/if}
	{#snippet pie()}
		<Button onclick={() => (confirmCierre = false)} disabled={guardandoCierre}>Cancelar</Button>
		<Button variante="primario" icon={accion === '1' ? Lock : LockOpen} cargando={guardandoCierre} disabled={cargando}
			onclick={guardarCierre}>
			{guardandoCierre ? 'Guardando' : accion === '1' ? 'Sí, cerrar' : 'Sí, abrir'}
		</Button>
	{/snippet}
</Drawer>

<style>
	.boleta { display: flex; flex-direction: column; gap: 16px; font-size: 14px; color: #111827; }
	.volver {
		display: inline-flex; align-items: center; gap: 6px; align-self: flex-start;
		padding: 6px 8px 6px 4px; border-radius: 8px;
		color: #4B5563; font-size: 14px; font-weight: 500; text-decoration: none;
		transition: color var(--t-medio) var(--ease), background-color var(--t-medio) var(--ease);
	}
	.volver:hover { color: #111827; background: #EEF0F3; }
	.cab { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.sub { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 4px 0 0; color: #4B5563; }

	.aviso { padding: 16px; border: 1px solid #FDE68A; border-radius: 12px; background: #FFFBEB; color: #78350F; }
	.aviso p { margin: 4px 0 0; font-size: 13px; }
	.aviso a { font-weight: 600; color: inherit; }
	.error-carga {
		display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
		padding: 16px; border: 1px solid #FECACA; border-radius: 12px; background: #FEF2F2; color: #991B1B;
	}
	.nota { margin: 0; padding: 12px 14px; border-radius: 10px; background: #F9FAFB; color: #374151; font-size: 13px; line-height: 1.5; }
	.nota a { color: var(--acento); font-weight: 600; }

	/* La hoja: lo unico que sale al imprimir */
	.hoja { padding: 24px 28px; border: 1px solid #E5E7EB; border-radius: 14px; background: #fff; }
	.hoja-cab { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; padding-bottom: 16px; border-bottom: 1px solid #EEF0F3; }
	h2 { margin: 0; font-size: 18px; font-weight: 700; text-transform: uppercase; letter-spacing: .02em; }
	.hoja-cab p { margin: 6px 0 0; color: #374151; }
	.periodo { display: flex; flex-direction: column; align-items: flex-end; }
	.periodo span { font-size: 12px; color: #4B5563; }
	.periodo b { font-size: 16px; }

	.datos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px 24px; padding: 16px 0; border-bottom: 1px solid #EEF0F3; }
	.grupo { margin: 0; }
	.grupo div { display: flex; gap: 6px; padding: 3px 0; }
	dt { flex: 0 0 auto; font-weight: 600; color: #374151; }
	dt::after { content: ':'; }
	dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }

	.conceptos { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 16px 0; }
	.col { display: flex; flex-direction: column; gap: 16px; }
	.bloque { border: 1px solid #E5E7EB; border-radius: 10px; overflow: hidden; }
	.bloque-cab { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 2px 6px 2px 14px; background: #F9FAFB; border-bottom: 1px solid #E5E7EB; }
	h3 { flex: 1; margin: 0; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: #374151; }
	.suma { font-weight: 700; font-variant-numeric: tabular-nums; }
	ul { margin: 0; padding: 0; list-style: none; }
	li { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 4px 6px 4px 14px; border-top: 1px solid #F3F4F6; }
	li:first-child { border-top: 0; }
	.concepto { flex: 1; min-width: 0; display: flex; flex-direction: column; }
	.concepto .nom { text-transform: uppercase; font-size: 13px; }
	.det { font-size: 12px; color: #4B5563; }
	.imp { font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.vacio { margin: 0; padding: 14px; color: #6B7280; font-size: 13px; }

	.totales { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
	.totales div, .neto { display: flex; justify-content: space-between; gap: 12px; padding: 10px 14px; border-radius: 10px; background: #F9FAFB; font-variant-numeric: tabular-nums; }
	.neto { margin-top: 12px; background: var(--acento-suave); font-size: 16px; }
	.neto b { font-size: 18px; }

	.pie {
		position: sticky; bottom: 0; z-index: 5;
		display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px;
		padding: 14px 16px; border: 1px solid #E5E7EB; border-radius: 14px; background: #fff;
		box-shadow: 0 -10px 18px -16px rgb(17 24 39 / .35);
	}
	.obs { flex: 1 1 280px; max-width: 480px; }
	.botones { display: flex; flex-wrap: wrap; gap: 8px; }

	.form { display: flex; flex-direction: column; gap: 16px; }
	.previa { margin: 0; color: #374151; }
	.check { display: flex; align-items: flex-start; gap: 10px; cursor: pointer; }
	.check input { width: 18px; height: 18px; margin: 2px 0 0; accent-color: var(--acento); }
	.check small { display: block; margin-top: 2px; font-size: 12px; color: #4B5563; }
	.err { margin: 0; color: #B91C1C; font-size: 13px; animation: ui-entra var(--t-medio) var(--ease) both; }

	@media (max-width: 767px) {
		.hoja { padding: 16px; }
		.datos, .conceptos, .totales { grid-template-columns: 1fr; }
		.periodo { align-items: flex-start; }
	}

	/* Impresion: solo la hoja, sin el menu del panel ni botones, en A4 */
	@media print {
		:global(body:has(#boleta-imprimir) .lateral),
		:global(body:has(#boleta-imprimir) .barra-movil),
		:global(body:has(#boleta-imprimir) .velo),
		:global(body:has(#boleta-imprimir) .zona) { display: none !important; }
		:global(body:has(#boleta-imprimir) .shell) { display: block; min-height: 0; background: #fff; }
		/* sin esto el fondo gris del panel salia como un bloque al pie de la hoja */
		:global(html:has(#boleta-imprimir)), :global(body:has(#boleta-imprimir)),
		:global(body:has(#boleta-imprimir) .principal), :global(body:has(#boleta-imprimir) .contenido) { background: #fff !important; min-height: 0; }
		:global(body:has(#boleta-imprimir) .contenido) { max-width: none; margin: 0; padding: 0; }
		.no-imprimir { display: none !important; }
		.boleta { gap: 0; font-size: 12px; color: #000; }
		.hoja { padding: 0; border: 0; border-radius: 0; animation: none; }
		.datos { grid-template-columns: repeat(3, 1fr); }
		.conceptos, .totales { grid-template-columns: 1fr 1fr; }
		.bloque, .totales, .neto { break-inside: avoid; }
		.bloque-cab, .totales div, .neto { background: #fff; }
		.neto { border: 1px solid #000; }
		li { min-height: 0; padding: 4px 14px; }
	}
</style>
