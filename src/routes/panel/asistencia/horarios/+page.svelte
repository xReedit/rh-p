<script lang="ts">
	// Horarios del personal (diseño A).
	//
	// Es la misma pantalla que el POS, contra los mismos endpoints. Se duplica
	// la interfaz y no la logica: las reglas viven en la API
	// (services/asistencia.config), asi que no pueden desfasarse.
	//
	// Lo que hace falta aca y no es obvio es el HORARIO PARA VARIOS: la cocina
	// entera suele entrar a la misma hora, y cargarlo uno por uno son quince
	// formularios identicos donde a la quinta persona alguien se equivoca.
	//
	// Todo cambio queda en la bitacora: el horario es lo que define si alguien
	// llego tarde, asi que cambiarlo hacia atras cambia lo que se le descuenta.
	import { onMount } from 'svelte';
	import { ArrowLeft, Users, Pencil, RotateCcw, Search, Copy, X } from '@lucide/svelte';
	import { getData, putData, postDataJSON } from '$root/services/httpClient.services';
	import Button from '$root/lib/ui/Button.svelte';
	import IconButton from '$root/lib/ui/IconButton.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Badge from '$root/lib/ui/Badge.svelte';
	import Avatar from '$root/lib/ui/Avatar.svelte';
	import StatCard from '$root/lib/ui/StatCard.svelte';
	import Drawer from '$root/lib/ui/Drawer.svelte';
	import DataTable from '$root/lib/ui/DataTable.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { filtrar } from '$root/lib/ui/tabla';
	import {
		DIAS, DIAS_TXT, gridVacio, breakDe, horarioTexto, cruzaMedianoche, leerGrid, tolValida, replicar,
		contarAlcance, cuerpoMasivo, payloadIndividual, resumenHorarios, type Break
	} from './horarios';

	type Colab = Record<string, any>;
	type Confirmar = { titulo: string; texto: string; accion: () => Promise<void> };

	let personal: Colab[] = $state([]);
	let areas: any[] = $state([]);
	let sinArea = $state(0);
	let cargando = $state(true);
	let errorCarga = $state('');
	let q = $state('');
	let pagina = $state(1);
	let resaltada: number | null = $state(null);
	let resalteN = $state(0);

	// --- seleccion para el horario de grupo ---
	let sel: Record<number, boolean> = $state({});
	const idsSel = $derived(personal.filter((c) => sel[c.idcolaborador]).map((c) => c.idcolaborador as number));

	const stats = $derived(cargando || errorCarga ? null : resumenHorarios(personal));
	const filas = $derived(filtrar(personal, q, (c) => [c.nombres, c.dni, c.area]));
	const columnas = [
		{ titulo: 'Colaborador' },
		{ titulo: 'Área' },
		{ titulo: 'Horario' },
		{ titulo: 'Tolerancia', derecha: true, ancho: '110px' },
		{ titulo: 'Acciones', oculto: true, derecha: true, ancho: '72px' }
	];

	// --- el panel: horario de una persona o para varios ---
	let abierto = $state(false);
	let modo: 'uno' | 'varios' = $state('uno');
	let editando: Colab | null = $state(null);
	let grid = $state(gridVacio());
	let brk: Break = $state(breakDe(null));
	let tolerancia: number | null = $state(10);
	/** '' = sin area. Se manda siempre, asi tambien se puede quitar. */
	let areaSel = $state('');
	let alcance = $state('todos');
	let guardando = $state(false);
	let error = $state('');
	let confirmar: Confirmar | null = $state(null);

	const alcanzados = $derived(contarAlcance(alcance, personal, idsSel, sinArea));

	onMount(() => {
		cargar();
	});

	/** silencioso: recarga despues de guardar, sin tapar la tabla con el esqueleto. */
	async function cargar(silencioso = false) {
		if (!silencioso) {
			cargando = true;
			errorCarga = '';
		}
		try {
			const [rp, ra] = await Promise.all([
				getData('asistencia-rrhh', 'personal'),
				getData('asistencia-rrhh', 'areas')
			]);
			if (!rp?.success) throw new Error(rp?.error || '');
			personal = rp.datos.personal;
			if (ra?.success) {
				areas = ra.datos.areas;
				sinArea = ra.datos.sin_area;
			}
		} catch (e: any) {
			if (silencioso) throw e;
			errorCarga = e?.message || 'No se pudo traer el personal. Revisa tu conexión e intenta otra vez.';
		}
		cargando = false;
	}

	/** Guardar y recargar son pasos distintos: si falla la recarga, lo guardado igual quedo. */
	async function recargarTrasGuardar() {
		try {
			await cargar(true);
		} catch {
			avisar('Se guardó, pero no se pudo actualizar la lista. Recarga la página.', 'error');
		}
	}

	function abrir(c: Colab) {
		modo = 'uno';
		editando = c;
		tolerancia = c.tolerancia_min ?? 10;
		areaSel = c.idarea ? String(c.idarea) : '';
		grid = gridVacio(c.horario_semanal);
		brk = breakDe(c.horario_semanal);
		error = '';
		confirmar = null;
		abierto = true;
	}

	function abrirMasivo() {
		modo = 'varios';
		editando = null;
		grid = gridVacio();
		brk = breakDe(null);
		tolerancia = 10;
		alcance = idsSel.length ? 'seleccion' : 'todos';
		error = '';
		confirmar = null;
		abierto = true;
	}

	async function guardar() {
		if (!editando) return;
		const leido = leerGrid(grid, brk);
		if (leido.error) { error = leido.error; return; }
		if (!tolValida(tolerancia)) { error = 'La tolerancia debe estar entre 0 y 240 minutos.'; return; }
		error = '';
		const c = editando;
		const escribir = async () => {
			const resp = await putData('asistencia-rrhh', `personal/${c.idcolaborador}/horario`,
				payloadIndividual(leido, tolerancia, areaSel));
			const r = await resp.json();
			if (!r?.success) throw new Error(r?.error || 'No se pudo guardar. Revisa tu conexión e intenta otra vez.');
			abierto = false;
			avisar(`Horario de ${c.nombres} actualizado`);
			resaltada = c.idcolaborador;
			resalteN++;
			await recargarTrasGuardar();
		};
		if (leido.vacio) {
			confirmar = {
				titulo: '¿Dejar a esta persona sin horario?',
				texto: 'Podrá marcar entrada y salida, pero no se le contarán tardanzas ni faltas.',
				accion: escribir
			};
			return;
		}
		await ejecutar(escribir);
	}

	function guardarMasivo() {
		const leido = leerGrid(grid, brk);
		if (leido.error) { error = leido.error; return; }
		if (!tolValida(tolerancia)) { error = 'La tolerancia debe estar entre 0 y 240 minutos.'; return; }
		if (!alcanzados) { error = 'Ese grupo no tiene a nadie. Elige otro en "Aplicar a".'; return; }
		error = '';
		const cuerpo = cuerpoMasivo(alcance, leido.vacio ? null : leido.horario, tolerancia, idsSel);
		confirmar = {
			titulo: '¿Aplicar este horario al grupo?',
			texto: leido.vacio
				? `${alcanzados} persona(s) van a quedar SIN horario: podrán marcar, pero no se les contarán tardanzas ni faltas.`
				: `Se reemplaza el horario que cada una de las ${alcanzados} persona(s) tenga ahora. No se puede deshacer.`,
			accion: async () => {
				const r = await postDataJSON('asistencia-rrhh', 'personal/horario-masivo', cuerpo);
				if (!r?.success) throw new Error(r?.error || 'No se pudo aplicar. Revisa tu conexión e intenta otra vez.');
				abierto = false;
				sel = {};
				avisar(`Horario aplicado a ${r.datos.actualizados} persona(s)`);
				await recargarTrasGuardar();
			}
		};
	}

	/** Un solo lugar que bloquea el doble envio y muestra el error en el panel. */
	async function ejecutar(accion: () => Promise<void>) {
		if (guardando) return;
		guardando = true;
		try {
			await accion();
		} catch (e: any) {
			error = e?.message || 'No se pudo guardar. Revisa tu conexión e intenta otra vez.';
		}
		guardando = false;
		confirmar = null;
	}
</script>

<div class="pagina">
	<a class="volver" href="/panel/asistencia"><ArrowLeft size={16} aria-hidden="true" /> Asistencia</a>

	<header class="cab">
		<div>
			<p class="miga">Personas / Asistencia</p>
			<h1>Horarios del personal</h1>
			<p class="bajada">A qué hora entra y sale cada persona. Es lo que decide si una marca llegó tarde.</p>
		</div>
		<Button variante="primario" icon={Users} onclick={abrirMasivo} disabled={cargando || !!errorCarga}>
			Horario para varios
		</Button>
	</header>

	<section class="stats" aria-label="Resumen">
		<StatCard titulo="Personal" valor={stats?.personal ?? null} />
		<StatCard titulo="Con horario" valor={stats?.conHorario ?? null} />
		<StatCard titulo="Sin horario" valor={stats?.sinHorario ?? null} tono={stats?.sinHorario ? 'aviso' : 'normal'} />
	</section>

	{#if errorCarga}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorCarga}</span>
			<Button onclick={() => cargar()} icon={RotateCcw}>Reintentar</Button>
		</div>
	{:else}
		<div class="herramientas">
			<label class="buscar">
				<Search size={16} aria-hidden="true" />
				<input type="search" bind:value={q} oninput={() => (pagina = 1)} placeholder="Buscar por nombre, DNI o área"
					aria-label="Buscar en el personal" />
			</label>
		</div>

		{#if idsSel.length}
			<div class="seleccion ui-entra" role="status">
				<span><b>{idsSel.length}</b> seleccionado(s)</span>
				<div class="sel-acciones">
					<Button variante="fantasma" icon={X} onclick={() => (sel = {})}>Quitar selección</Button>
					<Button variante="primario" icon={Users} onclick={abrirMasivo}>Poner horario a los {idsSel.length}</Button>
				</div>
			</div>
		{/if}

		<DataTable etiqueta="Horarios del personal" {filas} {columnas} clave={(c) => c.idcolaborador} {cargando}
			bind:pagina {resaltada} {resalteN} por={15}>
			{#snippet fila(c)}
				<td>
					<div class="persona">
						<input type="checkbox" class="chk" bind:checked={sel[c.idcolaborador]} aria-label="Elegir a {c.nombres}" />
						<Avatar nombre={c.nombres || ''} />
						<div>
							<div class="nom">{c.nombres}</div>
							{#if c.dni}<div class="sub">DNI {c.dni}</div>{/if}
						</div>
					</div>
				</td>
				<td class="tenue">{c.area || '-'}</td>
				<td>
					<span class:sin={!c.horario_semanal}>{horarioTexto(c.horario_semanal)}</span>
					{#if cruzaMedianoche(c.horario_semanal)}
						<div class="badge-linea"><Badge tono="aviso">Cruza medianoche</Badge></div>
					{/if}
				</td>
				<td class="num">{c.tolerancia_min} min</td>
				<td>
					<div class="acciones">
						<IconButton label="Editar horario de {c.nombres}" icon={Pencil} onclick={() => abrir(c)} />
					</div>
				</td>
			{/snippet}
			{#snippet vacio()}
				{#if q.trim()}
					Nadie coincide con "{q.trim()}". Prueba con el DNI o solo el apellido.
				{:else}
					Este local todavía no tiene personal cargado. Se importa desde el POS.
				{/if}
			{/snippet}
		</DataTable>
	{/if}
</div>

<Drawer bind:abierto bloqueado={guardando}
	titulo={modo === 'uno' ? `Horario de ${editando?.nombres ?? ''}` : 'Horario para varios'}
	subtitulo={modo === 'uno' ? 'Desmarca los días que no trabaja.' : 'El mismo horario para todo un grupo, de una vez.'}>
	{#snippet cabecera()}
		{#if modo === 'uno' && editando}<Avatar nombre={editando.nombres || ''} size={44} />{/if}
	{/snippet}

	<fieldset class="form" disabled={guardando || !!confirmar}>
		{#if modo === 'uno'}
			<Field label="Área" ayuda="Agrupa a la gente en los reportes y en el costo de personal.">
				<select bind:value={areaSel}>
					<option value="">Sin área</option>
					{#each areas as a (a.idarea)}
						<option value={String(a.idarea)}>{a.descripcion}</option>
					{/each}
				</select>
			</Field>
		{:else}
			<Field label="Aplicar a" ayuda="Se reemplaza el horario que cada uno tenga ahora.">
				<select bind:value={alcance}>
					<option value="todos">Todo el personal del local ({personal.length})</option>
					{#if idsSel.length}
						<option value="seleccion">Los {idsSel.length} seleccionados</option>
					{/if}
					{#each areas as a (a.idarea)}
						{#if a.personal > 0}
							<option value={'area:' + a.idarea}>Área {a.descripcion} ({a.personal})</option>
						{/if}
					{/each}
					{#if sinArea}
						<option value="area:0">Los que no tienen área ({sinArea})</option>
					{/if}
				</select>
			</Field>
		{/if}

		<div class="semana" role="group" aria-label="Días y horas">
			<p class="etq">Días y horas</p>
			{#each DIAS as d (d)}
				<div class="dia">
					<label class="nomdia">
						<input type="checkbox" bind:checked={grid[d].activo} />
						{DIAS_TXT[d]}
					</label>
					{#if grid[d].activo}
						<div class="horas">
							<input type="time" bind:value={grid[d].e} aria-label="Entrada del {DIAS_TXT[d]}" />
							<span class="a">a</span>
							<input type="time" bind:value={grid[d].s} aria-label="Salida del {DIAS_TXT[d]}" />
						</div>
						{#if grid[d].s <= grid[d].e}<span class="cruza">Sale al día siguiente</span>{/if}
					{:else}
						<span class="descansa">Descansa</span>
					{/if}
				</div>
			{/each}
			<p class="ayuda">Si la salida es menor que la entrada, el turno cruza medianoche (ej. 18:00 a 02:00) y cuenta en el mismo día.</p>
		</div>

		<Button variante="fantasma" icon={Copy} onclick={() => (grid = replicar(grid))}>
			Usar el mismo horario en todos los días marcados
		</Button>

		<!-- UN control para toda la semana. Cerrado ocupa una linea; las horas
		     aparecen solo si se marca. -->
		<div class="break">
			<label class="opcion">
				<input type="checkbox" bind:checked={brk.hay} />
				{modo === 'uno' ? 'Sale a break y vuelve' : 'Salen a break y vuelven'}
				<span class="sub">(por ejemplo, cierra a media tarde)</span>
			</label>
			{#if brk.hay}
				<div class="horas ui-entra">
					<span class="a">Break de</span>
					<input type="time" bind:value={brk.ini} aria-label="Inicio del break" />
					<span class="a">a</span>
					<input type="time" bind:value={brk.fin} aria-label="Fin del break" />
				</div>
				<p class="ayuda">Esas horas no se cuentan como trabajadas y se aplican a todos los días marcados.</p>
			{/if}
		</div>

		<Field label="Tolerancia (minutos)" ayuda="Minutos de gracia antes de contar la tardanza. De 0 a 240.">
			<input type="number" min="0" max="240" inputmode="numeric" bind:value={tolerancia} />
		</Field>

		{#if modo === 'varios'}
			<p class="nota">Se va a aplicar a <b>{alcanzados}</b> persona(s).</p>
		{/if}
		{#if error}<p class="err" role="alert">{error}</p>{/if}
	</fieldset>

	{#snippet pie()}
		{#if confirmar}
			<div class="confirma ui-entra" role="alertdialog" aria-label={confirmar.titulo}>
				<p class="ctit">{confirmar.titulo}</p>
				<p class="ctxt">{confirmar.texto}</p>
				<div class="cbot">
					<Button onclick={() => (confirmar = null)} disabled={guardando}>Volver</Button>
					<Button variante="primario" cargando={guardando} onclick={() => confirmar && ejecutar(confirmar.accion)}>
						Sí, continuar
					</Button>
				</div>
			</div>
		{:else}
			<Button onclick={() => (abierto = false)} disabled={guardando}>Cancelar</Button>
			{#if modo === 'uno'}
				<Button variante="primario" cargando={guardando} onclick={guardar}>
					{guardando ? 'Guardando' : 'Guardar horario'}
				</Button>
			{:else}
				<Button variante="primario" cargando={guardando} onclick={guardarMasivo}>
					Aplicar a {alcanzados} persona(s)
				</Button>
			{/if}
		{/if}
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
	.bajada { margin: 6px 0 0; font-size: 14px; color: #4B5563; max-width: 60ch; }
	.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }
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
	.seleccion {
		display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
		padding: 10px 12px 10px 16px; border: 1px solid #BFDBFE; border-radius: 12px; background: var(--acento-suave);
	}
	.sel-acciones { display: flex; flex-wrap: wrap; gap: 8px; }
	.persona { display: flex; align-items: center; gap: 12px; }
	.chk { width: 18px; height: 18px; }
	.nom { font-weight: 600; }
	.sub { font-size: 12px; color: #4B5563; }
	.tenue { color: #374151; }
	.sin { color: #6B7280; }
	.badge-linea { margin-top: 4px; }
	.num { text-align: right; font-variant-numeric: tabular-nums; color: #374151; }
	.acciones { display: flex; justify-content: flex-end; gap: 6px; }
	.error-carga {
		display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
		padding: 16px; border: 1px solid #FECACA; border-radius: 12px; background: #FEF2F2; color: #991B1B;
	}

	/* Panel */
	.form { display: flex; flex-direction: column; gap: 18px; margin: 0; padding: 0; border: 0; min-width: 0; }
	.form:disabled { opacity: .7; }
	.etq { margin: 0 0 4px; font-size: 14px; font-weight: 500; color: #111827; }
	.semana { display: flex; flex-direction: column; }
	.dia {
		display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; min-height: 48px; padding: 6px 0;
		border-bottom: 1px solid #F3F4F6;
	}
	.nomdia { display: inline-flex; align-items: center; gap: 8px; width: 112px; font-size: 14px; color: #111827; cursor: pointer; }
	.horas { display: flex; flex: 1; align-items: center; gap: 8px; min-width: 0; }
	.horas input {
		display: block; flex: 1 1 0; width: auto; min-width: 0; max-width: 130px; min-height: 38px; margin: 0; padding: 0 8px;
		border: 1px solid #D1D5DB; border-radius: 8px; background: #fff; color: #111827; font: inherit; font-size: 14px;
	}
	.horas input:focus { outline: 0; border-color: var(--acento); box-shadow: 0 0 0 3px rgb(37 99 235 / .15); }
	.a { color: #6B7280; font-size: 13px; white-space: nowrap; }
	.cruza { flex-basis: 100%; padding-left: 120px; font-size: 12px; color: #B45309; }
	.descansa { color: #6B7280; }
	.ayuda { margin: 6px 0 0; font-size: 12px; line-height: 1.5; color: #4B5563; }
	.break { display: flex; flex-direction: column; gap: 8px; }
	.opcion { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 14px; color: #111827; cursor: pointer; }
	.nota { margin: 0; padding: 12px 14px; border-radius: 10px; background: #F9FAFB; color: #374151; font-size: 13px; line-height: 1.5; }
	.err { margin: 0; color: #B91C1C; font-size: 13px; }
	.confirma { width: 100%; display: flex; flex-direction: column; gap: 6px; }
	.ctit { margin: 0; font-weight: 700; color: #111827; }
	.ctxt { margin: 0; font-size: 13px; line-height: 1.5; color: #374151; }
	.cbot { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-top: 6px; }
	@media (max-width: 420px) {
		.cruza { padding-left: 0; }
		.nomdia { width: 100%; }
	}
</style>
