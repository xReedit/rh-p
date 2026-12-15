<script lang="ts">
	// Control de Asistencia, lado Recursos Humanos (diseño A).
	//
	// Las marcas las toma el POS (QR rotativo en el marcador, celular enrolado).
	// Aqui SOLO se leen: es el dato que despues alimenta el descuento por
	// tardanza en la boleta. Corregir una marca se hace en el marcador, con
	// usuario y clave; si tambien se pudiera desde aqui habria dos caminos y
	// uno de ellos sin esa compuerta.
	import { onMount } from 'svelte';
	import {
		Clock,
		CalendarDays,
		UserX,
		UserRound,
		Banknote,
		FileSpreadsheet,
		RotateCcw,
		Search,
		Eye
	} from '@lucide/svelte';
	import { getData } from '$root/services/httpClient.services';
	import AlertaAusencias from '$root/components/AlertaAusencias.svelte';
	import Button from '$root/lib/ui/Button.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Segmented from '$root/lib/ui/Segmented.svelte';
	import Badge from '$root/lib/ui/Badge.svelte';
	import Avatar from '$root/lib/ui/Avatar.svelte';
	import StatCard from '$root/lib/ui/StatCard.svelte';
	import Drawer from '$root/lib/ui/Drawer.svelte';
	import DataTable from '$root/lib/ui/DataTable.svelte';
	import { filtrar } from '$root/lib/ui/tabla';
	import {
		hoyLima,
		inicioMes,
		rangoInvalido,
		minutosATexto,
		estadoDe,
		notaDia,
		numerar,
		contenidoCsv,
		lineasReporte,
		lineasJornada
	} from './asistencia';

	type Fila = Record<string, any> & { _i: number };

	// Dos vistas para el trabajo diario y de cierre, y el registro legal.
	let vista = $state('dia');
	let version = $state(0);
	let q = $state('');

	const hoy = hoyLima();
	let fechaDia = $state(hoy);
	// Por defecto el mes en curso: es el periodo con el que se arma la planilla
	let desde = $state(inicioMes(hoy));
	let hasta = $state(hoy);
	const fechasMal = $derived(rangoInvalido(desde, hasta));

	const MENSAJE_RED = 'Revisa tu conexión e intenta otra vez.';
	// Sin red, fetch tira un error en ingles: ese no se muestra.
	const pedir = (ruta: string) => getData('asistencia-rrhh', ruta).catch(() => null);

	// ---------- un dia ----------
	let dia: any = $state(null);
	let cargandoDia = $state(true);
	let errorDia = $state('');
	let paginaDia = $state(1);
	let pDia = 0;

	async function cargarDia() {
		if (!fechaDia) return;
		const mio = ++pDia;
		cargandoDia = true;
		errorDia = '';
		const r = await getData('asistencia-rrhh', `dia/${fechaDia}`).catch(() => null);
		if (mio !== pDia) return;
		if (r?.success) {
			dia = r.datos;
		} else {
			dia = null;
			errorDia = `${r?.error || 'No se pudo cargar el día'}. ${MENSAJE_RED}`;
		}
		cargandoDia = false;
		paginaDia = 1;
		version++;
	}

	// ---------- rango ----------
	let reporte: any = $state(null);
	let cargandoRango = $state(false);
	let errorRango = $state('');
	let paginaRango = $state(1);
	let pRango = 0;

	async function cargarRango() {
		if (fechasMal) return;
		const mio = ++pRango;
		cargandoRango = true;
		errorRango = '';
		const r = await getData('asistencia-rrhh', `reporte/${desde}/${hasta}`).catch(() => null);
		if (mio !== pRango) return;
		if (r?.success) {
			reporte = r.datos;
		} else {
			reporte = null;
			errorRango = `${r?.error || 'No se pudo cargar el reporte'}. ${MENSAJE_RED}`;
		}
		cargandoRango = false;
		paginaRango = 1;
		version++;
	}

	// ---------- registro de jornada (D.S. 004-2006-TR) ----------
	let jornada: any = $state(null);
	let cargandoJornada = $state(false);
	let errorJornada = $state('');
	let paginaJornada = $state(1);
	let pJornada = 0;

	async function cargarJornada() {
		if (fechasMal) return;
		const mio = ++pJornada;
		cargandoJornada = true;
		errorJornada = '';
		const r = await getData('asistencia-rrhh', `registro-jornada/${desde}/${hasta}`).catch(() => null);
		if (mio !== pJornada) return;
		if (r?.success) {
			jornada = r.datos;
		} else {
			jornada = null;
			errorJornada = `${r?.error || 'No se pudo cargar el registro'}. ${MENSAJE_RED}`;
		}
		cargandoJornada = false;
		paginaJornada = 1;
		version++;
	}

	onMount(cargarDia);

	function cambiarVista(v: string) {
		version++;
		if (v === 'rango' && !reporte && !cargandoRango) cargarRango();
		if (v === 'jornada' && !jornada && !cargandoJornada) cargarJornada();
	}

	function buscar() {
		paginaDia = paginaRango = paginaJornada = 1;
	}

	// ---------- tablas ----------
	const porNombre = (f: Fila) => [f.nombres, f.dni, f.area];
	const filasDia = $derived(filtrar(numerar(dia?.filas ?? []), q, porNombre));
	const filasRango = $derived(filtrar(numerar(reporte?.filas ?? []), q, porNombre));
	const filasJornada = $derived(filtrar(numerar(jornada?.filas ?? []), q, porNombre));

	const COL_DIA = [
		{ titulo: 'Colaborador' },
		{ titulo: 'Área' },
		{ titulo: 'Horario' },
		{ titulo: 'Entrada' },
		{ titulo: 'Salida' },
		{ titulo: 'Horas', derecha: true },
		{ titulo: 'Estado' }
	];
	const COL_RANGO = [
		{ titulo: 'Colaborador' },
		{ titulo: 'Área' },
		{ titulo: 'Días', derecha: true },
		{ titulo: 'Asistió', derecha: true },
		{ titulo: 'Tardanzas', derecha: true },
		{ titulo: 'Min. tarde', derecha: true },
		{ titulo: 'Faltas', derecha: true },
		{ titulo: 'Sin salida', derecha: true },
		{ titulo: 'Descanso', derecha: true },
		{ titulo: 'Feriado', derecha: true },
		{ titulo: 'Pagados', derecha: true },
		{ titulo: 'Horas', derecha: true },
		{ titulo: 'Extra', derecha: true },
		{ titulo: 'Acciones', oculto: true, derecha: true }
	];
	const COL_JORNADA = [
		{ titulo: 'Fecha' },
		{ titulo: 'Trabajador' },
		{ titulo: 'DNI' },
		{ titulo: 'Área' },
		{ titulo: 'Entrada' },
		{ titulo: 'Salida' },
		{ titulo: 'Horas', derecha: true },
		{ titulo: 'Tarde', derecha: true },
		{ titulo: 'Registro' },
		{ titulo: 'Observación' }
	];

	// ---------- dias de una persona (antes se abria debajo de su fila) ----------
	let viendoDias = $state(false);
	let deQuien: Fila | null = $state(null);

	function verDias(f: Fila) {
		deQuien = f;
		viendoDias = true;
	}

	// ---------- Excel ----------
	/**
	 * Baja un CSV para Excel en espanol (BOM + punto y coma + CRLF, ver asistencia.ts).
	 */
	function bajarCsv(lineas: string[], nombre: string) {
		const blob = new Blob([contenidoCsv(lineas)], { type: 'text/csv;charset=utf-8;' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = nombre;
		a.click();
		URL.revokeObjectURL(a.href);
	}

	function descargarCsv() {
		if (!reporte) return;
		bajarCsv(lineasReporte(reporte), `asistencia_${reporte.desde}_a_${reporte.hasta}.csv`);
	}

	function descargarJornada() {
		if (!jornada) return;
		bajarCsv(lineasJornada(jornada), `registro_jornada_${jornada.desde}_a_${jornada.hasta}.csv`);
	}

	const num = (v: any) => (v ? v : '-');
</script>

<svelte:head><title>Control de asistencia</title></svelte:head>

{#snippet estado(codigo: string)}
	{@const e = estadoDe(codigo)}
	{#if e.tono === 'peligro'}
		<span class="chip-falta"><span class="pt" aria-hidden="true"></span>{e.txt}</span>
	{:else}
		<Badge tono={e.tono}>{e.txt}</Badge>
	{/if}
{/snippet}

{#snippet fechas(textoBoton: string, accion: () => void, cargando: boolean)}
	<div class="f-fecha">
		<Field label="Desde"><input type="date" bind:value={desde} /></Field>
	</div>
	<div class="f-fecha">
		<Field label="Hasta" error={fechasMal ? 'Tiene que ser igual o después de "Desde".' : ''}>
			<input type="date" bind:value={hasta} />
		</Field>
	</div>
	<div class="f-boton">
		<Button variante="primario" onclick={accion} cargando={cargando} disabled={fechasMal}>{textoBoton}</Button>
	</div>
{/snippet}

{#snippet buscador()}
	<label class="buscar">
		<Search size={16} aria-hidden="true" />
		<input type="search" bind:value={q} oninput={buscar} placeholder="Buscar por nombre o DNI"
			aria-label="Buscar trabajador" />
	</label>
{/snippet}

{#snippet errorConReintento(texto: string, reintentar: () => void)}
	<div class="error-carga ui-entra" role="alert">
		<span>{texto}</span>
		<Button onclick={reintentar} icon={RotateCcw}>Reintentar</Button>
	</div>
{/snippet}

<div class="pagina">
	<header class="cab">
		<div>
			<p class="miga">Personas / Asistencia</p>
			<h1>Control de asistencia</h1>
			<p class="bajada">Las marcas las registra el personal desde el POS. Aquí se consultan para la planilla.</p>
		</div>
		<nav class="accesos" aria-label="Más de asistencia">
			<Button icon={Clock} href="/panel/asistencia/horarios">Horarios</Button>
			<Button icon={CalendarDays} href="/panel/asistencia/calendario">Calendario</Button>
			<Button icon={UserX} href="/panel/asistencia/ausencias">Ausencias</Button>
			<Button icon={UserRound} href="/panel/asistencia/ficha">Por trabajador</Button>
			<Button variante="primario" icon={Banknote} href="/panel/asistencia/planilla">A la boleta</Button>
		</nav>
	</header>

	<AlertaAusencias />

	<!-- El dia para el seguimiento diario, el periodo para cerrar la planilla
	     y el registro de jornada para una fiscalizacion. -->
	<div class="vistas">
		<Segmented label="Qué ver" bind:valor={vista} onchange={cambiarVista}
			opciones={[
				{ valor: 'dia', texto: 'Por día' },
				{ valor: 'rango', texto: 'Reporte del periodo' },
				{ valor: 'jornada', texto: 'Registro de jornada' }
			]} />
	</div>

	{#if vista === 'dia'}
		<div class="barra">
			<div class="f-fecha">
				<Field label="Día"><input type="date" bind:value={fechaDia} onchange={cargarDia} /></Field>
			</div>
			{#if dia && !cargandoDia}
				<!-- Sin Badge: la frase es larga y el Badge no deja cortarla (en celular se salia). -->
				<div class="f-estado ui-aparece" class:curso={dia.en_curso}>
					<Clock size={16} aria-hidden="true" />
					{#if dia.en_curso}
						<span>Día en curso: las faltas se confirman al corte de las {dia.hora_corte?.slice(0, 5)}</span>
					{:else}
						<span>Día cerrado</span>
					{/if}
				</div>
			{/if}
			{@render buscador()}
		</div>

		{#if errorDia}
			{@render errorConReintento(errorDia, cargarDia)}
		{:else}
			{@const rd = cargandoDia || !dia ? null : dia.resumen}
			<section class="stats" aria-label="Resumen del día">
				<StatCard titulo="Personal" valor={rd ? rd.personal : null} />
				<StatCard titulo="Presentes" valor={rd ? rd.presentes : null} />
				<StatCard titulo="Tardanzas" valor={rd ? rd.tardanzas : null} tono={rd?.tardanzas ? 'aviso' : 'normal'} />
				{#if dia?.en_curso}
					<StatCard titulo="No llegaron aún" valor={rd ? rd.pendientes : null} />
				{:else}
					<StatCard titulo="Faltas" valor={rd ? rd.faltas : null} tono={rd?.faltas ? 'aviso' : 'normal'} />
				{/if}
			</section>

			<DataTable etiqueta="Asistencia del día" filas={filasDia} columnas={COL_DIA} clave={(f) => f._i}
				cargando={cargandoDia} {version} bind:pagina={paginaDia} por={25}>
				{#snippet fila(f)}
					<td>
						<div class="persona">
							<Avatar nombre={f.nombres || ''} />
							<span class="nom">{f.nombres}</span>
						</div>
					</td>
					<td class="tenue">{f.area || '-'}</td>
					<td class="tenue num">{f.hora_esperada ? f.hora_esperada.slice(0, 5) : '-'}</td>
					<td class="num">
						{#if f.entrada}
							{f.entrada.hora}
							{#if f.entrada.tardanza_min > 0}
								<span class="sub rojo">{f.entrada.tardanza_min} min tarde</span>
							{/if}
							{#if f.entrada.metodo === 'MANUAL'}
								<span class="sub">manual{f.entrada.motivo ? ': ' + f.entrada.motivo : ''}</span>
							{/if}
						{:else}-{/if}
					</td>
					<td class="num">{f.salida ? f.salida.hora : '-'}</td>
					<td class="der num">{f.horas !== null && f.horas !== undefined ? f.horas : '-'}</td>
					<td>{@render estado(f.estado)}</td>
				{/snippet}
				{#snippet vacio()}
					{#if q.trim()}
						Nadie coincide con "{q.trim()}". Prueba solo con el apellido.
					{:else}
						Esta sede todavía no tiene personal cargado en el módulo de asistencia.
					{/if}
				{/snippet}
			</DataTable>
		{/if}
	{:else if vista === 'rango'}
		<div class="barra">
			{@render fechas('Ver reporte', cargarRango, cargandoRango)}
			{#if reporte && !cargandoRango}
				<div class="f-boton ui-aparece">
					<Button icon={FileSpreadsheet} onclick={descargarCsv}>Descargar Excel</Button>
				</div>
				<p class="f-nota">{reporte.dias} día(s)</p>
			{/if}
		</div>

		{#if errorRango}
			{@render errorConReintento(errorRango, cargarRango)}
		{:else}
			{@const t = cargandoRango || !reporte ? null : reporte.totales}
			<section class="stats" aria-label="Totales del periodo">
				<StatCard titulo="Asistencias" valor={t ? t.asistencias : null} />
				<StatCard titulo="Tardanzas" valor={t ? t.tardanzas : null} tono={t?.tardanzas ? 'aviso' : 'normal'} />
				<StatCard titulo="Minutos tarde" valor={t ? t.tardanza_min_total : null} />
				<StatCard titulo="Faltas" valor={t ? t.faltas : null} tono={t?.faltas ? 'aviso' : 'normal'} />
				<StatCard titulo="Horas trabajadas" valor={t ? t.horas_trabajadas : null} />
				<!-- Solo si hay. Una tarjeta en cero todos los meses ocupa
				     lugar y no dice nada; cuando aparece, se mira. -->
				{#if t && t.sobretiempo_min > 0}
					<StatCard titulo="Horas extra" valor={minutosATexto(t.sobretiempo_min)} />
				{/if}
			</section>

			{@render buscador()}

			<DataTable etiqueta="Reporte del periodo" filas={filasRango} columnas={COL_RANGO} clave={(f) => f._i}
				cargando={cargandoRango} {version} bind:pagina={paginaRango} por={15}>
				{#snippet fila(f)}
					<td>
						<!-- El nombre lleva a su mes: es justo aqui donde uno
						     quiere mirar a una persona en particular. -->
						<a class="enlace" href="/panel/asistencia/ficha?id={f.idcolaborador}">{f.nombres}</a>
						{#if f.marcas_manuales > 0}
							<span class="sub">{f.marcas_manuales} marca(s) manual(es)</span>
						{/if}
					</td>
					<td class="tenue">{f.area || '-'}</td>
					<td class="der num">{f.dias_esperados}</td>
					<td class="der num">{f.asistencias}</td>
					<td class="der num" class:ambar={f.tardanzas}>{f.tardanzas}</td>
					<td class="der num">{minutosATexto(f.tardanza_min_total)}</td>
					<td class="der num" class:rojo={f.faltas}>{f.faltas}</td>
					<td class="der num">{f.dias_incompletos}</td>
					<td class="der num" class:celeste={f.descansos_trabajados} class:apagado={!f.descansos_trabajados}>
						{num(f.descansos_trabajados)}
					</td>
					<td class="der num" class:celeste={f.feriados_trabajados} class:apagado={!f.feriados_trabajados}>
						{num(f.feriados_trabajados)}
					</td>
					<td class="der num" class:verde={f.dias_pagados_sin_trabajar} class:apagado={!f.dias_pagados_sin_trabajar}>
						{num(f.dias_pagados_sin_trabajar)}
						{#if f.dias_sin_goce}
							<span class="sub rojo">+{f.dias_sin_goce} sin goce</span>
						{/if}
					</td>
					<td class="der num fuerte">{f.horas_trabajadas}</td>
					<td class="der num" class:violeta={f.sobretiempo_min} class:apagado={!f.sobretiempo_min}>
						{f.sobretiempo_min ? minutosATexto(f.sobretiempo_min) : '-'}
					</td>
					<td class="der">
						{#if f.detalle?.length}
							<Button variante="fantasma" icon={Eye} onclick={() => verDias(f)}>Ver días</Button>
						{/if}
					</td>
				{/snippet}
				{#snippet vacio()}
					{#if q.trim()}
						Nadie coincide con "{q.trim()}".
					{:else}
						Sin datos en ese rango.
					{/if}
				{/snippet}
			</DataTable>

			<dl class="glosario">
				<div><dt>Sin salida</dt><dd>Jornadas con entrada pero sin salida marcada. No suman horas: inventar una hora de salida sería pagar o descontar sobre un dato que nadie registró.</dd></div>
				<div><dt>Descanso / Feriado</dt><dd>Días de descanso o feriados que vino a trabajar.</dd></div>
				<div><dt>Pagados</dt><dd>Vacaciones, licencia o descanso médico: no vino y se le paga igual.</dd></div>
				<div><dt>Extra</dt><dd>Tiempo trabajado por encima de su jornada. Se registra siempre; se paga solo si está activado en la configuración de planilla.</dd></div>
			</dl>
		{/if}
	{:else}
		<!-- El documento que se muestra en una fiscalizacion. No resume nada a
		     proposito: una fila por persona y por dia. -->
		<div class="barra">
			{@render fechas('Ver registro', cargarJornada, cargandoJornada)}
			{#if jornada?.filas?.length && !cargandoJornada}
				<div class="f-boton ui-aparece">
					<Button icon={FileSpreadsheet} onclick={descargarJornada}>Descargar Excel</Button>
				</div>
			{/if}
		</div>

		{#if errorJornada}
			{@render errorConReintento(errorJornada, cargarJornada)}
		{:else}
			<section class="empleador" aria-busy={cargandoJornada}>
				<h2>Registro de control de asistencia</h2>
				<p class="sub">D.S. 004-2006-TR · se conserva 5 años</p>
				{#if jornada && !cargandoJornada}
					<dl class="datos ui-aparece">
						<div><dt>Empleador</dt><dd>{jornada.empleador.razon_social}</dd></div>
						<div><dt>RUC</dt><dd>{jornada.empleador.ruc || '-'}</dd></div>
						<div><dt>Establecimiento</dt><dd>{jornada.empleador.sede}</dd></div>
						<div><dt>Dirección</dt><dd>{jornada.empleador.direccion || '-'}</dd></div>
					</dl>
					<p class="sub">
						{jornada.totales.registros} registro(s) · {jornada.totales.personas} persona(s) · {jornada.totales.horas} horas
					</p>
				{:else}
					<div class="ui-esqueleto" style="width: 60%; margin-top: 12px"></div>
					<div class="ui-esqueleto" style="width: 40%; margin-top: 10px"></div>
				{/if}
			</section>

			{@render buscador()}

			<DataTable etiqueta="Registro de jornada" filas={filasJornada} columnas={COL_JORNADA} clave={(f) => f._i}
				cargando={cargandoJornada} {version} bind:pagina={paginaJornada} por={20}>
				{#snippet fila(j)}
					<td class="num">{j.fecha}</td>
					<td>{j.nombres}</td>
					<td class="tenue num">{j.dni || '-'}</td>
					<td class="tenue">{j.area || '-'}</td>
					<td class="num">{j.hora_entrada || '-'}</td>
					<td class="num">{j.hora_salida || '-'}</td>
					<td class="der num">{j.horas !== null && j.horas !== undefined ? j.horas : '-'}</td>
					<td class="der num" class:rojo={j.tardanza_min} class:apagado={!j.tardanza_min}>{num(j.tardanza_min)}</td>
					<td class="tenue chico">{j.metodo || '-'}</td>
					<td class="chico" class:rojo={j.observacion === 'Falta'}>{j.observacion || ''}</td>
				{/snippet}
				{#snippet vacio()}
					{#if q.trim()}
						Nadie coincide con "{q.trim()}".
					{:else}
						No hay registros en ese periodo.
					{/if}
				{/snippet}
			</DataTable>

			<p class="pie-nota">
				<strong>Registro</strong> dice cómo se tomó la marca. Una puesta a mano por un tercero
				no prueba lo mismo que una que hizo el propio trabajador, y la norma lo distingue.
			</p>
		{/if}
	{/if}
</div>

<Drawer bind:abierto={viendoDias} titulo={deQuien ? `Días de ${deQuien.nombres}` : 'Días'}
	subtitulo={reporte ? `Del ${reporte.desde} al ${reporte.hasta}` : ''}>
	{#snippet cabecera()}
		{#if deQuien}<Avatar nombre={deQuien.nombres || ''} size={44} />{/if}
	{/snippet}
	{#if deQuien}
		<ul class="dias">
			{#each deQuien.detalle as d}
				{@const nota = notaDia(d)}
				<li>
					<div class="d-cab">
						<span class="fuerte num">{d.fecha}</span>
						{#if d.tardanza_min > 0}<span class="rojo chico">{d.tardanza_min} min tarde</span>{/if}
					</div>
					<div class="d-horas num">
						<span>Entrada {d.entrada || '-'}</span>
						<span>Salida {d.salida || '-'}</span>
						<span>{d.horas !== null && d.horas !== undefined ? d.horas + ' h' : '- h'}</span>
					</div>
					{#if nota}<div class="sub">{nota}</div>{/if}
				</li>
			{/each}
		</ul>
	{/if}
	{#snippet pie()}
		{#if deQuien}
			<Button href="/panel/asistencia/ficha?id={deQuien.idcolaborador}" icon={CalendarDays}>Ver su mes</Button>
		{/if}
		<Button variante="primario" onclick={() => (viendoDias = false)}>Listo</Button>
	{/snippet}
</Drawer>

<style>
	.pagina { display: flex; flex-direction: column; gap: 20px; font-size: 14px; color: #111827; min-width: 0; }
	.cab { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.bajada { margin: 6px 0 0; color: #4B5563; }
	.accesos { display: flex; flex-wrap: wrap; gap: 8px; }

	.vistas { max-width: 100%; overflow-x: auto; }
	.barra { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 16px; }
	.f-fecha { width: 170px; }
	.f-boton { display: flex; align-items: flex-end; }
	.f-estado {
		display: flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 12px;
		border-radius: 10px; background: #F3F4F6; color: #4B5563; font-size: 13px; line-height: 1.4;
	}
	.f-estado.curso { background: #EFF6FF; color: #1D4ED8; }
	.f-nota { margin: 0; padding-bottom: 12px; color: #4B5563; font-size: 13px; }
	.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }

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

	.error-carga {
		display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
		padding: 16px; border: 1px solid #FECACA; border-radius: 12px; background: #FEF2F2; color: #991B1B;
	}

	.persona { display: flex; align-items: center; gap: 12px; }
	.nom { font-weight: 600; }
	.sub { display: block; font-size: 12px; color: #6B7280; }
	.tenue { color: #374151; }
	.num { font-variant-numeric: tabular-nums; white-space: nowrap; }
	.der { text-align: right; }
	.fuerte { font-weight: 600; }
	.chico { font-size: 12px; }
	.rojo { color: #B91C1C; font-weight: 600; }
	.ambar { color: #B45309; font-weight: 600; }
	.celeste { color: #0369A1; font-weight: 600; }
	.verde { color: #047857; }
	.violeta { color: #6D28D9; font-weight: 600; }
	.apagado { color: #D1D5DB; }
	.enlace { color: var(--acento); font-weight: 600; text-decoration: none; }
	.enlace:hover { text-decoration: underline; }

	.chip-falta {
		display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px;
		background: #FEF2F2; color: #B91C1C; font-size: 12px; font-weight: 600; white-space: nowrap;
	}
	.chip-falta .pt { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }

	.glosario, .datos { display: grid; gap: 8px 24px; margin: 0; }
	.glosario { grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); font-size: 13px; color: #4B5563; }
	.glosario dt, .datos dt { font-weight: 600; color: #111827; }
	.glosario dd, .datos dd { margin: 2px 0 0; line-height: 1.5; }

	.empleador { padding: 16px 20px; border: 1px solid #E5E7EB; border-radius: 12px; background: #fff; }
	.empleador h2 { margin: 0; font-size: 15px; font-weight: 600; }
	.empleador .sub { margin-top: 2px; }
	.datos { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin: 12px 0 8px; font-size: 14px; }
	.datos dt { font-size: 12px; font-weight: 500; color: #6B7280; }
	.pie-nota { margin: 0; font-size: 13px; color: #4B5563; line-height: 1.5; }

	.dias { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
	.dias li { display: flex; flex-direction: column; gap: 4px; padding: 10px 0; border-top: 1px solid #F3F4F6; }
	.dias li:first-child { border-top: 0; padding-top: 0; }
	.d-cab { display: flex; justify-content: space-between; gap: 8px; }
	.d-horas { display: flex; flex-wrap: wrap; gap: 4px 14px; color: #374151; font-size: 13px; }

	@media (max-width: 480px) {
		.f-fecha { width: calc(50% - 8px); }
	}
</style>
