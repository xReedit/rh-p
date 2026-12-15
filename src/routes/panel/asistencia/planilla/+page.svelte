<script lang="ts">
	// De las marcas a la boleta (diseño A).
	//
	// Dos pasos a proposito: primero se ve el calculo con el detalle de como
	// salio cada importe, y recien despues se manda a las boletas. Un numero
	// que aparece solo en la boleta y nadie puede explicar es un reclamo
	// asegurado, y quien lo tiene que explicar es el que atiende al trabajador.
	//
	// Aplicar es re-ejecutable: reemplaza lo que este mismo calculo puso antes
	// para el periodo, y no toca los adelantos ni bonos cargados a mano.
	import { onMount } from 'svelte';
	import { ArrowLeft, Calculator, RotateCcw, Search, Eye, Send, TriangleAlert, Info } from '@lucide/svelte';
	import { getData, postDataJSON } from '$root/services/httpClient.services';
	import AlertaAusencias from '$root/components/AlertaAusencias.svelte';
	import Button from '$root/lib/ui/Button.svelte';
	import IconButton from '$root/lib/ui/IconButton.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Badge from '$root/lib/ui/Badge.svelte';
	import Avatar from '$root/lib/ui/Avatar.svelte';
	import StatCard from '$root/lib/ui/StatCard.svelte';
	import Segmented from '$root/lib/ui/Segmented.svelte';
	import Drawer from '$root/lib/ui/Drawer.svelte';
	import DataTable from '$root/lib/ui/DataTable.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { filtrar } from '$root/lib/ui/tabla';
	import { soles, cuerpoCalculo, conMovimiento, sinContrato, textoAplicado, sueldoTexto, rangoDelMes } from './planilla';

	const ERROR_RED = 'Revisa tu conexión e intenta otra vez.';
	const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });

	let modo = $state('periodo');
	let periodo = $state(''); // la clave: el primer dia del periodo
	let desde = $state(rangoDelMes(hoy).desde);
	let hasta = $state(rangoDelMes(hoy).hasta);
	// Los periodos los arma la API a partir de la frecuencia de la empresa: si
	// los calculara la pantalla, dos lugares tendrian que ponerse de acuerdo
	// sobre cuando empieza una semana.
	let periodos: any[] = $state([]);
	let frecuencia = $state('MENSUAL');
	let cargandoCfg = $state(true);
	let errorCfg = $state('');

	let calculo: any = $state(null);
	/** Lo que se calculo. Se lleva a las boletas ESTO, no lo que diga el selector ahora. */
	let consulta: Record<string, string> | null = $state(null);
	let calculando = $state(false);
	let errorCalc = $state('');
	let aviso = $state('');
	let nAusencias = $state(0);
	let q = $state('');
	let pagina = $state(1);
	let version = $state(0);

	let detalle: any = $state(null);
	let detalleAbierto = $state(false);
	let confirmando = $state(false);
	let aplicando = $state(false);
	let errorAplicar = $state('');

	const movimiento = $derived(conMovimiento(calculo));
	const faltaContrato = $derived(sinContrato(calculo));
	const filas = $derived(calculo ? filtrar(calculo.filas as any[], q, (f) => [f.nombres]) : []);
	const otraSeleccion = $derived(
		!!consulta && JSON.stringify(cuerpoCalculo(modo, periodo, desde, hasta)) !== JSON.stringify(consulta)
	);
	const columnas = [
		{ titulo: 'Colaborador' },
		{ titulo: 'Días', derecha: true },
		{ titulo: 'Faltas', derecha: true },
		{ titulo: 'Tardanza', derecha: true },
		{ titulo: 'Descanso', derecha: true },
		{ titulo: 'Feriado', derecha: true },
		{ titulo: 'Suma', derecha: true },
		{ titulo: 'Descuenta', derecha: true },
		{ titulo: 'Detalle', oculto: true, derecha: true, ancho: '64px' }
	];

	onMount(() => {
		cargarConfig();
	});

	async function cargarConfig() {
		cargandoCfg = true;
		errorCfg = '';
		try {
			const r = await getData('asistencia-rrhh', 'planilla/configuracion');
			if (!r?.success) throw new Error(r?.error || '');
			periodos = r.datos.periodos;
			frecuencia = r.datos.frecuencia_pago;
			// El que corresponde cerrar ahora es el primero de la lista
			periodo = periodos.length ? periodos[0].clave : '';
		} catch {
			errorCfg = `No se pudo leer la configuración de planilla. ${ERROR_RED}`;
		}
		cargandoCfg = false;
	}

	async function calcular() {
		if (calculando) return;
		const pedido = cuerpoCalculo(modo, periodo, desde, hasta);
		errorCalc = '';
		aviso = '';
		calculo = null;
		consulta = null;
		calculando = true;
		try {
			const r = await postDataJSON('asistencia-rrhh', 'planilla/calcular', pedido);
			if (!r?.success) throw new Error(r?.error || `No se pudo calcular. ${ERROR_RED}`);
			calculo = r.datos;
			consulta = pedido;
			pagina = 1;
			version++;
		} catch (e: any) {
			errorCalc = e?.message || `No se pudo calcular. ${ERROR_RED}`;
		}
		calculando = false;
	}

	function abrirConfirmar() {
		errorAplicar = '';
		confirmando = true;
	}

	async function aplicar() {
		if (!consulta || aplicando) return;
		aplicando = true;
		errorAplicar = '';
		try {
			const r = await postDataJSON('asistencia-rrhh', 'planilla/aplicar', consulta);
			if (!r?.success) throw new Error(r?.error || `No se pudo llevar a las boletas. ${ERROR_RED}`);
			calculo = r.datos;
			confirmando = false;
			aviso = textoAplicado(r.datos);
			avisar(r.datos.aplicados ? 'Listo, ya está en las boletas' : 'No había nada que llevar');
		} catch (e: any) {
			errorAplicar = e?.message || `No se pudo llevar a las boletas. ${ERROR_RED}`;
		}
		aplicando = false;
	}

	function verDetalle(f: any) {
		detalle = f;
		detalleAbierto = true;
	}
</script>

<div class="pagina">
	<a class="volver" href="/panel/asistencia"><ArrowLeft size={16} aria-hidden="true" /> Asistencia</a>

	<header class="cab">
		<div>
			<p class="miga">Personas / Asistencia</p>
			<h1>Asistencia en la boleta</h1>
			<p class="bajada">
				Recargos por descanso y feriado trabajados, descuentos por tardanza y por días no trabajados.
				Primero se calcula y revisas; después se lleva a las boletas.
			</p>
		</div>
	</header>

	<AlertaAusencias bind:cantidad={nAusencias}
		contexto="Resuélvelo ANTES de llevar esto a las boletas: si están de vacaciones y no lo registraste, se les va a descontar el periodo completo." />

	{#if errorCfg}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorCfg}</span>
			<Button onclick={cargarConfig} icon={RotateCcw}>Reintentar</Button>
		</div>
	{/if}

	<section class="filtros" aria-label="Qué calcular">
		<Segmented label="Qué calcular" bind:valor={modo}
			opciones={[{ valor: 'periodo', texto: 'Periodo de pago' }, { valor: 'rango', texto: 'Otras fechas' }]} />
		<div class="campos">
			{#if modo === 'periodo'}
				<div class="campo-ancho">
					<Field label="Periodo ({frecuencia.toLowerCase()})">
						<select bind:value={periodo} disabled={cargandoCfg} aria-busy={cargandoCfg}>
							{#if cargandoCfg}<option value="">Cargando periodos</option>{/if}
							{#each periodos as p, i (p.clave)}
								<option value={p.clave}>{p.etiqueta}{i === 0 ? ' (en curso)' : ''}</option>
							{/each}
						</select>
					</Field>
				</div>
				<a class="enlace" href="/panel/planilla/configuracion">Cambiar frecuencia</a>
			{:else}
				<Field label="Desde"><input type="date" bind:value={desde} /></Field>
				<Field label="Hasta"><input type="date" bind:value={hasta} /></Field>
			{/if}
			<Button variante="primario" icon={Calculator} cargando={calculando} disabled={cargandoCfg} onclick={calcular}>Calcular</Button>
		</div>
	</section>

	{#if errorCalc}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorCalc}</span>
			<Button onclick={calcular} icon={RotateCcw}>Reintentar</Button>
		</div>
	{/if}

	{#if aviso}
		<p class="ok ui-entra" role="status">{aviso}</p>
	{/if}

	{#if calculo || calculando}
		{#if calculo?.en_curso}
			<p class="nota-aviso ui-entra">
				<TriangleAlert size={16} aria-hidden="true" />
				<span>El periodo todavía no termina. Los números pueden cambiar: las faltas de los días que aún no cierran no se cuentan.</span>
			</p>
		{/if}
		{#if faltaContrato.length}
			<p class="nota-aviso ui-entra">
				<TriangleAlert size={16} aria-hidden="true" />
				<span>
					{faltaContrato.length} persona(s) sin contrato activo: no se les puede calcular nada hasta que tengan
					sueldo cargado ({faltaContrato.map((f) => f.nombres).join(', ')}).
				</span>
			</p>
		{/if}
		{#if otraSeleccion}
			<p class="nota-info ui-entra">
				<Info size={16} aria-hidden="true" />
				<span>Cambiaste las fechas. Abajo sigue el cálculo anterior; toca Calcular para ver el nuevo.</span>
			</p>
		{/if}

		<section class="stats" aria-label="Resumen del cálculo">
			<StatCard titulo="Personal" valor={calculo ? calculo.totales.personal : null} />
			<StatCard titulo="A sumar" valor={calculo ? soles(calculo.totales.ingresos) : null} />
			<StatCard titulo="A descontar" valor={calculo ? soles(calculo.totales.descuentos) : null} />
			<StatCard titulo="Boletas afectadas" valor={calculo ? movimiento.length : null} />
		</section>

		<div class="herramientas">
			<label class="buscar">
				<Search size={16} aria-hidden="true" />
				<input type="search" bind:value={q} oninput={() => (pagina = 1)} placeholder="Buscar por nombre"
					aria-label="Buscar en el cálculo" />
			</label>
			<Button variante="primario" icon={Send} disabled={!movimiento.length || calculando} onclick={abrirConfirmar}>
				Llevar a las boletas
			</Button>
		</div>

		<DataTable etiqueta="Cálculo por persona" {filas} {columnas} clave={(f) => f.idcolaborador} cargando={calculando}
			{version} bind:pagina por={15}>
			{#snippet fila(f)}
				<td>
					<div class="persona">
						<Avatar nombre={f.nombres || ''} />
						<div>
							<button type="button" class="nom" onclick={() => verDetalle(f)}>{f.nombres}</button>
							{#if f.sin_contrato}
								<div><Badge tono="aviso">Sin contrato activo</Badge></div>
							{:else}
								<div class="sub">{sueldoTexto(f.sueldo, f.unidad, f.valor_dia)}</div>
							{/if}
						</div>
					</div>
				</td>
				<td class="num">{f.dias_trabajados}</td>
				<td class="num" class:malo={f.faltas} class:cero={!f.faltas}>{f.faltas}</td>
				<td class="num" class:malo={f.tardanza_min} class:cero={!f.tardanza_min}>
					{f.tardanza_min ? `${f.tardanza_min} min` : '-'}
				</td>
				<td class="num tenue">{f.descansos_trabajados || '-'}</td>
				<td class="num tenue">{f.feriados_trabajados || '-'}</td>
				<td class="num" class:suma={f.total_ingresos} class:cero={!f.total_ingresos}>
					{f.total_ingresos ? soles(f.total_ingresos) : '-'}
				</td>
				<td class="num" class:resta={f.total_descuentos} class:cero={!f.total_descuentos}>
					{f.total_descuentos ? soles(f.total_descuentos) : '-'}
				</td>
				<td>
					<div class="acciones">
						<IconButton label="Ver de dónde sale lo de {f.nombres}" icon={Eye} onclick={() => verDetalle(f)} />
					</div>
				</td>
			{/snippet}
			{#snippet vacio()}
				{#if q.trim()}
					Nadie coincide con "{q.trim()}".
				{:else}
					Este local no tiene personal cargado en asistencia.
				{/if}
			{/snippet}
		</DataTable>
		<p class="pie-nota">
			Toca un nombre para ver de dónde sale cada importe. Los descuentos son proporcionales al tiempo no trabajado:
			la ley no permite multar por tardanza.
		</p>
	{/if}
</div>

<!-- De donde sale cada importe -->
<Drawer bind:abierto={detalleAbierto} titulo={detalle?.nombres ?? ''}
	subtitulo={detalle && !detalle.sin_contrato ? sueldoTexto(detalle.sueldo, detalle.unidad, detalle.valor_dia) : 'Sin contrato activo'}>
	{#snippet cabecera()}
		{#if detalle}<Avatar nombre={detalle.nombres || ''} size={44} />{/if}
	{/snippet}
	{#if detalle}
		<ul class="conceptos">
			{#each detalle.conceptos as c, i (i)}
				<li>
					<span class="tipo" class:ingreso={c.tipo === 'INGRESO'}>{c.tipo === 'INGRESO' ? 'Suma' : 'Descuenta'}</span>
					<div class="cdesc">
						<div>{c.descripcion}</div>
						{#if c.detalle}<div class="sub">{c.detalle}</div>{/if}
					</div>
					<span class="cimp">{soles(c.importe)}</span>
				</li>
			{:else}
				<li class="vacio">Nada que sumar ni descontar en este periodo.</li>
			{/each}
		</ul>
	{/if}
	{#snippet pie()}
		<Button onclick={() => (detalleAbierto = false)}>Cerrar</Button>
	{/snippet}
</Drawer>

<!-- Confirmar: escribe en las boletas -->
<Drawer bind:abierto={confirmando} bloqueado={aplicando} titulo="Llevar a las boletas"
	subtitulo={calculo ? `Periodo ${calculo.periodo}` : ''}>
	{#if calculo}
		<p class="texto">Se van a escribir los conceptos en <b>{movimiento.length}</b> boleta(s).</p>
		<div class="totales">
			<div>
				<p class="sub">A sumar</p>
				<p class="tot suma">{soles(calculo.totales.ingresos)}</p>
			</div>
			<div>
				<p class="sub">A descontar</p>
				<p class="tot resta">{soles(calculo.totales.descuentos)}</p>
			</div>
		</div>
		{#if nAusencias}
			<p class="nota-aviso">
				<TriangleAlert size={16} aria-hidden="true" />
				<span>
					Hay {nAusencias} persona(s) sin marcar que todavía no resolviste. Si alguna estaba de vacaciones,
					se le va a descontar igual.
				</span>
			</p>
		{/if}
		<p class="nota">
			Si ya habías calculado este periodo, las líneas anteriores se reemplazan. Los adelantos y bonos que cargaste
			a mano no se tocan.
		</p>
		{#if errorAplicar}<p class="err" role="alert">{errorAplicar}</p>{/if}
	{/if}
	{#snippet pie()}
		<Button onclick={() => (confirmando = false)} disabled={aplicando}>Cancelar</Button>
		<Button variante="primario" icon={Send} cargando={aplicando} onclick={aplicar}>
			{aplicando ? 'Llevando' : 'Sí, llevar a las boletas'}
		</Button>
	{/snippet}
</Drawer>

<style>
	.pagina { display: flex; flex-direction: column; gap: 20px; font-size: 14px; color: #111827; }
	.volver {
		display: inline-flex; align-items: center; gap: 6px; align-self: flex-start;
		margin: 0 0 -6px; padding: 6px 8px 6px 4px; border-radius: 8px;
		color: #4B5563; font-size: 14px; font-weight: 500; text-decoration: none;
		transition: color var(--t-medio) var(--ease), background-color var(--t-medio) var(--ease);
	}
	.volver:hover { color: #111827; background: #EEF0F3; }
	.cab { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.bajada { margin: 6px 0 0; font-size: 14px; color: #4B5563; max-width: 64ch; }

	.filtros {
		display: flex; flex-direction: column; gap: 16px; padding: 16px;
		border: 1px solid #E5E7EB; border-radius: 12px; background: #fff;
	}
	.filtros :global(.seg) { align-self: flex-start; }
	.campos { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 16px; }
	.campos > :global(.campo) { flex: 0 1 200px; }
	.campo-ancho { flex: 0 1 300px; min-width: 0; }
	.enlace { padding-bottom: 11px; color: var(--acento); font-size: 13px; font-weight: 600; text-decoration: none; }
	.enlace:hover { text-decoration: underline; }

	.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
	.herramientas { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
	.buscar {
		flex: 1 1 260px; display: flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 12px;
		border: 1px solid #D1D5DB; border-radius: 10px; background: #fff; color: #6B7280;
		transition: border-color var(--t-medio) var(--ease), box-shadow var(--t-medio) var(--ease);
	}
	.buscar:focus-within { border-color: var(--acento); box-shadow: 0 0 0 3px rgb(37 99 235 / .15); }
	.buscar input {
		flex: 1; min-width: 0; margin: 0; padding: 0; border: 0; outline: 0; box-shadow: none;
		background: transparent; color: #111827; font: inherit;
	}

	.persona { display: flex; align-items: center; gap: 12px; }
	.nom {
		margin: 0; padding: 0; border: 0; border-radius: 4px; background: none; box-shadow: none;
		color: #111827; font: inherit; font-weight: 600; text-align: left; cursor: pointer;
	}
	.nom:hover { color: var(--acento); text-decoration: underline; }
	.nom:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
	.sub { font-size: 12px; color: #4B5563; }
	.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.tenue { color: #374151; }
	.cero { color: #6B7280; }
	.malo { color: #B91C1C; }
	.suma { color: #047857; font-weight: 600; }
	.resta { color: #B91C1C; font-weight: 600; }
	.acciones { display: flex; justify-content: flex-end; }
	.pie-nota { margin: -8px 0 0; font-size: 12px; color: #4B5563; }

	.error-carga {
		display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
		padding: 16px; border: 1px solid #FECACA; border-radius: 12px; background: #FEF2F2; color: #991B1B;
	}
	.ok { margin: 0; padding: 12px 14px; border: 1px solid #A7F3D0; border-radius: 12px; background: #ECFDF5; color: #065F46; }
	.nota-aviso, .nota-info {
		display: flex; align-items: flex-start; gap: 8px; margin: 0; padding: 12px 14px; border-radius: 12px;
		font-size: 13px; line-height: 1.5;
	}
	.nota-aviso { border: 1px solid #FDE68A; background: #FFFBEB; color: #92400E; }
	.nota-info { border: 1px solid #BFDBFE; background: var(--acento-suave); color: #1E40AF; }
	.nota-aviso :global(svg), .nota-info :global(svg) { flex: 0 0 auto; margin-top: 2px; }

	/* Paneles */
	.conceptos { margin: 0; padding: 0; list-style: none; }
	.conceptos li { display: flex; align-items: flex-start; gap: 12px; padding: 12px 0; border-bottom: 1px solid #F3F4F6; }
	.conceptos li:last-child { border-bottom: 0; }
	.tipo { flex: 0 0 76px; font-size: 12px; font-weight: 700; text-transform: uppercase; color: #B91C1C; }
	.tipo.ingreso { color: #047857; }
	.cdesc { flex: 1; min-width: 0; }
	.cimp { font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.vacio { justify-content: center; color: #4B5563; }
	.texto { margin: 0; }
	.totales { display: flex; flex-wrap: wrap; gap: 28px; }
	.totales p { margin: 0; }
	.tot { font-size: 22px; font-variant-numeric: tabular-nums; }
	.nota { margin: 0; padding: 12px 14px; border-radius: 10px; background: #F9FAFB; color: #374151; font-size: 13px; line-height: 1.5; }
	.err { margin: 0; color: #B91C1C; font-size: 13px; }
</style>
