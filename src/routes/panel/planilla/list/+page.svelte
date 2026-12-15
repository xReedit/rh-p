<script lang="ts">
	// Planilla del periodo (diseño A): quienes tienen contrato vigente y cuanto cobran.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { FileSpreadsheet, ReceiptText, RotateCcw, Search, Settings } from '@lucide/svelte';
	import { getData } from '$root/services/httpClient.services';
	import { getValueToken } from '$root/services/login.services';
	import { exportTableToExcel } from '$root/services/utils';
	import Button from '$root/lib/ui/Button.svelte';
	import IconButton from '$root/lib/ui/IconButton.svelte';
	import Avatar from '$root/lib/ui/Avatar.svelte';
	import StatCard from '$root/lib/ui/StatCard.svelte';
	import DataTable from '$root/lib/ui/DataTable.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { filtrar } from '$root/lib/ui/tabla';
	import { soles, porUnidad } from '../montos';
	import { CLAVE_PERIODO, periodoPorDefecto, periodoValido, cocinar, resumen } from './planilla';

	type Fila = Record<string, any>;

	let filas: Fila[] = $state([]);
	let cargando = $state(true);
	let errorCarga = $state('');
	let periodo = $state('');
	let q = $state('');
	let pagina = $state(1);
	let version = $state(0);
	let descargando = $state(false);

	const nombre = (c: Fila) => `${c.nombres || ''} ${c.apellidos || ''}`.trim();
	const lugar = (c: Fila) => [c.nom_sede, c.ciudad_sede].filter(Boolean).join(' · ');

	const stats = $derived(cargando || errorCarga ? null : resumen(filas));
	const visibles = $derived(filtrar(filas, q, (c) => [nombre(c), c.rol, lugar(c)]));
	const columnas = [
		{ titulo: 'Empleado' },
		{ titulo: 'Lugar de trabajo' },
		{ titulo: 'Sueldo base', derecha: true },
		{ titulo: 'Ingresos', derecha: true },
		{ titulo: 'Descuentos', derecha: true },
		{ titulo: 'Aportes', derecha: true },
		{ titulo: 'Neto a pagar', derecha: true },
		{ titulo: 'Boleta', oculto: true, derecha: true, ancho: '64px' }
	];

	onMount(() => {
		const guardado = localStorage.getItem(CLAVE_PERIODO);
		periodo = periodoValido(guardado) ? String(guardado) : periodoPorDefecto(new Date());
		localStorage.setItem(CLAVE_PERIODO, periodo);
		cargar();
	});

	// Si se cambia de periodo mientras carga otro, gana el ultimo pedido.
	let pedido = 0;
	async function cargar() {
		if (!periodoValido(periodo)) return;
		const n = ++pedido;
		cargando = true;
		errorCarga = '';
		try {
			const r = await getData('planilla', `byIdorg/${getValueToken('idorg')}/${periodo}-01`);
			if (!Array.isArray(r)) throw new Error();
			if (n !== pedido) return;
			filas = cocinar(r).map((f, i) => ({ ...f, _k: i }));
			pagina = 1;
			version++;
		} catch {
			if (n === pedido) errorCarga = 'No se pudo traer la planilla. Revisa tu conexión e inténtalo otra vez.';
		}
		if (n === pedido) cargando = false;
	}

	function cambiarPeriodo() {
		if (!periodoValido(periodo)) return;
		localStorage.setItem(CLAVE_PERIODO, periodo);
		cargar();
	}

	function verBoleta(c: Fila) {
		goto(`/panel/planilla/boleta-pago?id=${c.idcolaborador}&periodo=${periodo}`);
	}

	async function descargar() {
		descargando = true;
		try {
			await exportTableToExcel('tabla-planilla-excel', `planilla-${periodo}`);
		} catch {
			avisar('No se pudo armar el Excel. Inténtalo otra vez.', 'error');
		}
		descargando = false;
	}
</script>

<div class="pagina">
	<header class="cab">
		<div>
			<p class="miga">Pagos / Planilla</p>
			<h1>Planilla</h1>
			<p class="bajada">Quienes tienen contrato vigente en el periodo y cuánto cobran.</p>
		</div>
		<div class="acciones-cab">
			<Button icon={Settings} href="/panel/planilla/configuracion">Configuración</Button>
			<Button icon={FileSpreadsheet} cargando={descargando} disabled={cargando || !!errorCarga || filas.length === 0}
				onclick={descargar}>Descargar Excel</Button>
		</div>
	</header>

	<section class="stats" aria-label="Resumen del periodo">
		<StatCard titulo="Suma de sueldos base" valor={stats ? soles(stats.sueldos) : null} />
		<StatCard titulo="Total pagado (cerrado)" valor={stats ? soles(stats.pagado) : null} />
		<StatCard titulo="Mujeres" valor={stats?.mujeres ?? null} />
		<StatCard titulo="Varones" valor={stats?.varones ?? null} />
	</section>

	<div class="herramientas">
		<label class="periodo">
			<span>Periodo</span>
			<input type="month" bind:value={periodo} onchange={cambiarPeriodo} aria-label="Periodo de la planilla" />
		</label>
		<label class="buscar">
			<Search size={16} aria-hidden="true" />
			<input type="search" bind:value={q} oninput={() => (pagina = 1)} placeholder="Buscar por nombre, cargo o local"
				aria-label="Buscar en la planilla" />
		</label>
	</div>

	{#if errorCarga}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorCarga}</span>
			<Button onclick={cargar} icon={RotateCcw}>Reintentar</Button>
		</div>
	{:else}
		<DataTable etiqueta="Planilla del periodo" filas={visibles} {columnas} clave={(c) => c._k} {cargando} {version}
			bind:pagina por={10}>
			{#snippet fila(c)}
				<td>
					<div class="persona">
						<Avatar nombre={nombre(c)} />
						<div>
							<div class="nom">{nombre(c)}</div>
							<div class="sub">{c.rol || '-'}</div>
						</div>
					</div>
				</td>
				<td class="tenue">
					{c.nom_sede || '-'}
					{#if c.ciudad_sede}<div class="sub">{c.ciudad_sede}</div>{/if}
				</td>
				<td class="num">
					{soles(c.importe_remuneracion)}
					{#if porUnidad(c.unidad_remuneracion)}<div class="sub">{porUnidad(c.unidad_remuneracion)}</div>{/if}
				</td>
				<td class="num ingreso">{soles(c.total_ingresos)}</td>
				<td class="num" class:descuento={c.total_descuentos > 0}>{c.total_descuentos > 0 ? soles(c.total_descuentos) : '-'}</td>
				<td class="num" class:aporte={c.total_aportes > 0}>{c.total_aportes > 0 ? soles(c.total_aportes) : '-'}</td>
				<td class="num neto">{soles(c.neto_pagar)}</td>
				<td>
					<div class="acciones">
						<IconButton label="Boleta de pago de {nombre(c)}" icon={ReceiptText} onclick={() => verBoleta(c)} />
					</div>
				</td>
			{/snippet}
			{#snippet vacio()}
				{#if q.trim()}
					Nadie coincide con "{q.trim()}". Prueba solo con el apellido.
				{:else}
					Nadie tiene contrato vigente en este periodo. Revisa el periodo o carga el contrato en la ficha del empleado.
				{/if}
			{/snippet}
		</DataTable>
	{/if}
</div>

<!-- Para el Excel: todas las filas (no solo la pagina) y numeros sin formato. -->
<table id="tabla-planilla-excel" style="display: none;">
	<thead>
		<tr>
			<th>Lugar de trabajo</th>
			<th>Ciudad</th>
			<th>Nombres</th>
			<th>Cargo</th>
			<th>Sueldo base</th>
			<th>Unidad de pago</th>
			<th>Ingresos</th>
			<th>Descuentos</th>
			<th>Aportes</th>
			<th>Neto a pagar</th>
		</tr>
	</thead>
	<tbody>
		{#each filas as c (c._k)}
			<tr>
				<td>{c.nom_sede}</td>
				<td>{c.ciudad_sede}</td>
				<td>{nombre(c)}</td>
				<td>{c.rol}</td>
				<td>{c.importe_remuneracion}</td>
				<td>{c.unidad_remuneracion ?? ''}</td>
				<td>{c.total_ingresos}</td>
				<td>{c.total_descuentos > 0 ? c.total_descuentos : ''}</td>
				<td>{c.total_aportes > 0 ? c.total_aportes : ''}</td>
				<td>{c.neto_pagar}</td>
			</tr>
		{/each}
	</tbody>
</table>

<style>
	.pagina { display: flex; flex-direction: column; gap: 20px; font-size: 14px; color: #111827; }
	.cab { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.bajada { margin: 4px 0 0; font-size: 14px; color: #4B5563; }
	.acciones-cab { display: flex; flex-wrap: wrap; gap: 8px; }
	.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
	.herramientas { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
	.periodo, .buscar {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 42px;
		padding: 0 12px;
		border: 1px solid #D1D5DB;
		border-radius: 10px;
		background: #fff;
		color: #6B7280;
		box-sizing: border-box;
		transition: border-color var(--t-medio) var(--ease), box-shadow var(--t-medio) var(--ease);
	}
	.periodo { flex: 0 1 auto; }
	.periodo span { font-size: 13px; font-weight: 600; color: #4B5563; }
	.buscar { flex: 1 1 260px; }
	.periodo:focus-within, .buscar:focus-within { border-color: var(--acento); box-shadow: 0 0 0 3px rgb(37 99 235 / .15); }
	.periodo input, .buscar input {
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
	.persona { display: flex; align-items: center; gap: 12px; }
	.nom { font-weight: 600; }
	.sub { font-size: 12px; color: #4B5563; }
	.tenue { color: #374151; }
	.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
	.ingreso { color: #047857; font-weight: 600; }
	.descuento { color: #B91C1C; font-weight: 600; }
	.aporte { color: #1D4ED8; font-weight: 600; }
	.neto { font-weight: 700; }
	.acciones { display: flex; justify-content: flex-end; }
	.error-carga {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 16px;
		border: 1px solid #FECACA;
		border-radius: 12px;
		background: #FEF2F2;
		color: #991B1B;
	}
	@media (max-width: 480px) {
		.periodo { flex: 1 1 100%; }
	}
</style>
