<script lang="ts">
	// El mes de una persona, dia por dia.
	//
	// POR QUE UN CALENDARIO Y NO UNA TABLA
	// La pregunta que se contesta aqui es "que paso el martes 10", y viene de
	// alguien que esta reclamando un descuento. Un calendario con colores se
	// lee de un vistazo; una tabla de treinta filas hay que recorrerla entera
	// buscando el dia. Tocar un dia muestra su detalle (en celular no hay "pasar
	// el mouse").
	//
	// Y EL DINERO AL LADO
	// El numero y el motivo, juntos. Un descuento sin el dia que lo origino no
	// se puede discutir, y el que tiene que explicarlo es quien atiende al
	// trabajador.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { ArrowLeft, RotateCcw, CircleCheck, Clock } from '@lucide/svelte';
	import { getData, postDataJSON } from '$root/services/httpClient.services';
	import Button from '$root/lib/ui/Button.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import StatCard from '$root/lib/ui/StatCard.svelte';
	import { huecos, detalle, soles, horasTxt, leyenda, TITULO } from './ficha-asistencia';

	const DIAS_CAB = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

	let idcolaborador = $state(0);
	let personal: any[] = $state([]);
	let periodo = $state('');
	let periodos: any[] = $state([]);
	let ficha: any = $state(null);

	let iniciando = $state(true);
	let errorInicio = $state('');
	let cargando = $state(false);
	let error = $state('');
	let elegido: any = $state(null);

	const hueco = $derived(ficha ? huecos(ficha.desde) : 0);
	const enLeyenda = $derived(ficha ? leyenda(ficha.dias) : []);
	const r = $derived(cargando || !ficha ? null : ficha.resumen);

	onMount(() => {
		idcolaborador = Number(page.url.searchParams.get('id')) || 0;
		iniciar();
	});

	async function iniciar() {
		iniciando = true;
		errorInicio = '';
		// Sin red, fetch tira un error en ingles: ese no se muestra.
		const [rp, rc] = await Promise.all([
			getData('asistencia-rrhh', 'personal').catch(() => null),
			getData('asistencia-rrhh', 'planilla/configuracion').catch(() => null)
		]);
		if (rp?.success) personal = rp.datos.personal || [];
		if (rc?.success) {
			periodos = rc.datos.periodos || [];
			periodo = periodos.length ? periodos[0].clave : '';
		}
		iniciando = false;
		if (!rp?.success || !rc?.success) {
			errorInicio = `${rp?.error || rc?.error || 'No se pudo cargar el personal o los periodos'}. Revisa tu conexión e intenta otra vez.`;
			return;
		}
		if (!idcolaborador && personal.length) idcolaborador = personal[0].idcolaborador;
		if (idcolaborador) await cargar();
	}

	// Si se cambia rapido de persona, solo vale la ultima respuesta.
	let pedido = 0;
	async function cargar() {
		if (!idcolaborador) return;
		const mio = ++pedido;
		cargando = true;
		error = '';
		elegido = null;
		const res = await postDataJSON('asistencia-rrhh', 'asistencia/ficha', { idcolaborador, periodo }).catch(() => null);
		if (mio !== pedido) return;
		if (res?.success) {
			ficha = res.datos;
		} else {
			error = `${res?.error || 'No se pudo cargar su asistencia'}. Revisa tu conexión e intenta otra vez.`;
			ficha = null;
		}
		cargando = false;
	}
</script>

<svelte:head><title>Asistencia por trabajador</title></svelte:head>

<div class="pagina">
	<a class="volver" href="/panel/asistencia"><ArrowLeft size={16} aria-hidden="true" /> Asistencia</a>

	<header class="cab">
		<p class="miga">Personas / Asistencia</p>
		<h1>Asistencia por trabajador</h1>
		<p class="bajada">El mes día por día, y de dónde sale cada descuento.</p>
	</header>

	{#if errorInicio}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorInicio}</span>
			<Button onclick={iniciar} icon={RotateCcw}>Reintentar</Button>
		</div>
	{:else}
		<div class="filtros">
			<Field label="Trabajador">
				<select bind:value={idcolaborador} onchange={cargar} disabled={iniciando}>
					{#each personal as p}
						<option value={p.idcolaborador}>{p.nombres} {p.apellidos || ''}</option>
					{/each}
				</select>
			</Field>
			<Field label="Periodo">
				<select bind:value={periodo} onchange={cargar} disabled={iniciando}>
					{#each periodos as p}
						<option value={p.clave}>{p.etiqueta}</option>
					{/each}
				</select>
			</Field>
		</div>

		{#if error}
			<div class="error-carga ui-entra" role="alert">
				<span>{error}</span>
				<Button onclick={cargar} icon={RotateCcw}>Reintentar</Button>
			</div>
		{:else if !iniciando && !personal.length}
			<div class="vacio ui-entra">Esta sede todavía no tiene personal cargado en el módulo de asistencia.</div>
		{:else}
			<div class="grilla">
				<!-- el calendario -->
				<section class="tarjeta" aria-busy={cargando || iniciando}>
					{#if ficha && !cargando}
						<p class="kicker">Asistencia</p>
						<p class="titulo ui-aparece">{ficha.colaborador.nombres} · {ficha.periodo}</p>

						<div class="cal ui-aparece">
							{#each DIAS_CAB as d}
								<div class="cab-dia" aria-hidden="true">{d}</div>
							{/each}
							{#each Array(hueco) as _}
								<div></div>
							{/each}
							{#each ficha.dias as d (d.fecha)}
								<button type="button" class="dia e-{d.estado}" class:sel={elegido?.fecha === d.fecha}
									title={detalle(d)} aria-label="{d.dia}: {TITULO[d.estado] ?? d.estado}"
									aria-pressed={elegido?.fecha === d.fecha} onclick={() => (elegido = elegido?.fecha === d.fecha ? null : d)}>
									{d.dia}
								</button>
							{/each}
						</div>

						{#if elegido}
							<div class="detalle ui-entra" role="status">
								{#each detalle(elegido).split('\n') as linea, i}
									<p class:fuerte={i === 0}>{linea}</p>
								{/each}
							</div>
						{:else}
							<p class="pista">Toca un día para ver qué pasó.</p>
						{/if}

						<div class="leyenda">
							{#each enLeyenda as e}
								<span><span class="punto e-{e}"></span>{TITULO[e]}</span>
							{/each}
						</div>
					{:else if cargando || iniciando}
						<div class="ui-esqueleto" style="width: 40%; height: 18px"></div>
						<div class="cal" style="margin-top: 16px">
							{#each Array(35) as _}
								<div class="ui-esqueleto celda-esq"></div>
							{/each}
						</div>
					{/if}
				</section>

				<!-- los numeros -->
				<div class="lado">
					<div class="stats">
						<StatCard titulo="Días trabajados" valor={r ? r.trabajados : null} />
						<StatCard titulo="Días no trabajados" valor={r ? r.no_trabajados : null}
							tono={r?.no_trabajados ? 'aviso' : 'normal'} />
						<StatCard titulo={r?.tardanza_min ? `Tardanzas · ${r.tardanza_min} min` : 'Tardanzas'}
							valor={r ? r.tardanzas : null} tono={r?.tardanzas ? 'aviso' : 'normal'} />
						<StatCard titulo="Horas extra" valor={r ? horasTxt(r.sobretiempo_min) : null} />
					</div>

					{#if ficha && !cargando}
						<section class="tarjeta calculo ui-entra">
							<h2>Cálculo del mes</h2>
							{#if ficha.colaborador.sin_contrato}
								<p class="nota aviso">
									Sin contrato cargado: no se puede calcular cuánto vale su día,
									así que no hay descuentos ni pagos que mostrar.
								</p>
							{:else}
								<div class="linea">
									<span>Descuento por tardanzas</span>
									<span class="monto" class:ambar={ficha.calculo.desc_tardanza}>
										{ficha.calculo.desc_tardanza ? '- ' + soles(ficha.calculo.desc_tardanza) : '-'}
									</span>
								</div>
								<div class="linea">
									<span>Descuento por faltas</span>
									<span class="monto" class:rojo={ficha.calculo.desc_faltas}>
										{ficha.calculo.desc_faltas ? '- ' + soles(ficha.calculo.desc_faltas) : '-'}
									</span>
								</div>
								<div class="linea">
									<span>
										Pago de horas extra
										{#if ficha.resumen.sobretiempo_min && !ficha.calculo.sobretiempo_se_paga}
											<span class="chico">registradas, pero el pago no está activado</span>
										{/if}
									</span>
									<span class="monto" class:violeta={ficha.calculo.pago_sobretiempo}>
										{ficha.calculo.pago_sobretiempo ? '+ ' + soles(ficha.calculo.pago_sobretiempo) : '-'}
									</span>
								</div>

								<div class="total" class:listo={ficha.calculo.listo}>
									{#if ficha.calculo.listo}
										<CircleCheck size={18} aria-hidden="true" /> Listo para planilla
									{:else if ficha.en_curso}
										<Clock size={18} aria-hidden="true" /> El periodo no cerró
									{:else}
										<Clock size={18} aria-hidden="true" /> Falta resolver algo
									{/if}
								</div>
								{#if !ficha.calculo.listo && !ficha.en_curso}
									<p class="chico">
										Hay días con entrada y sin salida. No se sabe cuánto trabajó esos
										días, y eso hay que aclararlo antes de pagar.
									</p>
								{/if}
							{/if}
						</section>
					{/if}
				</div>
			</div>
		{/if}
	{/if}
</div>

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
	.bajada { margin: 6px 0 0; color: #4B5563; }

	.filtros {
		display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 280px)); gap: 12px 16px;
		padding: 16px; border: 1px solid #E5E7EB; border-radius: 12px; background: #fff;
	}
	.error-carga {
		display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
		padding: 16px; border: 1px solid #FECACA; border-radius: 12px; background: #FEF2F2; color: #991B1B;
	}
	.vacio { padding: 48px 16px; border: 1px solid #E5E7EB; border-radius: 12px; background: #fff; color: #4B5563; text-align: center; }

	.grilla { display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); }
	@media (min-width: 1024px) { .grilla { grid-template-columns: minmax(0, 1fr) 22rem; } }
	.tarjeta { padding: 20px; border: 1px solid #E5E7EB; border-radius: 12px; background: #fff; min-width: 0; }
	.kicker { margin: 0; font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #6B7280; }
	.titulo { margin: 2px 0 0; font-size: 18px; font-weight: 700; }

	.cal { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; margin-top: 16px; }
	.cab-dia { padding-bottom: 2px; text-align: center; font-size: 12px; font-weight: 600; color: #9CA3AF; }
	.dia {
		display: flex; align-items: center; justify-content: center; aspect-ratio: 1; min-width: 0;
		margin: 0; padding: 0; border: 1px solid transparent; border-radius: 10px; box-shadow: none;
		font: inherit; font-size: 14px; font-weight: 600; cursor: pointer;
		transition: transform var(--t-rapido) var(--ease), box-shadow var(--t-medio) var(--ease);
	}
	.dia:active { transform: scale(.94); }
	.dia:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
	.dia.sel { box-shadow: 0 0 0 2px #fff, 0 0 0 4px #111827; }
	.celda-esq { height: auto; aspect-ratio: 1; border-radius: 10px; }

	.e-ASISTIO { background: #10B981; color: #fff; }
	.e-TARDANZA { background: #F59E0B; color: #fff; }
	.e-FALTA { background: #EF4444; color: #fff; }
	.e-SIN_SALIDA { background: #FB923C; color: #fff; }
	.e-JUSTIFICADO { background: #0EA5E9; color: #fff; }
	.e-DESCANSO { background: #E5E7EB; color: #6B7280; }
	.e-PENDIENTE { background: #fff; color: #9CA3AF; border: 1px dashed #D1D5DB; }

	.detalle { margin-top: 14px; padding: 12px 14px; border-radius: 10px; background: #F9FAFB; }
	.detalle p { margin: 0; font-size: 13px; line-height: 1.6; color: #374151; }
	.detalle p.fuerte { font-weight: 600; color: #111827; }
	.pista { margin: 14px 0 0; font-size: 13px; color: #6B7280; }
	.leyenda {
		display: flex; flex-wrap: wrap; gap: 6px 16px; margin-top: 14px; padding-top: 12px;
		border-top: 1px solid #EEF0F3; font-size: 12px; color: #4B5563;
	}
	.leyenda > span { display: inline-flex; align-items: center; gap: 6px; }
	.punto { display: inline-block; width: 10px; height: 10px; border-radius: 50%; }

	.lado { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
	.stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
	.calculo h2 { margin: 0 0 8px; font-size: 15px; font-weight: 600; }
	.linea {
		display: flex; align-items: center; justify-content: space-between; gap: 12px;
		padding: 10px 0; border-bottom: 1px dashed #E5E7EB;
	}
	.monto { font-weight: 600; color: #9CA3AF; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.monto.ambar { color: #B45309; }
	.monto.rojo { color: #B91C1C; }
	.monto.violeta { color: #6D28D9; }
	.chico { display: block; margin: 4px 0 0; font-size: 12px; font-weight: 400; color: #6B7280; }
	.total { display: flex; align-items: center; gap: 8px; padding-top: 12px; font-weight: 600; color: #B45309; }
	.total.listo { color: #047857; }
	.nota { margin: 0; padding: 12px 14px; border-radius: 10px; font-size: 13px; line-height: 1.5; }
	.nota.aviso { background: #FFFBEB; color: #92400E; }
</style>
