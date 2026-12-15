<script lang="ts">
	// Cuanto cuesta el personal (diseño A).
	//
	// QUE MUESTRA Y QUE NO
	// El COSTO, no las ventas. Comparar costo contra venta es una pregunta de
	// negocio y vive en el dashboard. Aqui vive la pregunta de Recursos Humanos:
	// cuanto cuesta, quien cuesta, y de donde sale ese numero.
	//
	// POR QUE NO ES LO MISMO QUE LA PLANILLA
	// La planilla dice lo que va a COBRAR cada uno. El costo dice lo que SALE
	// del negocio, que es mas: el aporte a EsSalud lo paga la empresa y no se
	// le descuenta a nadie, pero es plata que se va igual.
	//
	// El calculo lo hace el mismo motor que la boleta. Si alguna vez estos
	// numeros no cuadran con la planilla, es un error, no dos criterios.
	import { onMount } from 'svelte';
	import { Calculator, RotateCcw, Search } from '@lucide/svelte';
	import { getData, postDataJSON } from '$root/services/httpClient.services';
	import Button from '$root/lib/ui/Button.svelte';
	import StatCard from '$root/lib/ui/StatCard.svelte';
	import DataTable from '$root/lib/ui/DataTable.svelte';
	import Avatar from '$root/lib/ui/Avatar.svelte';
	import { filtrar } from '$root/lib/ui/tabla';
	import { soles } from '../montos';
	import { pct, conClave } from './costo';

	type Fila = Record<string, any>;

	let cargandoPeriodos = $state(true);
	let errorPeriodos = $state('');
	let periodo = $state('');
	let periodos: Fila[] = $state([]);

	let costo: Fila | null = $state(null);
	let personas: Fila[] = $state([]);
	let calculando = $state(false);
	let error = $state('');
	let q = $state('');
	let pagina = $state(1);
	let version = $state(0);

	const filas = $derived(filtrar(personas, q, (p) => [p.nombres, p.area]));
	const columnas = [
		{ titulo: 'Colaborador' },
		{ titulo: 'Área' },
		{ titulo: 'Sueldo del periodo', derecha: true },
		{ titulo: 'Recargos', derecha: true },
		{ titulo: 'Descuentos', derecha: true },
		{ titulo: 'Cobra', derecha: true },
		{ titulo: 'Aportes', derecha: true },
		{ titulo: 'Cuesta', derecha: true }
	];

	onMount(async () => {
		await cargarPeriodos();
		if (periodo) await calcular();
	});

	async function cargarPeriodos() {
		cargandoPeriodos = true;
		errorPeriodos = '';
		try {
			const r = await getData('asistencia-rrhh', 'planilla/configuracion');
			if (!r?.success) throw new Error(r?.error || '');
			periodos = r.datos.periodos || [];
			periodo = periodos.length ? periodos[0].clave : '';
		} catch (e: any) {
			errorPeriodos = e?.message || 'No se pudieron traer los periodos. Revisa tu conexión e inténtalo otra vez.';
		}
		cargandoPeriodos = false;
	}

	async function reintentarTodo() {
		await cargarPeriodos();
		if (periodo) await calcular();
	}

	async function calcular() {
		if (!periodo || calculando) return;
		calculando = true;
		error = '';
		try {
			const r = await postDataJSON('asistencia-rrhh', 'planilla/costo', { periodo });
			if (!r?.success) throw new Error(r?.error || '');
			costo = r.datos;
			personas = conClave(r.datos.personas ?? []);
			pagina = 1;
			version++;
		} catch (e: any) {
			error = e?.message || 'No se pudo calcular el costo. Revisa tu conexión e inténtalo otra vez.';
			costo = null;
			personas = [];
		}
		calculando = false;
	}

	const t = $derived(costo?.totales ?? null);
	const listo = $derived(!!costo && !calculando);
</script>

<svelte:head><title>Costo de personal</title></svelte:head>

<div class="pagina">
	<header class="cab">
		<div>
			<p class="miga">Pagos / Costo laboral</p>
			<h1>Costo de personal</h1>
			<p class="bajada">Lo que le sale al negocio: sueldos, recargos y aportes, menos los descuentos.</p>
		</div>
	</header>

	{#if errorPeriodos}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorPeriodos}</span>
			<Button onclick={reintentarTodo} icon={RotateCcw}>Reintentar</Button>
		</div>
	{:else}
		<div class="herramientas">
			<label class="periodo">
				<span>Periodo</span>
				{#if cargandoPeriodos}
					<span class="ui-esqueleto" style="width: 140px"></span>
				{:else}
					<select bind:value={periodo} onchange={calcular} disabled={calculando} aria-label="Periodo">
						{#each periodos as p (p.clave)}
							<option value={p.clave}>{p.etiqueta}{p.en_curso ? ' (en curso)' : ''}</option>
						{/each}
					</select>
				{/if}
			</label>
			<Button icon={Calculator} cargando={calculando} disabled={cargandoPeriodos || !periodo} onclick={calcular}>
				{calculando ? 'Calculando' : 'Volver a calcular'}
			</Button>
		</div>

		{#if !cargandoPeriodos && periodos.length === 0}
			<p class="nota">Todavía no hay periodos para calcular. Revisa la <a href="/panel/planilla/configuracion">configuración de planilla</a>.</p>
		{/if}

		{#if error}
			<div class="error-carga ui-entra" role="alert">
				<span>{error}</span>
				<Button onclick={calcular} icon={RotateCcw} cargando={calculando}>Reintentar</Button>
			</div>
		{/if}

		{#if listo && costo?.en_curso}
			<p class="nota aviso ui-entra">Este periodo todavía no termina: los números se siguen moviendo hasta que cierre.</p>
		{/if}
		{#if listo && t?.sin_contrato > 0}
			<p class="nota aviso ui-entra">
				<b>{t.sin_contrato} {t.sin_contrato === 1 ? 'persona' : 'personas'} sin contrato cargado</b> no
				{t.sin_contrato === 1 ? 'suma' : 'suman'} al costo. El total es menor que el real hasta que se cargue su contrato
				en la ficha del empleado.
			</p>
		{/if}

		{#if !error && (calculando || costo || cargandoPeriodos)}
			<!-- El numero grande primero, y debajo de que esta hecho: un total que
			     no se puede descomponer no se puede discutir con el contador. -->
			<section class="total" aria-label="Costo total del periodo">
				<p class="tit">Costo total del periodo</p>
				{#if listo && t}
					<p class="grande ui-aparece">{soles(t.costo)}</p>
					<p class="det">{costo?.periodo} · {t.personal} {t.personal === 1 ? 'persona' : 'personas'}</p>
				{:else}
					<span class="ui-esqueleto" style="display: block; width: 200px; height: 34px; margin-top: 8px"></span>
				{/if}
			</section>

			<section class="stats" aria-label="De qué está hecho">
				<StatCard titulo="Sueldos" valor={listo && t ? soles(t.sueldos) : null} />
				<StatCard titulo="Recargos" valor={listo && t ? `+ ${soles(t.recargos)}` : null} />
				<StatCard titulo="Descuentos" valor={listo && t ? `- ${soles(t.descuentos)}` : null} />
				<StatCard titulo={listo && costo?.pct_aportes ? `Aportes (${costo.pct_aportes}%)` : 'Aportes'}
					valor={listo && t ? (costo?.pct_aportes ? `+ ${soles(t.aportes)}` : '-') : null} />
			</section>

			{#if listo && !costo?.pct_aportes}
				<p class="pista">
					Sin aporte a EsSalud activado: el costo es solo lo que cobran.
					Se enciende en <a href="/panel/planilla/configuracion">configuración de planilla</a>.
				</p>
			{/if}

			<!-- Por area: es sobre esto que se decide, no sobre el total -->
			{#if listo && costo?.por_area?.length > 1}
				<section class="areas ui-entra" aria-label="En qué se va">
					<h2>En qué se va</h2>
					{#each costo?.por_area ?? [] as a}
						<div class="area">
							<div class="area-fila">
								<span>{a.area} <small>({a.personas})</small></span>
								<span class="num">{soles(a.costo)} <small>{pct(a.costo, t?.costo ?? 0)}%</small></span>
							</div>
							<div class="barra" aria-hidden="true">
								<span style="transform: scaleX({pct(a.costo, t?.costo ?? 0) / 100})"></span>
							</div>
						</div>
					{/each}
				</section>
			{/if}

			<div class="herramientas">
				<label class="buscar">
					<Search size={16} aria-hidden="true" />
					<input type="search" bind:value={q} oninput={() => (pagina = 1)} placeholder="Buscar por nombre o área"
						aria-label="Buscar persona" />
				</label>
			</div>

			<DataTable etiqueta="Costo por persona" {filas} {columnas} clave={(p) => p._k} cargando={!listo} {version}
				bind:pagina por={10}>
				{#snippet fila(p)}
					<td>
						<div class="persona">
							<Avatar nombre={p.nombres || '?'} />
							<div>
								<div class="nom">{p.nombres}</div>
								{#if p.sin_contrato}<div class="sub aviso-txt">sin contrato cargado</div>{/if}
							</div>
						</div>
					</td>
					<td class="tenue">{p.area || '-'}</td>
					<td class="num">{soles(p.sueldo_periodo)}</td>
					<td class="num" class:recargo={p.recargos} class:cero={!p.recargos}>{p.recargos ? '+ ' + soles(p.recargos) : '-'}</td>
					<td class="num" class:descuento={p.descuentos} class:cero={!p.descuentos}>{p.descuentos ? '- ' + soles(p.descuentos) : '-'}</td>
					<td class="num">{soles(p.remuneracion)}</td>
					<td class="num" class:cero={!p.aportes}>{p.aportes ? soles(p.aportes) : '-'}</td>
					<td class="num fuerte">{soles(p.costo)}</td>
				{/snippet}
				{#snippet vacio()}
					{#if q.trim()}
						Nadie coincide con "{q.trim()}".
					{:else}
						No hay personal en este periodo.
					{/if}
				{/snippet}
			</DataTable>

			<p class="pista">
				<b>Cobra</b> es lo que recibe la persona. <b>Cuesta</b> le suma lo que además paga la empresa por ella.
				Es la misma cuenta de la boleta: si algo no cuadra con la planilla, avísanos, porque debería.
			</p>
		{/if}
	{/if}
</div>

<style>
	.pagina { display: flex; flex-direction: column; gap: 16px; font-size: 14px; color: #111827; }
	.cab { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.bajada { margin: 4px 0 0; color: #4B5563; }

	.herramientas { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
	.periodo, .buscar {
		display: flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 12px; box-sizing: border-box;
		border: 1px solid #D1D5DB; border-radius: 10px; background: #fff; color: #6B7280;
		transition: border-color var(--t-medio) var(--ease), box-shadow var(--t-medio) var(--ease);
	}
	.periodo span:first-child { font-size: 13px; font-weight: 600; color: #4B5563; }
	.buscar { flex: 1 1 260px; }
	.periodo:focus-within, .buscar:focus-within { border-color: var(--acento); box-shadow: 0 0 0 3px rgb(37 99 235 / .15); }
	.periodo select, .buscar input {
		flex: 1; min-width: 0; margin: 0; padding: 0; border: 0; outline: 0; box-shadow: none;
		background: transparent; color: #111827; font: inherit;
	}

	.error-carga {
		display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
		padding: 16px; border: 1px solid #FECACA; border-radius: 12px; background: #FEF2F2; color: #991B1B;
	}
	.nota { margin: 0; padding: 12px 14px; border-radius: 10px; background: #F9FAFB; color: #374151; font-size: 13px; line-height: 1.5; }
	.nota.aviso { background: #FFFBEB; color: #78350F; }
	.nota a, .pista a { color: var(--acento); font-weight: 600; }

	.total { padding: 20px; border: 1px solid #E5E7EB; border-radius: 12px; background: #fff; }
	.tit { margin: 0; font-size: 13px; color: #4B5563; }
	.grande { margin: 6px 0 0; font-size: 32px; font-weight: 700; letter-spacing: -.01em; font-variant-numeric: tabular-nums; }
	.det { margin: 4px 0 0; font-size: 13px; color: #4B5563; }
	.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
	.pista { margin: 0; font-size: 13px; line-height: 1.5; color: #4B5563; }

	.areas { display: flex; flex-direction: column; gap: 12px; padding: 18px 20px; border: 1px solid #E5E7EB; border-radius: 12px; background: #fff; }
	h2 { margin: 0; font-size: 15px; font-weight: 600; }
	.area-fila { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; }
	.area small { font-size: 12px; color: #4B5563; }
	.barra { height: 6px; margin-top: 6px; border-radius: 999px; background: #F3F4F6; overflow: hidden; }
	/* La barra crece con transform (no con width): no mueve el resto de la pagina */
	.barra span {
		display: block; height: 100%; border-radius: 999px; background: var(--acento);
		transform-origin: left; transition: transform var(--t-lento) var(--ease);
	}

	.persona { display: flex; align-items: center; gap: 12px; }
	.nom { font-weight: 600; }
	.sub { font-size: 12px; color: #4B5563; }
	.aviso-txt { color: #B45309; }
	.tenue { color: #374151; }
	.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
	.recargo { color: #1D4ED8; }
	.descuento { color: #B91C1C; }
	.cero { color: #9CA3AF; }
	.fuerte { font-weight: 700; }

	@media (max-width: 480px) {
		.periodo { flex: 1 1 100%; }
		.grande { font-size: 26px; }
	}
</style>
