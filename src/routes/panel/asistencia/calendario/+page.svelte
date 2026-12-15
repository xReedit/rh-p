<script lang="ts">
	// Calendario (diseño A): dias de cierre, feriados y quien trabaja en su dia libre.
	//
	// Es la misma pantalla que tiene el POS, contra los mismos endpoints. Se
	// duplica la interfaz y no la logica: las reglas viven en la API
	// (services/asistencia.config), asi que no pueden desfasarse entre las dos.
	//
	// Lo que se decide aqui termina en la boleta: un dia trabajado en descanso
	// se paga doble si no corre a otra fecha. Por eso al convocar a alguien en
	// su dia libre hay que elegir como se le compensa, y por eso todo queda en
	// la bitacora.
	import { onMount } from 'svelte';
	import {
		ArrowLeft, ChevronLeft, ChevronRight, Settings, Flag, History, RotateCcw, Plus, Trash2, Check
	} from '@lucide/svelte';
	import { getData, postDataJSON, deleteData } from '$root/services/httpClient.services';
	import Button from '$root/lib/ui/Button.svelte';
	import IconButton from '$root/lib/ui/IconButton.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Badge from '$root/lib/ui/Badge.svelte';
	import Drawer from '$root/lib/ui/Drawer.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import {
		DIAS, DIAS_TXT, moverMes, tituloMes, tituloDia, huecoInicial, etiquetaNormal, estadoPersona, decidirToque,
		validarCompensacion, cambioCompensado, planDia, cfgDesdeApi, payloadConfig, marcarFeriados,
		fechaCorta, fechaHora, mesDeHoy, type Cambio
	} from './calendario';

	const ERROR_RED = 'Revisa tu conexión e intenta otra vez.';
	const ESQUELETO = Array.from({ length: 35 }, (_, i) => i);

	// --- el mes ---
	let mes = $state(mesDeHoy());
	let cal: any = $state(null);
	let cargando = $state(true);
	let errorCarga = $state('');
	const hueco = $derived(huecoInicial(cal));
	const delMes = (fecha: string) => cal?.dias.find((d: any) => d.fecha === fecha);

	onMount(() => {
		cargar();
	});

	/** silencioso: recarga despues de guardar sin tapar el mes con el esqueleto. */
	async function cargar(silencioso = false) {
		const pedido = mes;
		if (!silencioso) {
			cargando = true;
			errorCarga = '';
		}
		try {
			const r = await getData('asistencia-rrhh', `calendario/${mes}`);
			if (!r?.success) throw new Error(r?.error || 'No se pudo cargar el mes.');
			if (pedido === mes) cal = r.datos;
		} catch (e: any) {
			if (pedido !== mes) return;
			if (silencioso) {
				avisar('Se guardó, pero no se pudo actualizar el calendario. Recarga la página.', 'error');
			} else {
				cal = null;
				errorCarga = `${e?.message || 'No se pudo cargar el mes.'} ${ERROR_RED}`;
			}
		}
		if (pedido === mes) cargando = false;
	}

	function mover(n: number) {
		mes = moverMes(mes, n);
		cargar();
	}

	// --- el dia ---
	let diaAbierto = $state(false);
	let diaFecha = $state('');
	let dia: any = $state(null);
	let cargandoDia = $state(false);
	let errorDia = $state('');
	let local: 'normal' | 'abre' | 'cierra' = $state('normal');
	let motivo = $state('');
	let cambios: Record<number, Cambio> = $state({});
	let guardandoDia = $state(false);

	// Quien viene en su dia libre y todavia no se eligio como se le compensa.
	let compPend: any = $state(null);
	let compTipo = $state('');
	let compFecha = $state('');
	let errorComp = $state('');

	function abrirDia(fecha: string) {
		diaFecha = fecha;
		diaAbierto = true;
		cargarDia();
	}

	async function cargarDia() {
		const pedido = diaFecha;
		dia = null;
		errorDia = '';
		compPend = null;
		cargandoDia = true;
		try {
			const r = await getData('asistencia-rrhh', `calendario/dia/${pedido}`);
			if (!r?.success) throw new Error(r?.error || 'No se pudo cargar el día.');
			if (pedido !== diaFecha) return;
			dia = r.datos;
			cambios = {};
			const exc = dia.excepcion_sede;
			local = exc ? (exc.tipo === 'LABORABLE' ? 'abre' : 'cierra') : 'normal';
			motivo = exc?.motivo || '';
		} catch (e: any) {
			if (pedido === diaFecha) errorDia = `${e?.message || 'No se pudo cargar el día.'} ${ERROR_RED}`;
		}
		if (pedido === diaFecha) cargandoDia = false;
	}

	const subtituloDia = $derived.by(() => {
		const d = delMes(diaFecha);
		if (dia?.feriado || d?.feriado) return `Feriado: ${dia?.feriado || d?.feriado}`;
		if (!d) return '';
		return d.abre ? 'El local abre este día' : 'El local no abre este día';
	});

	function tocar(p: any, marcado: boolean) {
		const id = p.idcolaborador;
		const que = decidirToque(p, marcado);
		if (compPend?.idcolaborador === id) compPend = null;
		if (que === 'no-viene') {
			cambios = { ...cambios, [id]: { tipo: 'NO_LABORABLE', compensacion: null, fecha_sustituto: null } };
		} else if (que === 'quitar-cambio') {
			const { [id]: _, ...resto } = cambios;
			cambios = resto;
		} else {
			compPend = p;
			compTipo = '';
			compFecha = '';
			errorComp = '';
		}
	}

	function compOk() {
		errorComp = validarCompensacion(compTipo, compFecha, dia.fecha);
		if (errorComp) return;
		cambios = { ...cambios, [compPend.idcolaborador]: cambioCompensado(compTipo, compFecha) };
		compPend = null;
	}

	async function guardarDia() {
		if (!dia || guardandoDia) return;
		if (compPend) {
			errorDia = `Primero elige cómo se le compensa a ${compPend.nombres}, o toca Cancelar.`;
			return;
		}
		const plan = planDia(dia, local, motivo, cambios);
		if (plan.error) { errorDia = plan.error; return; }
		if (!plan.ops.length) { diaAbierto = false; return; }

		guardandoDia = true;
		errorDia = '';
		try {
			// En cadena y no en paralelo: el upsert es por (sede, persona, fecha)
			for (const op of plan.ops) {
				const resp: any = 'borrar' in op
					? await deleteData('asistencia-rrhh', `calendario/excepcion/${op.borrar}`)
					: await postDataJSON('asistencia-rrhh', 'calendario/excepcion', op.guardar);
				const r = typeof resp?.json === 'function' ? await resp.json() : resp;
				if (!r?.success) throw new Error(r?.error || `No se pudo guardar. ${ERROR_RED}`);
			}
			diaAbierto = false;
			avisar('Calendario actualizado');
			await cargar(true);
		} catch (e: any) {
			errorDia = e?.message || `No se pudo guardar. ${ERROR_RED}`;
		}
		guardandoDia = false;
	}

	// --- como trabaja el local ---
	let cfgAbierto = $state(false);
	let cfg: any = $state(null);
	let cierreSel: Record<string, boolean> = $state({});
	let cargandoCfg = $state(false);
	let errorCfg = $state('');
	let guardandoCfg = $state(false);

	function abrirConfig() {
		cfgAbierto = true;
		cargarConfig();
	}

	async function cargarConfig() {
		cfg = null;
		errorCfg = '';
		cargandoCfg = true;
		try {
			const r = await getData('asistencia-rrhh', 'configuracion');
			if (!r?.success) throw new Error(r?.error || 'No se pudo cargar la configuración.');
			const leido = cfgDesdeApi(r.datos);
			cfg = leido.cfg;
			cierreSel = leido.cierre;
		} catch (e: any) {
			errorCfg = `${e?.message || 'No se pudo cargar la configuración.'} ${ERROR_RED}`;
		}
		cargandoCfg = false;
	}

	async function guardarConfig() {
		if (!cfg || guardandoCfg) return;
		const cuerpo = payloadConfig(cfg, cierreSel);
		if (cuerpo.error) { errorCfg = cuerpo.error; return; }
		guardandoCfg = true;
		errorCfg = '';
		try {
			const r = await postDataJSON('asistencia-rrhh', 'configuracion', cuerpo);
			if (!r?.success) throw new Error(r?.error || `No se pudo guardar. ${ERROR_RED}`);
			cfgAbierto = false;
			avisar('Configuración guardada');
			await cargar(true);
		} catch (e: any) {
			errorCfg = e?.message || `No se pudo guardar. ${ERROR_RED}`;
		}
		guardandoCfg = false;
	}

	// --- feriados ---
	let ferAbierto = $state(false);
	let feriados: any[] = $state([]);
	let cargandoFer = $state(false);
	let errorListaFer = $state('');
	let errorFer = $state('');
	let ferFecha = $state('');
	let ferTexto = $state('');
	let agregando = $state(false);
	let quitando: number | null = $state(null);
	const anio = $derived(mes.slice(0, 4));

	function abrirFeriados() {
		ferFecha = '';
		ferTexto = '';
		errorFer = '';
		ferAbierto = true;
		cargarFeriados();
	}

	async function cargarFeriados(silencioso = false) {
		if (!silencioso) cargandoFer = true;
		errorListaFer = '';
		try {
			const r = await getData('asistencia-rrhh', `feriados/${anio}`);
			if (!r?.success) throw new Error(r?.error || 'No se pudieron cargar los feriados.');
			feriados = r.datos.feriados;
		} catch (e: any) {
			errorListaFer = `${e?.message || 'No se pudieron cargar los feriados.'} ${ERROR_RED}`;
		}
		cargandoFer = false;
	}

	async function agregarFeriado(e: SubmitEvent) {
		e.preventDefault();
		if (agregando) return;
		if (!ferFecha || !ferTexto.trim()) { errorFer = 'Pon la fecha y el nombre del feriado.'; return; }
		agregando = true;
		errorFer = '';
		try {
			const r = await postDataJSON('asistencia-rrhh', 'feriados', { fecha: ferFecha, descripcion: ferTexto.trim() });
			if (!r?.success) throw new Error(r?.error || `No se pudo guardar. ${ERROR_RED}`);
			ferFecha = '';
			ferTexto = '';
			avisar('Feriado agregado');
			await cargarFeriados(true);
			await cargar(true);
		} catch (err: any) {
			errorFer = err?.message || `No se pudo guardar. ${ERROR_RED}`;
		}
		agregando = false;
	}

	async function quitarFeriado(f: any) {
		if (quitando) return;
		quitando = f.idferiado;
		errorFer = '';
		try {
			const resp = await deleteData('asistencia-rrhh', `feriados/${f.idferiado}`);
			const r = await resp.json();
			if (!r?.success) throw new Error(r?.error || `No se pudo quitar. ${ERROR_RED}`);
			avisar('Feriado quitado');
			await cargarFeriados(true);
			await cargar(true);
		} catch (err: any) {
			errorFer = err?.message || `No se pudo quitar. ${ERROR_RED}`;
		}
		quitando = null;
	}

	// --- historial ---
	let histAbierto = $state(false);
	let historial: any[] = $state([]);
	let cargandoHist = $state(false);
	let errorHist = $state('');

	function abrirHistorial() {
		histAbierto = true;
		cargarHistorial();
	}

	async function cargarHistorial() {
		cargandoHist = true;
		errorHist = '';
		try {
			const r = await getData('asistencia-rrhh', 'bitacora');
			if (!r?.success) throw new Error(r?.error || 'No se pudo cargar el historial.');
			historial = r.datos.cambios;
		} catch (e: any) {
			errorHist = `${e?.message || 'No se pudo cargar el historial.'} ${ERROR_RED}`;
		}
		cargandoHist = false;
	}
</script>

{#snippet errorConReintento(texto: string, reintentar: () => void)}
	<div class="error-carga ui-entra" role="alert">
		<span>{texto}</span>
		<Button onclick={reintentar} icon={RotateCcw}>Reintentar</Button>
	</div>
{/snippet}

{#snippet lineasEsqueleto(n: number)}
	<div class="lista-esq" aria-hidden="true">
		{#each Array.from({ length: n }, (_, i) => i) as i (i)}
			<div class="ui-esqueleto" style="width: {55 + ((i * 17) % 40)}%; height: 14px"></div>
		{/each}
	</div>
{/snippet}

<div class="pagina">
	<a class="volver" href="/panel/asistencia"><ArrowLeft size={16} aria-hidden="true" /> Asistencia</a>

	<header class="cab">
		<div>
			<p class="miga">Personas / Asistencia</p>
			<h1>Calendario</h1>
			<p class="bajada">Días que el local no abre, feriados y quién viene en su día libre. Afecta las faltas y lo que se paga.</p>
		</div>
		<div class="cab-acciones">
			<Button icon={Settings} onclick={abrirConfig}>Cómo trabaja el local</Button>
			<Button icon={Flag} onclick={abrirFeriados}>Feriados</Button>
			<Button icon={History} onclick={abrirHistorial}>Historial</Button>
		</div>
	</header>

	<section class="caja" aria-label="Calendario del mes">
		<div class="barra-mes">
			<IconButton label="Mes anterior" icon={ChevronLeft} onclick={() => mover(-1)} />
			<h2 class="mes" aria-live="polite">{tituloMes(mes)}</h2>
			<IconButton label="Mes siguiente" icon={ChevronRight} onclick={() => mover(1)} />
		</div>

		{#if errorCarga}
			<div class="relleno">{@render errorConReintento(errorCarga, () => cargar())}</div>
		{:else}
			<div class="semana-cab" aria-hidden="true">
				{#each DIAS as d (d)}<span>{DIAS_TXT[d].slice(0, 3)}</span>{/each}
			</div>
			{#if cargando}
				<div class="grilla" aria-busy="true">
					{#each ESQUELETO as i (i)}<div class="celda esq ui-esqueleto"></div>{/each}
				</div>
			{:else if cal}
				<div class="grilla ui-aparece">
					{#each Array(hueco) as _, i (i)}<div aria-hidden="true"></div>{/each}
					{#each cal.dias as d (d.fecha)}
						<button type="button" class="celda" class:cerrado={!d.abre} class:feriado={!!d.feriado}
							class:excepcion={!!d.excepcion} onclick={() => abrirDia(d.fecha)}
							aria-label="{tituloDia(d.fecha, d.dia_semana)}{d.feriado ? ', feriado' : ''}{d.abre ? '' : ', cerrado'}">
							<span class="num">{Number(d.fecha.slice(8))}</span>
							{#if d.feriado}<span class="txt">{d.feriado}</span>{/if}
							{#if d.excepcion}<span class="txt exc">{d.excepcion.motivo}</span>{/if}
							{#if d.personas_con_excepcion}
								<span class="cuenta" title="Personas con un cambio ese día">{d.personas_con_excepcion}</span>
							{/if}
						</button>
					{/each}
				</div>
			{/if}
			<ul class="leyenda">
				<li><span class="mu cerrado"></span> El local no abre</li>
				<li><span class="mu feriado"></span> Feriado</li>
				<li><span class="mu excepcion"></span> Tiene un cambio cargado</li>
				<li><span class="cuenta">2</span> Personas con cambio</li>
			</ul>
		{/if}
	</section>
</div>

<!-- El dia -->
<Drawer bind:abierto={diaAbierto} bloqueado={guardandoDia}
	titulo={diaFecha ? tituloDia(diaFecha, delMes(diaFecha)?.dia_semana) : 'Día'} subtitulo={subtituloDia}>
	{#if errorDia && !dia}
		{@render errorConReintento(errorDia, cargarDia)}
	{:else if cargandoDia || !dia}
		{@render lineasEsqueleto(8)}
	{:else}
		<fieldset class="form" disabled={guardandoDia}>
			<div class="bloque" role="radiogroup" aria-label="El local">
				<h3>El local</h3>
				<label class="eleccion" class:on={local === 'normal'}>
					<input type="radio" bind:group={local} value="normal" /> {etiquetaNormal(delMes(dia.fecha), cal?.dias_cierre || [])}
				</label>
				<label class="eleccion" class:on={local === 'abre'}>
					<input type="radio" bind:group={local} value="abre" /> Abrir este día
				</label>
				<label class="eleccion" class:on={local === 'cierra'}>
					<input type="radio" bind:group={local} value="cierra" /> Cerrar este día
				</label>
				{#if local !== 'normal'}
					<div class="ui-entra">
						<Field label="Motivo">
							<input type="text" bind:value={motivo} maxlength="200"
								placeholder="Fiestas Patrias, Día del Pollo a la Brasa, fumigación..." />
						</Field>
					</div>
				{/if}
			</div>

			<div class="bloque">
				<h3>El personal</h3>
				<p class="ayuda">Marca a quien venga en su día libre. A los que ya les toca trabajar no hace falta tocarlos.</p>
				<ul class="gente">
					{#each dia.personal as p (p.idcolaborador)}
						{@const st = estadoPersona(p, cambios[p.idcolaborador])}
						{@const preguntando = compPend?.idcolaborador === p.idcolaborador}
						<li>
							<label class="persona">
								<input type="checkbox" checked={st.viene || preguntando}
									onchange={(e) => tocar(p, e.currentTarget.checked)} />
								<span class="pnom">{p.nombres}</span>
								{#if st.extra}
									{#if st.comp === 'RECARGO'}
										<Badge tono="aviso">Se paga doble</Badge>
									{:else if st.comp === 'SUSTITUTORIO'}
										<Badge tono="info">Descansa el {fechaCorta(st.sus)}</Badge>
									{:else}
										<span class="falta">Falta elegir cómo se paga</span>
									{/if}
								{:else if !st.viene}
									<span class="sub">{p.motivo || 'No trabaja'}</span>
								{:else if p.hora_esperada}
									<span class="sub">Entra {p.hora_esperada.slice(0, 5)}</span>
								{/if}
							</label>

							{#if preguntando}
								<div class="comp ui-entra" role="group" aria-label="Cómo se le compensa a {p.nombres}">
									<p class="ctit">{p.nombres} viene en su día libre</p>
									<p class="ayuda">La ley pide elegir una de las dos. Si descansa otro día no hay recargo; si no, el día se paga doble.</p>
									<label class="eleccion" class:on={compTipo === 'SUSTITUTORIO'}>
										<input type="radio" bind:group={compTipo} value="SUSTITUTORIO" /> Descansa otro día
									</label>
									{#if compTipo === 'SUSTITUTORIO'}
										<div class="ui-entra"><Field label="Qué día descansa"><input type="date" bind:value={compFecha} /></Field></div>
									{/if}
									<label class="eleccion" class:on={compTipo === 'RECARGO'}>
										<input type="radio" bind:group={compTipo} value="RECARGO" /> Se le paga doble
									</label>
									{#if compTipo === 'RECARGO'}
										<p class="ayuda ui-entra">Se le paga el día con 100% de recargo. Entra solo a la boleta.</p>
									{/if}
									{#if errorComp}<p class="err" role="alert">{errorComp}</p>{/if}
									<div class="cbot">
										<Button variante="fantasma" onclick={() => (compPend = null)}>Cancelar</Button>
										<Button variante="primario" icon={Check} onclick={compOk}>Listo</Button>
									</div>
								</div>
							{/if}
						</li>
					{:else}
						<li class="vacio">No hay personal cargado en asistencia.</li>
					{/each}
				</ul>
			</div>
			{#if errorDia}<p class="err" role="alert">{errorDia}</p>{/if}
		</fieldset>
	{/if}
	{#snippet pie()}
		<Button onclick={() => (diaAbierto = false)} disabled={guardandoDia}>Cerrar</Button>
		<Button variante="primario" cargando={guardandoDia} disabled={!dia || cargandoDia} onclick={guardarDia}>
			{guardandoDia ? 'Guardando' : 'Guardar'}
		</Button>
	{/snippet}
</Drawer>

<!-- Como trabaja el local -->
<Drawer bind:abierto={cfgAbierto} bloqueado={guardandoCfg} titulo="Cómo trabaja el local"
	subtitulo="Con esto contestado el marcador se maneja solo y no hay que tocar el calendario todos los días.">
	{#if errorCfg && !cfg}
		{@render errorConReintento(errorCfg, cargarConfig)}
	{:else if cargandoCfg || !cfg}
		{@render lineasEsqueleto(10)}
	{:else}
		<fieldset class="form" disabled={guardandoCfg}>
			<div class="bloque">
				<h3>1. Qué días no abre el local</h3>
				<div class="dias">
					{#each DIAS as d (d)}
						<label class="eleccion" class:on={cierreSel[d]}>
							<input type="checkbox" bind:checked={cierreSel[d]} /> {DIAS_TXT[d]}
						</label>
					{/each}
				</div>
				<p class="ayuda">Sin marcar ninguno, abre todos los días. Un día de cierre no le genera falta a nadie.</p>
			</div>

			<div class="bloque">
				<h3>2. Qué feriados se trabajan</h3>
				<p class="ayuda">Marca los que sí se trabajan. Los que queden sin marcar, el marcador los trata como día cerrado.</p>
				<div class="fer-cab">
					<span class="sub">Feriados {cfg.anio}</span>
					<div class="cbot">
						<Button variante="fantasma" onclick={() => (cfg.feriados = marcarFeriados(cfg.feriados, true))}>Marcar todos</Button>
						<Button variante="fantasma" onclick={() => (cfg.feriados = marcarFeriados(cfg.feriados, false))}>Ninguno</Button>
					</div>
				</div>
				<ul class="lista-fer">
					{#each cfg.feriados as f (f.idferiado)}
						<li>
							<label class="persona">
								<input type="checkbox" bind:checked={f.labora} />
								<span class="fecha">{fechaCorta(f.fecha)}</span>
								<span class="pnom">{f.descripcion}</span>
								{#if f.propio}<Badge tono="info">Propio</Badge>{/if}
							</label>
						</li>
					{:else}
						<li class="vacio">No hay feriados cargados para este año.</li>
					{/each}
				</ul>
				<label class="opcion">
					<input type="checkbox" bind:checked={cfg.feriado_extra} /> Al que trabaja un feriado se le paga extra
				</label>
				{#if cfg.feriado_extra}
					<div class="ui-entra">
						<Field label="Recargo por feriado (% adicional)">
							<input type="number" min="0" max="300" inputmode="numeric" bind:value={cfg.feriado_recargo_pct} />
						</Field>
					</div>
				{/if}
			</div>

			<div class="bloque" role="radiogroup" aria-label="Si alguien viene en su día de descanso">
				<h3>3. Si alguien viene a trabajar en su día de descanso</h3>
				<label class="eleccion" class:on={cfg.descanso_trabajado === 'PERMISO'}>
					<input type="radio" bind:group={cfg.descanso_trabajado} value="PERMISO" /> Tiene que pedir permiso al administrador
				</label>
				<label class="eleccion" class:on={cfg.descanso_trabajado === 'RECARGO'}>
					<input type="radio" bind:group={cfg.descanso_trabajado} value="RECARGO" /> Puede marcar y se le paga doble
				</label>
				{#if cfg.descanso_trabajado === 'RECARGO'}
					<div class="ui-entra">
						<Field label="Recargo por descanso trabajado (% adicional)">
							<input type="number" min="100" max="300" inputmode="numeric" bind:value={cfg.descanso_recargo_pct} />
						</Field>
					</div>
				{/if}
				<p class="ayuda">
					{cfg.descanso_trabajado === 'RECARGO'
						? 'El marcador acepta la marca y la registra como día pagado doble. Entra a la boleta sin que nadie haga nada.'
						: 'El marcador rechaza la marca y avisa que hay que habilitar el día. Lo habilita el administrador desde el propio marcador o desde aquí.'}
				</p>
			</div>

			<div class="bloque" role="radiogroup" aria-label="Cuánta gente marca en este local">
				<h3>4. Cuánta gente marca en este local</h3>
				<p class="ayuda">
					El marcador limita cuántos intentos acepta por minuto para que nadie pueda saturarlo. Como todas las
					marcas del local salen por la misma conexión, ese límite depende de cuánta gente marca a la vez.
					Déjalo en automático salvo que el marcador esté rechazando marcas a la hora de salida.
				</p>
				<label class="eleccion" class:on={cfg.marcador_auto}>
					<input type="radio" bind:group={cfg.marcador_auto} value={true} /> Automático
					{#if cfg.marcador_personas_auto}<span class="sub">({cfg.marcador_personas_auto} personas cargadas)</span>{/if}
				</label>
				<label class="eleccion" class:on={!cfg.marcador_auto}>
					<input type="radio" bind:group={cfg.marcador_auto} value={false} /> Indicar un número
				</label>
				{#if !cfg.marcador_auto}
					<div class="ui-entra">
						<Field label="Personas que marcan">
							<input type="number" min="1" max="300" inputmode="numeric" bind:value={cfg.marcador_personas} />
						</Field>
					</div>
				{/if}
			</div>
			{#if errorCfg}<p class="err" role="alert">{errorCfg}</p>{/if}
		</fieldset>
	{/if}
	{#snippet pie()}
		<Button onclick={() => (cfgAbierto = false)} disabled={guardandoCfg}>Cancelar</Button>
		<Button variante="primario" cargando={guardandoCfg} disabled={!cfg || cargandoCfg} onclick={guardarConfig}>
			{guardandoCfg ? 'Guardando' : 'Guardar'}
		</Button>
	{/snippet}
</Drawer>

<!-- Feriados -->
<Drawer bind:abierto={ferAbierto} bloqueado={agregando || quitando !== null} titulo="Feriados {anio}"
	subtitulo="Los nacionales ya vienen cargados. Aquí agregas los propios: aniversario del local, feriado regional.">
	<form id="form-feriado" class="agregar" onsubmit={agregarFeriado}>
		<Field label="Fecha"><input type="date" bind:value={ferFecha} /></Field>
		<Field label="Nombre del feriado"><input type="text" bind:value={ferTexto} maxlength="120" placeholder="Aniversario del local" /></Field>
		<Button variante="primario" type="submit" icon={Plus} cargando={agregando}>Agregar feriado</Button>
	</form>
	{#if errorFer}<p class="err" role="alert">{errorFer}</p>{/if}
	{#if errorListaFer}
		{@render errorConReintento(errorListaFer, () => cargarFeriados())}
	{:else if cargandoFer}
		{@render lineasEsqueleto(8)}
	{:else}
		<ul class="lista-fer">
			{#each feriados as f (f.idferiado)}
				<li class="fila-fer">
					<span class="fecha">{fechaCorta(f.fecha)}</span>
					<span class="pnom">{f.descripcion}</span>
					{#if f.propio}
						<IconButton label="Quitar el feriado {f.descripcion}" icon={Trash2} tono="peligro"
							disabled={quitando !== null} onclick={() => quitarFeriado(f)} />
					{:else}
						<Badge>Nacional</Badge>
					{/if}
				</li>
			{:else}
				<li class="vacio">No hay feriados cargados para {anio}.</li>
			{/each}
		</ul>
	{/if}
	{#snippet pie()}
		<Button onclick={() => (ferAbierto = false)} disabled={agregando || quitando !== null}>Cerrar</Button>
	{/snippet}
</Drawer>

<!-- Historial -->
<Drawer bind:abierto={histAbierto} titulo="Historial de cambios" subtitulo="Quién cambió qué y cuándo, desde el POS o desde aquí.">
	{#if errorHist}
		{@render errorConReintento(errorHist, cargarHistorial)}
	{:else if cargandoHist}
		{@render lineasEsqueleto(10)}
	{:else}
		<ul class="hist">
			{#each historial as h (h.idbitacora)}
				<li>
					<span class="fecha">{fechaHora(h.fecha)}</span>
					<div>
						<div>{h.detalle}</div>
						<div class="sub">
							{h.usuario || 'sistema'}{h.autorizado_por ? ` · autorizado por ${h.autorizado_por}` : ''} · {h.origen}
						</div>
					</div>
				</li>
			{:else}
				<li class="vacio">Todavía no hay cambios registrados.</li>
			{/each}
		</ul>
	{/if}
	{#snippet pie()}
		<Button onclick={() => (histAbierto = false)}>Cerrar</Button>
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
	.cab-acciones { display: flex; flex-wrap: wrap; gap: 8px; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.bajada { margin: 6px 0 0; font-size: 14px; color: #4B5563; max-width: 62ch; }

	.caja { padding: 16px; border: 1px solid #E5E7EB; border-radius: 12px; background: #fff; }
	.relleno { padding-top: 8px; }
	.barra-mes { display: flex; align-items: center; justify-content: center; gap: 12px; margin-bottom: 14px; }
	.mes { min-width: 10rem; margin: 0; font-size: 17px; font-weight: 700; text-align: center; }
	.semana-cab, .grilla { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
	.semana-cab { margin-bottom: 6px; text-align: center; font-size: 12px; font-weight: 600; letter-spacing: .04em;
		text-transform: uppercase; color: #4B5563; }
	.celda {
		position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 2px;
		min-width: 0; min-height: 76px; margin: 0; padding: 6px 7px; overflow: hidden;
		border: 1px solid #E5E7EB; border-radius: 10px; background: #fff; box-shadow: none;
		color: #111827; font: inherit; text-align: left; cursor: pointer;
		transition: border-color var(--t-medio) var(--ease), background-color var(--t-medio) var(--ease),
			transform var(--t-rapido) var(--ease);
	}
	.celda:hover { border-color: #9CA3AF; }
	.celda:active { transform: scale(.97); }
	.celda:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
	.celda.esq { height: 76px; border: 0; cursor: default; }
	.celda.cerrado { background: #F3F4F6; }
	.celda.cerrado .num { color: #6B7280; }
	.celda.feriado { border-color: #FCD34D; background: #FFFBEB; }
	.celda.excepcion { border-color: var(--acento); box-shadow: inset 0 0 0 1px var(--acento); }
	.num { font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; }
	.txt {
		display: -webkit-box; width: 100%; overflow: hidden; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical;
		font-size: 11px; line-height: 1.25; color: #4B5563; overflow-wrap: anywhere;
	}
	.txt.exc { color: #1D4ED8; font-weight: 600; }
	.cuenta {
		display: inline-grid; place-items: center; min-width: 20px; height: 20px; padding: 0 6px; margin-top: auto;
		border-radius: 999px; background: var(--acento-suave); color: #1D4ED8; font-size: 11px; font-weight: 700;
	}
	.leyenda { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 14px 0 0; padding: 0; list-style: none; font-size: 12px; color: #4B5563; }
	.leyenda li { display: inline-flex; align-items: center; gap: 6px; }
	.leyenda .cuenta { margin: 0; }
	.mu { width: 14px; height: 14px; border: 1px solid #E5E7EB; border-radius: 4px; background: #fff; }
	.mu.cerrado { background: #F3F4F6; }
	.mu.feriado { border-color: #FCD34D; background: #FFFBEB; }
	.mu.excepcion { border: 2px solid var(--acento); }

	.error-carga {
		display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
		padding: 16px; border: 1px solid #FECACA; border-radius: 12px; background: #FEF2F2; color: #991B1B;
	}

	/* Paneles */
	.form { display: flex; flex-direction: column; gap: 22px; margin: 0; padding: 0; border: 0; min-width: 0; }
	.form:disabled { opacity: .7; }
	.bloque { display: flex; flex-direction: column; gap: 8px; }
	h3 { margin: 0; font-size: 15px; font-weight: 600; color: #111827; }
	.ayuda { margin: 0; font-size: 13px; line-height: 1.5; color: #4B5563; }
	.sub { font-size: 12px; color: #4B5563; }
	.err { margin: 0; color: #B91C1C; font-size: 13px; }
	.eleccion {
		display: flex; flex-wrap: wrap; align-items: center; gap: 10px; min-height: 44px; padding: 8px 12px;
		border: 1px solid #E5E7EB; border-radius: 10px; color: #111827; font-size: 14px; cursor: pointer;
		transition: border-color var(--t-medio) var(--ease), background-color var(--t-medio) var(--ease);
	}
	.eleccion:hover { border-color: #9CA3AF; }
	.eleccion.on { border-color: var(--acento); background: var(--acento-suave); }
	.opcion { display: flex; align-items: center; gap: 10px; font-size: 14px; color: #111827; cursor: pointer; }
	.dias { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
	.gente, .lista-fer, .hist { margin: 0; padding: 0; list-style: none; }
	.gente > li, .lista-fer > li { border-bottom: 1px solid #F3F4F6; }
	.gente > li:last-child, .lista-fer > li:last-child { border-bottom: 0; }
	.persona { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; min-height: 44px; padding: 6px 0; cursor: pointer; }
	.pnom { flex: 1; min-width: 0; color: #111827; font-size: 14px; }
	.falta { font-size: 12px; font-weight: 600; color: #B91C1C; }
	.comp {
		display: flex; flex-direction: column; gap: 8px; margin: 0 0 12px; padding: 12px;
		border: 1px solid #BFDBFE; border-radius: 12px; background: #F8FAFF;
	}
	.ctit { margin: 0; font-weight: 700; }
	.cbot { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
	.fer-cab { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
	.lista-fer { max-height: 260px; overflow-y: auto; }
	.fila-fer { display: flex; align-items: center; gap: 10px; min-height: 48px; }
	.fecha { flex: 0 0 auto; width: 48px; font-size: 13px; font-variant-numeric: tabular-nums; color: #4B5563; }
	.agregar { display: flex; flex-direction: column; gap: 12px; padding-bottom: 16px; border-bottom: 1px solid #E5E7EB; }
	.hist li { display: flex; gap: 12px; padding: 10px 0; border-bottom: 1px solid #F3F4F6; font-size: 14px; }
	.hist .fecha { width: 84px; }
	.vacio { padding: 24px 0; text-align: center; color: #4B5563; border: 0 !important; }
	.lista-esq { display: flex; flex-direction: column; gap: 16px; padding: 8px 0; }

	@media (max-width: 640px) {
		.caja { padding: 12px 8px; }
		.semana-cab, .grilla { gap: 3px; }
		.semana-cab { font-size: 10px; letter-spacing: 0; }
		.celda { min-height: 60px; padding: 4px; border-radius: 8px; }
		.celda.esq { height: 60px; }
		.txt { font-size: 9px; }
		.cuenta { min-width: 16px; height: 16px; padding: 0 4px; font-size: 10px; }
	}
</style>
