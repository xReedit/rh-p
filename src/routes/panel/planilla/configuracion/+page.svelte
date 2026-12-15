<script lang="ts">
	// Como lleva la planilla esta empresa (diseño A).
	//
	// Dos decisiones que se contestan una vez: cada cuanto se paga y que tan
	// formal es la planilla. Los interruptores nacen apagados a proposito: el
	// nivel 0 ("se cuanto le pago a cada uno y le imprimo su boleta") es lo
	// que la mayoria necesita, y empezar simple y agregar es mas facil que
	// empezar lleno y podar.
	import { onMount } from 'svelte';
	import { ArrowLeft, RotateCcw, Save } from '@lucide/svelte';
	import { getData, postDataJSON } from '$root/services/httpClient.services';
	import Button from '$root/lib/ui/Button.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Seccion from '$root/lib/ui/Seccion.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { cuerpoGuardar, avisoGuardado, nivel } from './configuracion';

	const FRECUENCIAS = [
		{ v: 'DIARIO', t: 'Diario', d: 'Se cierra y se paga cada día.' },
		{ v: 'SEMANAL', t: 'Semanal', d: 'Lo más común en restaurantes: se paga una vez por semana.' },
		{ v: 'QUINCENAL', t: 'Quincenal', d: 'Del 1 al 15 y del 16 al fin de mes.' },
		{ v: 'MENSUAL', t: 'Mensual', d: 'Un solo cierre por mes.' }
	];
	const DIAS = [
		{ v: 1, t: 'Lunes' }, { v: 2, t: 'Martes' }, { v: 3, t: 'Miércoles' },
		{ v: 4, t: 'Jueves' }, { v: 5, t: 'Viernes' }, { v: 6, t: 'Sábado' }, { v: 7, t: 'Domingo' }
	];

	let cargando = $state(true);
	let errorCarga = $state('');
	let error = $state('');
	let cfg: Record<string, any> | null = $state(null);
	let guardando = $state(false);

	/**
	 * El regimen con el que se cargo la pantalla. Sirve para saber si el usuario
	 * lo CAMBIO en esta edicion: si lo cambio, los interruptores los decide el
	 * servidor segun el regimen nuevo; si no, mandan los que estan en pantalla.
	 */
	let regimenGuardado = $state('');

	const textoNivel = $derived(cfg ? nivel(cfg.interruptores ?? []) : '');

	onMount(cargar);

	async function cargar() {
		cargando = true;
		errorCarga = '';
		try {
			const r = await getData('asistencia-rrhh', 'planilla/configuracion');
			if (!r?.success) throw new Error(r?.error || '');
			cfg = r.datos;
			regimenGuardado = r.datos.regimen_laboral;
		} catch (e: any) {
			errorCarga = e?.message || 'No se pudo cargar la configuración. Revisa tu conexión e inténtalo otra vez.';
		}
		cargando = false;
	}

	async function guardar(e: SubmitEvent) {
		e.preventDefault();
		if (!cfg || guardando) return;
		guardando = true;
		error = '';
		try {
			const r = await postDataJSON('asistencia-rrhh', 'planilla/configuracion', cuerpoGuardar(cfg, regimenGuardado));
			if (!r?.success) throw new Error(r?.error || '');
			const antes = regimenGuardado;
			cfg = r.datos;
			regimenGuardado = r.datos.regimen_laboral;
			avisar(avisoGuardado(antes, regimenGuardado));
		} catch (err: any) {
			error = err?.message || 'No se pudo guardar. Revisa tu conexión e inténtalo otra vez.';
		}
		guardando = false;
	}
</script>

<svelte:head><title>Configuración de planilla</title></svelte:head>

<div class="pagina">
	<a class="volver" href="/panel/planilla/list"><ArrowLeft size={16} aria-hidden="true" /> Planilla</a>

	<header class="cab">
		<p class="miga">Pagos / Planilla</p>
		<h1>Configuración de planilla</h1>
		<p class="bajada">Cada cuánto se paga y qué conceptos entran a la boleta.</p>
	</header>

	{#if errorCarga}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorCarga}</span>
			<Button onclick={cargar} icon={RotateCcw}>Reintentar</Button>
		</div>
	{:else if cargando || !cfg}
		<div class="hoja" aria-busy="true">
			{#each [1, 2, 3] as _}
				<div class="esq">
					<div>
						<span class="ui-esqueleto" style="display: block; width: 70%; height: 16px"></span>
						<span class="ui-esqueleto" style="display: block; width: 90%; margin-top: 10px"></span>
					</div>
					<div class="esq-campos">
						<span class="ui-esqueleto" style="height: 64px; border-radius: 10px"></span>
						<span class="ui-esqueleto" style="height: 64px; border-radius: 10px"></span>
					</div>
				</div>
			{/each}
			<span class="sr">Cargando…</span>
		</div>
	{:else}
		<form class="hoja ui-entra" onsubmit={guardar}>
			<fieldset disabled={guardando}>
				<Seccion titulo="1. Régimen de tu empresa"
					descripcion="Lo dice tu ficha del REMYPE. De esto dependen los beneficios que corresponden: no es una elección, lo fija la Ley MYPE.">
					<div class="ancho">
						<div class="opciones tres" role="radiogroup" aria-label="Régimen laboral">
							{#each cfg.regimenes ?? [] as reg (reg.clave)}
								<label class="opcion" class:on={cfg.regimen_laboral === reg.clave}>
									<input type="radio" bind:group={cfg.regimen_laboral} value={reg.clave} />
									<span>
										<b>{reg.titulo}</b>
										<small>{reg.ayuda}</small>
									</span>
								</label>
							{/each}
						</div>
						{#if cfg.regimen_laboral !== regimenGuardado}
							<p class="nota aviso ui-entra">
								Al guardar se van a ajustar <b>CTS</b>, <b>gratificaciones</b> y <b>EsSalud</b> a lo que corresponde a este régimen.
							</p>
						{/if}
					</div>
					<Field label="Remuneración mínima vigente (S/)"
						ayuda="Sirve para avisar cuando un sueldo queda por debajo del mínimo. Cambia por decreto: actualízala aquí el día que suba.">
						<input type="number" min="1" step="10" inputmode="decimal" bind:value={cfg.rmv} required />
					</Field>
				</Seccion>

				<Seccion titulo="2. Cada cuánto se paga"
					descripcion="Define los periodos que se pueden cerrar. Cambiarlo no altera lo que ya se pagó.">
					<div class="ancho">
						<div class="opciones" role="radiogroup" aria-label="Frecuencia de pago">
							{#each FRECUENCIAS as f (f.v)}
								<label class="opcion" class:on={cfg.frecuencia_pago === f.v}>
									<input type="radio" bind:group={cfg.frecuencia_pago} value={f.v} />
									<span>
										<b>{f.t}</b>
										<small>{f.d}</small>
									</span>
								</label>
							{/each}
						</div>
					</div>
					{#if cfg.frecuencia_pago === 'SEMANAL'}
						<Field label="La semana empieza el"
							ayuda="Hay locales que pagan de viernes a jueves: si no coincide, las semanas quedan mal cortadas.">
							<select bind:value={cfg.semana_empieza}>
								{#each DIAS as d (d.v)}<option value={d.v}>{d.t}</option>{/each}
							</select>
						</Field>
					{/if}
					{#if cfg.periodo_actual}
						<p class="nota ancho">
							Periodo en curso: <b>{cfg.periodo_actual.etiqueta}</b>
							({cfg.periodo_actual.desde} al {cfg.periodo_actual.hasta})
						</p>
					{/if}
				</Seccion>

				<Seccion titulo="3. Qué tan formal es la planilla"
					descripcion="Todo apagado es lo más simple: sabes cuánto le pagas a cada uno y le imprimes su boleta. Enciende solo lo que uses. Apagar algo esconde sus conceptos, no borra nada.">
					<div class="ancho">
						<ul class="interruptores">
							{#each cfg.interruptores ?? [] as i (i.campo)}
								<li>
									<label class="check">
										<input type="checkbox" bind:checked={i.activo} />
										<span>
											<b>{i.titulo}</b>
											<small>{i.ayuda}</small>
										</span>
									</label>
									<!-- El umbral va pegado a SU interruptor y solo si esta encendido:
									     suelto no se entiende de que habla, y apagado no sirve. -->
									{#if i.clave === 'sobretiempo' && i.activo}
										<div class="umbral ui-entra">
											<Field label="No contar como hora extra hasta (minutos)"
												ayuda="En un restaurante la gente llega antes y se queda después. Sin este margen, cinco minutos de anticipación serían horas extra todos los días. Pasado el margen se paga todo el exceso, no el exceso menos estos minutos.">
												<input type="number" min="0" max="120" inputmode="numeric" bind:value={cfg.sobretiempo_min_umbral} />
											</Field>
										</div>
									{/if}
								</li>
							{/each}
						</ul>
						<p class="nivel">{textoNivel}</p>
					</div>
				</Seccion>
			</fieldset>

			<footer class="pie">
				{#if error}<p class="err" role="alert">{error}</p>{/if}
				<Button type="submit" variante="primario" icon={Save} cargando={guardando}>
					{guardando ? 'Guardando' : 'Guardar configuración'}
				</Button>
			</footer>
		</form>
	{/if}
</div>

<style>
	.pagina { display: flex; flex-direction: column; gap: 16px; font-size: 14px; color: #111827; }
	.volver {
		display: inline-flex; align-items: center; gap: 6px; align-self: flex-start;
		padding: 6px 8px 6px 4px; border-radius: 8px;
		color: #4B5563; font-size: 14px; font-weight: 500; text-decoration: none;
		transition: color var(--t-medio) var(--ease), background-color var(--t-medio) var(--ease);
	}
	.volver:hover { color: #111827; background: #EEF0F3; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.bajada { margin: 4px 0 0; color: #4B5563; }

	.error-carga {
		display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
		padding: 16px; border: 1px solid #FECACA; border-radius: 12px; background: #FEF2F2; color: #991B1B;
	}

	.hoja { padding: 4px 28px 0; border: 1px solid #E5E7EB; border-radius: 14px; background: #fff; }
	fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
	fieldset:disabled { opacity: .6; transition: opacity var(--t-medio) var(--ease); }
	.ancho { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 12px; }

	.opciones { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
	.opcion {
		display: flex; align-items: flex-start; gap: 10px; padding: 12px 14px;
		border: 1px solid #E5E7EB; border-radius: 10px; background: #fff; cursor: pointer;
		transition: border-color var(--t-medio) var(--ease), background-color var(--t-medio) var(--ease), box-shadow var(--t-medio) var(--ease);
	}
	.opcion:hover { border-color: #9CA3AF; }
	.opcion.on { border-color: var(--acento); background: var(--acento-suave); box-shadow: 0 0 0 1px var(--acento) inset; }
	.opcion input, .check input { flex: 0 0 auto; width: 18px; height: 18px; margin: 1px 0 0; accent-color: var(--acento); }
	.opcion b, .check b { display: block; font-weight: 600; }
	.opcion small, .check small { display: block; margin-top: 2px; font-size: 13px; line-height: 1.45; color: #4B5563; }

	.nota { margin: 0; padding: 12px 14px; border-radius: 10px; background: #F9FAFB; color: #374151; font-size: 13px; line-height: 1.5; }
	.nota.aviso { background: #FFFBEB; color: #78350F; }

	.interruptores { margin: 0; padding: 0; list-style: none; }
	.interruptores li { padding: 14px 0; border-top: 1px solid #F3F4F6; }
	.interruptores li:first-child { border-top: 0; padding-top: 0; }
	.check { display: flex; align-items: flex-start; gap: 12px; cursor: pointer; }
	.umbral { margin: 12px 0 0 30px; padding: 14px; border-radius: 10px; background: #F9FAFB; max-width: 520px; }
	.nivel { margin: 0; font-size: 13px; color: #4B5563; }

	.pie {
		position: sticky; bottom: 0; display: flex; align-items: center; justify-content: flex-end; gap: 16px;
		margin: 0 -28px; padding: 14px 28px; border-top: 1px solid #EEF0F3; border-radius: 0 0 14px 14px;
		background: #fff; box-shadow: 0 -10px 18px -16px rgb(17 24 39 / .35);
	}
	.err { margin: 0 auto 0 0; font-size: 14px; color: #B91C1C; animation: ui-entra var(--t-medio) var(--ease) both; }

	.esq { display: grid; grid-template-columns: minmax(180px, 240px) 1fr; gap: 16px 40px; padding: 28px 0; }
	.esq:not(:first-child) { border-top: 1px solid #EEF0F3; }
	.esq-campos { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

	@media (max-width: 767px) {
		.hoja { padding: 0 16px; }
		.pie { margin: 0 -16px; padding: 12px 16px; }
		.esq { grid-template-columns: 1fr; }
		.umbral { margin-left: 0; }
	}
</style>
