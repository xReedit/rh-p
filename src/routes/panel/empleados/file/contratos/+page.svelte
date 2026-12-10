<script lang="ts">
	// Contratos del empleado (diseño A): historial arriba, el elegido abajo para editar.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { Plus, Save } from '@lucide/svelte';
	import Button from '$root/lib/ui/Button.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Seccion from '$root/lib/ui/Seccion.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { getData, postData, putData } from '$root/services/httpClient.services';
	import { getValueToken } from '$root/services/login.services';
	import { getSeletecDataValue } from '$root/services/selected.service';
	import { diasDeTexto, diasATexto, payloadContratoNuevo, aFechaInput, etiquetaImporte } from '../ficha';

	const DIAS = [
		{ id: 1, corto: 'Lu', nombre: 'Lunes' }, { id: 2, corto: 'Ma', nombre: 'Martes' },
		{ id: 3, corto: 'Mi', nombre: 'Miércoles' }, { id: 4, corto: 'Ju', nombre: 'Jueves' },
		{ id: 5, corto: 'Vi', nombre: 'Viernes' }, { id: 6, corto: 'Sá', nombre: 'Sábado' },
		{ id: 7, corto: 'Do', nombre: 'Domingo' }
	];
	const POR = [
		{ v: 'DIA', t: 'por día' }, { v: 'SEMANA', t: 'por semana' },
		{ v: 'MES', t: 'por mes' }, { v: 'AÑO', t: 'por año' }
	];

	const idColaborador = $derived(page.url.searchParams.get('id') || '');

	let listLocal = $state<any[]>([]);
	let listRol = $state<any[]>([]);
	let listAra = $state<any[]>([]);
	let listTipoContrato = $state<any[]>([]);
	let contratos = $state<any[]>([]);

	/** Indice del contrato abierto; -1 = uno nuevo sin guardar */
	let sel = $state(0);
	let contrato = $state<Record<string, any>>({});
	let detalle = $state<Record<string, any>>({});
	let dias = $state<number[]>([]);
	let selectedRol: any = {};
	let selectedEquipo: any = {};
	// Texto de Cargo/Equipo (enlazado): se repone al cambiar de contrato
	let textoRol = $state('');
	let textoEquipo = $state('');

	let cargando = $state(true);
	let guardando = $state(false);
	let error = $state('');
	let errorCarga = $state('');
	let miSede = 0;

	const fechaCorta = (f: string) => {
		const [a, m, d] = aFechaInput(f).split('-');
		return d ? `${d}/${m}/${a}` : '-';
	};

	onMount(() => {
		miSede = Number(getValueToken('idsede')) || 0;
		cargar();
	});

	async function cargar() {
		if (!idColaborador) { cargando = false; return; }
		cargando = true;
		errorCarga = '';
		try {
			const idOrg = getValueToken('idorg');
			[listLocal, listRol, listAra, listTipoContrato] = await Promise.all([
				getData('sede', `byIdorg/${idOrg}`),
				getData('rol', `byIdsede/${miSede}`),
				getData('area', `byIdsede/${miSede}`),
				getData('tipo-contrato', 'all')
			]).then((r) => r.map((x) => (Array.isArray(x) ? x : [])));
			await traerContratos(null);
		} catch {
			errorCarga = 'No se pudieron cargar los contratos. Revisa tu conexión.';
		} finally {
			cargando = false;
		}
	}

	/** abrir: indice a dejar abierto; null = el ultimo (el actual) */
	async function traerContratos(abrir: number | null) {
		const rpt = await getData('colaborador-contrato', `byIdColaborador/${idColaborador}`);
		contratos = Array.isArray(rpt) ? rpt : [];
		if (contratos.length === 0) nuevo();
		else elegir(abrir ?? contratos.length - 1);
	}

	function elegir(i: number) {
		const { colaborador_contrato_detalle, ...c } = contratos[i];
		sel = i;
		error = '';
		contrato = { ...c, fecha_empieza: aFechaInput(c.fecha_empieza) };
		detalle = { ...(colaborador_contrato_detalle?.[0] ?? {}) };
		dias = diasDeTexto(detalle.dias);
		selectedRol = listRol.filter((x) => x.idrrhh_rol === detalle.idrrhh_rol)[0] || {};
		selectedEquipo = listAra.filter(x => x.idarea === detalle.idarea)[0] || {};
		textoRol = selectedRol?.descripcion || '';
		textoEquipo = selectedEquipo?.descripcion || '';
	}

	/** Contrato nuevo: arranca con las condiciones del actual (lo comun es renovar), sin fecha. */
	function nuevo() {
		const base = contratos.length ? contratos[contratos.length - 1].colaborador_contrato_detalle?.[0] : null;
		sel = -1;
		error = '';
		contrato = { fecha_empieza: '' };
		detalle = base
			? { ...base }
			: { idsede_trabajo: miSede || null, idrrhh_rol: null, horas: '8', unidad_horas: 'DIA', dias: '',
				unidad_remuneracion: 'MENSUAL', importe: '', estado: '0', idarea: null, idtipo_contrato: null };
		dias = diasDeTexto(detalle.dias);
		textoRol = listRol.find((x) => x.idrrhh_rol === detalle.idrrhh_rol)?.descripcion || '';
		textoEquipo = listAra.find((x) => x.idarea === detalle.idarea)?.descripcion || '';
	}

	const alternarDia = (d: number) => (dias = dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d]);

	async function guardar(e: SubmitEvent) {
		e.preventDefault();
		if (guardando) return;
		guardando = true;
		error = '';
		try {
			// Cargo y Equipo: si lo escrito no existe, se crea
			const equipo = await getSeletecDataValue(listAra, textoEquipo, 'area', 'create');
			const rol = await getSeletecDataValue(listRol, textoRol, 'rol', 'create');
			if (!equipo?.idarea || !rol?.idrrhh_rol) throw new Error('combo');
			if (!listAra.some((x) => x.idarea === equipo.idarea)) listAra = [...listAra, equipo];
			if (!listRol.some((x) => x.idrrhh_rol === rol.idrrhh_rol)) listRol = [...listRol, rol];

			const det = { ...detalle, idarea: equipo.idarea, idrrhh_rol: rol.idrrhh_rol, dias: diasATexto(dias) };
			const esNuevo = sel === -1;
			const r = esNuevo
				? await postData('colaborador-contrato', 'create',
					payloadContratoNuevo(det, contrato.fecha_empieza, idColaborador, det.dias))
				: await putData('colaborador-contrato', `update/${contrato.idcolaborador_contrato}`,
					{ contrato: { ...contrato }, detalle: det });
			if (r?.status !== 200) throw new Error(String(r?.status));
			avisar(esNuevo ? 'Contrato creado' : 'Contrato guardado');
		} catch {
			error = 'No se pudo guardar el contrato. Revisa los datos e inténtalo otra vez.';
			guardando = false;
			return;
		}
		// Ya se guardo: si falla la recarga se muestra el aviso con Reintentar en vez del formulario (otro "Crear contrato" lo duplicaria).
		try {
			await traerContratos(sel === -1 ? null : sel);
		} catch {
			errorCarga = 'Guardado, pero no se pudo actualizar la lista. Recarga la página.';
		} finally {
			guardando = false;
		}
	}
</script>

{#if !idColaborador}
	<p class="vacio">
		Falta elegir de quién son los contratos. <a href="/panel/empleados/list">Ir a la lista de empleados</a>
	</p>
{:else if errorCarga}
	<div class="vacio" role="alert">
		<p>{errorCarga}</p>
		<Button onclick={cargar}>Reintentar</Button>
	</div>
{:else}
	<div class="historial" aria-label="Contratos de esta persona" aria-busy={cargando}>
		{#if cargando}
			{#each [0, 1] as i (i)}<span class="ui-esqueleto tarjeta-esq" aria-hidden="true"></span>{/each}
		{:else}
			{#each contratos as c, i (c.idcolaborador_contrato)}
				<button type="button" class="contrato ui-entra" class:on={sel === i} aria-pressed={sel === i}
					style="animation-delay: {Math.min(i * 40, 200)}ms" onclick={() => elegir(i)}>
					<span class="num">Contrato {i + 1}{#if i === contratos.length - 1}<span class="actual">Actual</span>{/if}</span>
					<span class="desde">Desde {fechaCorta(c.fecha_empieza)}</span>
				</button>
			{/each}
			{#if sel === -1}
				<span class="contrato on borrador ui-entra">
					<span class="num">Contrato {contratos.length + 1}</span>
					<span class="desde">Nuevo, sin guardar</span>
				</span>
			{:else}
				<Button icon={Plus} variante="fantasma" onclick={nuevo}>Nuevo contrato</Button>
			{/if}
		{/if}
	</div>

	{#key sel}
		<form class="hoja ui-aparece" onsubmit={guardar}>
			<fieldset disabled={cargando || guardando}>
				<Seccion titulo="Puesto" descripcion="Dónde trabaja y qué hace. Si el cargo o el equipo no existe, se crea al guardar.">
					<Field label="Lugar de trabajo">
						<select bind:value={detalle.idsede_trabajo} required>
							{#each listLocal as local (local.idsede)}
								<option value={local.idsede}>{local.nombre} - {local.ciudad}</option>
							{/each}
						</select>
					</Field>
					<Field label="Cargo">
						<input id="comboRol" list="lista-roles" bind:value={textoRol} required autocomplete="off"
							class="may" placeholder="Elegir o escribir uno nuevo" />
					</Field>
					<Field label="Equipo">
						<input id="comboEquipo" list="lista-equipos" bind:value={textoEquipo} required autocomplete="off"
							class="may" placeholder="Elegir o escribir uno nuevo" />
					</Field>
					<Field label="Fecha de inicio"><input type="date" bind:value={contrato.fecha_empieza} required /></Field>
				</Seccion>

				<Seccion titulo="Jornada" descripcion="Las horas y los días que le tocan. Asistencia usa estos días.">
					<Field label="Tipo de contrato">
						<select bind:value={detalle.idtipo_contrato} required>
							<option value={null} disabled>Elegir</option>
							{#each listTipoContrato as t (t.idtipo_contrato)}
								<option value={t.idtipo_contrato}>{t.descripcion}</option>
							{/each}
						</select>
					</Field>
					<div class="horas">
						<Field label="Horas"><input bind:value={detalle.horas} required inputmode="numeric" /></Field>
						<Field label="Cada">
							<select bind:value={detalle.unidad_horas} required>
								{#each POR as p (p.v)}<option value={p.v}>{p.t}</option>{/each}
							</select>
						</Field>
					</div>
					<div class="dias" role="group" aria-label="Días de trabajo">
						<span class="etq">Días de trabajo</span>
						<div class="chips">
							{#each DIAS as d (d.id)}
								<button type="button" class="chip" class:on={dias.includes(d.id)} aria-pressed={dias.includes(d.id)}
									title={d.nombre} aria-label={d.nombre} onclick={() => alternarDia(d.id)}>{d.corto}</button>
							{/each}
						</div>
					</div>
				</Seccion>

				<Seccion titulo="Remuneración" descripcion="Cada cuánto se le paga y cuánto recibe en cada pago.">
					<Field label="Se le paga">
						<select bind:value={detalle.unidad_remuneracion} required>
							<option value="DIARIO">Cada día</option>
							<option value="SEMANAL">Cada semana</option>
							<option value="QUINCENAL">Cada quincena</option>
							<option value="MENSUAL">Cada mes</option>
						</select>
					</Field>
					<Field label={etiquetaImporte(detalle.unidad_remuneracion)}>
						<div class="moneda">
							<span aria-hidden="true">S/</span>
							<input bind:value={detalle.importe} required inputmode="decimal" aria-label="{etiquetaImporte(detalle.unidad_remuneracion)}, en soles" />
						</div>
					</Field>
				</Seccion>
			</fieldset>

			<footer class="pie">
				{#if error}<p class="err" role="alert">{error}</p>{/if}
				{#if sel === -1 && contratos.length}
					<Button variante="fantasma" onclick={() => elegir(contratos.length - 1)} disabled={guardando}>Cancelar</Button>
				{/if}
				<Button type="submit" variante="primario" icon={Save} cargando={guardando} disabled={cargando}>
					{sel === -1 ? 'Crear contrato' : 'Guardar cambios'}
				</Button>
			</footer>
		</form>
	{/key}

	<datalist id="lista-roles">{#each listRol as it (it.idrrhh_rol)}<option value={it.descripcion}></option>{/each}</datalist>
	<datalist id="lista-equipos">{#each listAra as it (it.idarea)}<option value={it.descripcion}></option>{/each}</datalist>
{/if}

<style>
	.historial { display: flex; flex-wrap: wrap; align-items: stretch; gap: 10px; margin-bottom: 16px; }
	.contrato {
		position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 2px;
		min-width: 150px; margin: 0; padding: 12px 16px; box-shadow: none;
		border: 1px solid #E5E7EB; border-radius: 12px; background: #fff; color: #111827; font: inherit; text-align: left;
		cursor: pointer;
		transition: border-color var(--t-medio) var(--ease), box-shadow var(--t-medio) var(--ease), transform var(--t-rapido) var(--ease);
	}
	.contrato:hover { border-color: #C7CCD4; }
	.contrato:active { transform: scale(.98); }
	.contrato.on { border-color: var(--acento); box-shadow: 0 0 0 3px rgb(37 99 235 / .12); }
	.contrato:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
	.borrador { border-style: dashed; cursor: default; }
	.num { font-size: 14px; font-weight: 600; }
	.desde { font-size: 13px; color: #4B5563; }
	.num { display: inline-flex; align-items: center; gap: 8px; }
	.actual {
		padding: 1px 8px; border-radius: 999px;
		background: #DCFCE7; color: #166534; font-size: 11px; font-weight: 600;
	}
	.tarjeta-esq { width: 160px; height: 62px; border-radius: 12px; }

	.hoja { padding: 4px 28px 0; border: 1px solid #E5E7EB; border-radius: 14px; background: #fff; }
	fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
	fieldset:disabled { opacity: .6; }
	.may { text-transform: uppercase; }

	.horas { display: grid; grid-template-columns: 90px 1fr; gap: 12px; }
	.dias { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 8px; }
	.etq { font-size: 14px; font-weight: 500; color: #111827; }
	.chips { display: flex; flex-wrap: wrap; gap: 8px; }
	.chip {
		width: 44px; height: 44px; margin: 0; padding: 0; box-shadow: none;
		border: 1px solid #D1D5DB; border-radius: 10px; background: #fff; color: #374151;
		font: inherit; font-size: 14px; font-weight: 600; cursor: pointer;
		transition: background-color var(--t-medio) var(--ease), border-color var(--t-medio) var(--ease),
			color var(--t-medio) var(--ease), transform var(--t-rapido) var(--ease);
	}
	.chip:hover { border-color: #9CA3AF; }
	.chip:active { transform: scale(.94); }
	.chip.on { background: var(--acento); border-color: var(--acento); color: #fff; }
	.chip:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }

	.moneda { position: relative; }
	.moneda span { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #4B5563; font-size: 14px; }
	.moneda :global(input) { padding-left: 34px; }

	.pie {
		position: sticky; bottom: 0; display: flex; align-items: center; justify-content: flex-end; gap: 12px;
		margin: 0 -28px; padding: 14px 28px; border-top: 1px solid #EEF0F3; border-radius: 0 0 14px 14px;
		background: #fff; box-shadow: 0 -10px 18px -16px rgb(17 24 39 / .35);
	}
	.err { margin: 0 auto 0 0; font-size: 14px; color: #B91C1C; animation: ui-entra var(--t-medio) var(--ease) both; }
	.vacio { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; padding: 24px; border: 1px solid #E5E7EB; border-radius: 14px; background: #fff; color: #374151; }
	.vacio p { margin: 0; }
	.vacio a { color: var(--acento); font-weight: 600; }
	@media (max-width: 767px) {
		.hoja { padding: 0 16px; }
		.pie { margin: 0 -16px; padding: 12px 16px; }
		.contrato { min-width: 0; flex: 1 1 140px; }
	}
</style>
