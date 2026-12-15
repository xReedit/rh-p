<script lang="ts">
	// Quien no esta marcando, y por que.
	//
	// Desde que los dias no trabajados se descuentan solos de la boleta, no
	// saber el motivo cuesta plata: al que esta de vacaciones se le descontaria
	// el mes, y el que renuncio y nadie dio de baja acumularia faltas para
	// siempre. Esta pantalla existe para que eso se resuelva ANTES de cerrar la
	// planilla, no despues del reclamo.
	import { onMount } from 'svelte';
	import { ArrowLeft, RotateCcw, CircleCheck, CalendarOff, UserMinus } from '@lucide/svelte';
	import { getData, postDataJSON } from '$root/services/httpClient.services';
	import Button from '$root/lib/ui/Button.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Avatar from '$root/lib/ui/Avatar.svelte';
	import Drawer from '$root/lib/ui/Drawer.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import {
		CATEGORIAS,
		categoriaDe,
		validar,
		payloadJustificada,
		payloadBaja,
		mensajeGuardado,
		type Que
	} from './ausencias';

	type Alerta = Record<string, any> & { idcolaborador: number; nombres: string };

	let alertas: Alerta[] = $state([]);
	let cargando = $state(true);
	let errorCarga = $state('');

	onMount(cargar);

	async function cargar() {
		cargando = true;
		errorCarga = '';
		// Sin red, fetch tira un error en ingles: ese no se muestra.
		const r = await getData('asistencia-rrhh', 'ausencias/alertas').catch(() => null);
		if (r?.success) {
			alertas = r.datos.alertas || [];
		} else {
			errorCarga = `${r?.error || 'No se pudo consultar quién no está marcando'}. Revisa tu conexión e intenta otra vez.`;
		}
		cargando = false;
	}

	// ---------- resolver (panel lateral) ----------
	let resolviendo = $state(false);
	let sel: Alerta | null = $state(null);
	let que: Que = $state('');
	let categoria = $state('VACACIONES');
	let desde = $state('');
	let hasta = $state('');
	let fbaja = $state('');
	let mbaja = $state('');
	let guardando = $state(false);
	let error = $state('');

	const cat = $derived(categoriaDe(categoria));

	function abrir(a: Alerta) {
		sel = a;
		que = '';
		categoria = 'VACACIONES';
		// Se propone el rango que el sistema detecto: es lo que casi siempre es,
		// y tipear dos fechas cada vez invita a dejarlo para despues.
		desde = a.desde;
		hasta = a.hasta;
		fbaja = a.desde;
		mbaja = '';
		error = '';
		resolviendo = true;
	}

	async function guardar(e: SubmitEvent) {
		e.preventDefault();
		if (!sel || guardando) return;
		const problema = validar({ que, mbaja, desde, hasta });
		if (problema) {
			error = problema;
			return;
		}
		guardando = true;
		error = '';
		const quien = sel;
		const envio = que === 'JUSTIFICADA'
			? postDataJSON('asistencia-rrhh', 'ausencias/registrar', payloadJustificada(quien, desde, hasta, categoria))
			: postDataJSON('asistencia-rrhh', 'ausencias/baja', payloadBaja(quien, fbaja, mbaja));
		const r = await envio.catch(() => null);
		guardando = false;
		if (!r?.success) {
			error = r?.error || 'No se pudo guardar. Revisa tu conexión e intenta otra vez.';
			return;
		}
		avisar(mensajeGuardado(que, quien, r.datos));
		resolviendo = false;
		await cargar();
	}
</script>

<svelte:head><title>Quién no está marcando</title></svelte:head>

<div class="pagina">
	<a class="volver" href="/panel/asistencia"><ArrowLeft size={16} aria-hidden="true" /> Asistencia</a>

	<header class="cab">
		<p class="miga">Personas / Asistencia</p>
		<h1>Quién no está marcando</h1>
		<p class="bajada">Vacaciones, permisos o gente que ya no trabaja. Resuélvelo antes de cerrar la planilla.</p>
	</header>

	{#if errorCarga}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorCarga}</span>
			<Button onclick={cargar} icon={RotateCcw}>Reintentar</Button>
		</div>
	{:else if cargando}
		<div class="lista" aria-busy="true">
			{#each [1, 2, 3] as _}
				<div class="tarjeta esq">
					<div class="ui-esqueleto" style="width: 40px; height: 40px; border-radius: 50%"></div>
					<div style="flex: 1">
						<div class="ui-esqueleto" style="width: 45%"></div>
						<div class="ui-esqueleto" style="width: 25%; height: 10px; margin-top: 8px"></div>
					</div>
				</div>
			{/each}
			<span class="sr">Cargando</span>
		</div>
	{:else if alertas.length === 0}
		<div class="vacio ui-entra">
			<CircleCheck size={28} aria-hidden="true" />
			<p>Todo el personal está marcando con normalidad.</p>
		</div>
	{:else}
		<ul class="lista">
			{#each alertas as a, i (a.idcolaborador)}
				<li class="tarjeta ui-entra" style="animation-delay: {Math.min(i * 35, 210)}ms">
					<div class="persona">
						<Avatar nombre={a.nombres} />
						<div>
							<div class="nom">{a.nombres}</div>
							{#if a.dni}<div class="sub">DNI {a.dni}</div>{/if}
						</div>
					</div>
					<div class="dato">
						<span class="num">{a.dias}</span>
						<span class="etq">días sin marcar</span>
					</div>
					<div class="dato">
						<span class="num chico">{a.ultima_marca || 'Nunca'}</span>
						<span class="etq">última marca</span>
					</div>
					<Button variante="primario" onclick={() => abrir(a)}>Resolver</Button>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<Drawer bind:abierto={resolviendo} titulo={sel?.nombres ?? 'Resolver'}
	subtitulo={sel ? `Lleva ${sel.dias} día(s) sin marcar, desde el ${sel.desde}.` : ''} bloqueado={guardando}>
	{#snippet cabecera()}
		{#if sel}<Avatar nombre={sel.nombres} size={44} />{/if}
	{/snippet}
	<form id="form-ausencia" class="form" onsubmit={guardar}>
		<fieldset class="opciones">
			<legend>¿Qué pasa con esta persona?</legend>
			<label class="opcion" class:on={que === 'JUSTIFICADA'}>
				<input type="radio" bind:group={que} value="JUSTIFICADA" />
				<CalendarOff size={18} aria-hidden="true" />
				<span>Está de vacaciones o con permiso</span>
			</label>
			<label class="opcion" class:on={que === 'BAJA'}>
				<input type="radio" bind:group={que} value="BAJA" />
				<UserMinus size={18} aria-hidden="true" />
				<span>Ya no trabaja acá</span>
			</label>
		</fieldset>

		{#if que === 'JUSTIFICADA'}
			<div class="bloque ui-entra">
				<Field label="Motivo">
					<select bind:value={categoria}>
						{#each CATEGORIAS as c}
							<option value={c.v}>{c.t}</option>
						{/each}
					</select>
				</Field>
				<div class="fechas">
					<Field label="Desde"><input type="date" bind:value={desde} required /></Field>
					<Field label="Hasta"><input type="date" bind:value={hasta} required /></Field>
				</div>
				<p class="nota" class:cobra={!cat?.paga}>
					{cat?.paga
						? 'Estos días se pagan normal: no se le descuenta nada por ellos.'
						: 'Estos días NO se pagan: se descuentan igual que una falta.'}
				</p>
			</div>
		{/if}

		{#if que === 'BAJA'}
			<div class="bloque ui-entra">
				<Field label="Último día de trabajo"><input type="date" bind:value={fbaja} required /></Field>
				<Field label="Motivo">
					<input type="text" bind:value={mbaja} maxlength="150" placeholder="Renuncia, fin de contrato, despido..." />
				</Field>
				<p class="nota">
					No se borra nada: sus marcas y boletas quedan guardadas (la ley pide conservarlas 5 años).
					Deja de aparecer en el día y en la planilla, y su celular se desactiva.
				</p>
			</div>
		{/if}

		{#if error}<p class="err" role="alert">{error}</p>{/if}
	</form>
	{#snippet pie()}
		<Button onclick={() => (resolviendo = false)} disabled={guardando}>Cerrar</Button>
		<Button variante={que === 'BAJA' ? 'peligro' : 'primario'} type="submit" form="form-ausencia"
			cargando={guardando} disabled={!que}>
			{guardando ? 'Guardando' : que === 'BAJA' ? 'Dar de baja' : 'Guardar'}
		</Button>
	{/snippet}
</Drawer>

<style>
	.pagina { display: flex; flex-direction: column; gap: 20px; font-size: 14px; color: #111827; }
	.volver {
		display: inline-flex; align-items: center; gap: 6px; align-self: flex-start;
		margin-bottom: -6px; padding: 6px 8px 6px 4px; border-radius: 8px;
		color: #4B5563; font-size: 14px; font-weight: 500; text-decoration: none;
		transition: color var(--t-medio) var(--ease), background-color var(--t-medio) var(--ease);
	}
	.volver:hover { color: #111827; background: #EEF0F3; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.bajada { margin: 6px 0 0; color: #4B5563; line-height: 1.5; }

	.lista { display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 0; list-style: none; }
	.tarjeta {
		display: flex; flex-wrap: wrap; align-items: center; gap: 14px 24px;
		padding: 14px 16px; border: 1px solid #E5E7EB; border-left: 4px solid #F59E0B; border-radius: 12px;
		background: #fff;
	}
	.tarjeta.esq { border-left-color: #E5E7EB; }
	.persona { display: flex; align-items: center; gap: 12px; flex: 1 1 200px; min-width: 0; }
	.nom { font-weight: 600; }
	.sub { font-size: 12px; color: #4B5563; }
	.dato { display: flex; flex-direction: column; align-items: center; min-width: 84px; }
	.num { font-size: 20px; font-weight: 700; color: #B45309; font-variant-numeric: tabular-nums; }
	.num.chico { font-size: 14px; }
	.etq { font-size: 12px; color: #6B7280; }
	.vacio {
		display: flex; flex-direction: column; align-items: center; gap: 10px;
		padding: 48px 16px; border: 1px solid #E5E7EB; border-radius: 12px; background: #fff;
		color: #047857; text-align: center;
	}
	.vacio p { margin: 0; color: #4B5563; }
	.error-carga {
		display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
		padding: 16px; border: 1px solid #FECACA; border-radius: 12px; background: #FEF2F2; color: #991B1B;
	}
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

	.form { display: flex; flex-direction: column; gap: 18px; }
	.opciones { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; border: 0; min-width: 0; }
	legend { margin-bottom: 8px; padding: 0; font-size: 14px; font-weight: 500; color: #111827; }
	.opcion {
		display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 14px;
		border: 1px solid #D1D5DB; border-radius: 10px; background: #fff; color: #374151; cursor: pointer;
		transition: border-color var(--t-medio) var(--ease), background-color var(--t-medio) var(--ease),
			color var(--t-medio) var(--ease);
	}
	.opcion:hover { border-color: #9CA3AF; }
	.opcion.on { border-color: var(--acento); background: var(--acento-suave); color: #111827; }
	.opcion input { margin: 0; accent-color: var(--acento); }
	.opcion:focus-within { box-shadow: 0 0 0 3px rgb(37 99 235 / .15); }
	.bloque { display: flex; flex-direction: column; gap: 16px; padding-top: 16px; border-top: 1px solid #EEF0F3; }
	.fechas { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
	.nota { margin: 0; padding: 12px 14px; border-radius: 10px; background: #F9FAFB; color: #374151; font-size: 13px; line-height: 1.5; }
	.nota.cobra { background: #FEF2F2; color: #991B1B; }
	.err { margin: 0; color: #B91C1C; font-size: 13px; animation: ui-entra var(--t-medio) var(--ease) both; }
	@media (max-width: 420px) {
		.fechas { grid-template-columns: 1fr; }
	}
</style>
