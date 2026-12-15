<script lang="ts">
	// Centros de trabajo: los locales o sucursales de la empresa (tabla `sede`).
	// Mismos endpoints de siempre: GET sede/byListOrg, POST create-sucursal, PUT update-sucursal.
	import { onMount } from 'svelte';
	import { Plus, Pencil, RotateCcw, Search } from '@lucide/svelte';
	import { getData, postData, putData } from '$root/services/httpClient.services';
	import { getValueToken } from '$root/services/login.services';
	import Button from '$root/lib/ui/Button.svelte';
	import IconButton from '$root/lib/ui/IconButton.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Badge from '$root/lib/ui/Badge.svelte';
	import Drawer from '$root/lib/ui/Drawer.svelte';
	import DataTable from '$root/lib/ui/DataTable.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { filtrar } from '$root/lib/ui/tabla';
	import { textoEmpleados } from '../area/catalogo';
	import { formDeSede, payloadSede, esPrincipal, errorSede, type FormSede } from './sucursal';

	type Sede = Record<string, any>;

	let sedes: Sede[] = $state([]);
	let cargando = $state(true);
	let errorCarga = $state('');
	let pagina = $state(1);
	let q = $state('');

	const filas = $derived(filtrar(sedes, q, (s) => [s.nombre, s.razon_social, s.ciudad, s.ruc]));
	const columnas = [
		{ titulo: 'Local' },
		{ titulo: 'Ciudad' },
		{ titulo: 'Empleados' },
		{ titulo: 'Acciones', oculto: true, derecha: true, ancho: '72px' }
	];

	onMount(() => {
		cargar();
	});

	/** silencioso: recarga tras guardar sin tapar la lista con el esqueleto. Devuelve si pudo. */
	async function cargar(silencioso = false): Promise<boolean> {
		if (!silencioso) {
			cargando = true;
			errorCarga = '';
		}
		let ok = false;
		try {
			const r = await getData('sede', `byListOrg/${getValueToken('idorg')}`);
			if (!Array.isArray(r)) throw new Error();
			sedes = r;
			ok = true;
		} catch {
			if (!silencioso) errorCarga = 'No se pudo traer la lista de locales. Revisa tu conexión e intenta otra vez.';
		}
		cargando = false;
		return ok;
	}

	// ---------- crear y editar ----------
	let abierto = $state(false);
	let actual: Sede | null = $state(null);
	let form: FormSede = $state(formDeSede(null));
	let errorNombre = $state('');
	let errorGuardar = $state('');
	let guardando = $state(false);
	let resaltada: number | null = $state(null);
	let resalteN = $state(0);

	function abrir(s: Sede | null) {
		actual = s;
		form = formDeSede(s);
		errorNombre = '';
		errorGuardar = '';
		abierto = true;
	}

	async function guardar(e: SubmitEvent) {
		e.preventDefault();
		if (guardando) return;
		errorNombre = errorSede(form);
		if (errorNombre) return;
		guardando = true;
		errorGuardar = '';
		const payload = payloadSede(form, getValueToken('idsede_restobar'));
		const id = actual?.idsede ?? null;
		let ok = false;
		try {
			const r = id == null
				? await postData('sede', 'create-sucursal', payload)
				: await putData('sede', `update-sucursal/${id}`, payload);
			ok = r.status === 200;
		} catch {
			ok = false;
		}
		if (!ok) {
			errorGuardar = 'No se pudo guardar. Revisa tu conexión e intenta otra vez.';
			guardando = false;
			return;
		}

		// Guardado: se cierra ya, aunque falle la recarga, para que otro clic no lo duplique.
		abierto = false;
		guardando = false;
		if (await cargar(true)) {
			const fila = id == null ? sedes.find((s) => s.nombre === payload.nombre) : sedes.find((s) => s.idsede === id);
			if (fila) {
				q = '';
				resaltada = fila.idsede;
				resalteN++;
				pagina = Math.floor(sedes.indexOf(fila) / 10) + 1;
			}
			avisar('Cambios guardados');
		} else {
			avisar('Guardado, pero no se pudo actualizar la lista. Recarga la página.', 'error');
		}
	}
</script>

<div class="pagina">
	<header class="cab">
		<div>
			<p class="miga">Ajustes / Centros de trabajo</p>
			<h1>Centros de trabajo</h1>
			<p class="bajada">Tus locales o sucursales: dónde trabaja tu personal.</p>
		</div>
		<Button variante="primario" icon={Plus} onclick={() => abrir(null)} disabled={cargando || !!errorCarga}>
			Nuevo local
		</Button>
	</header>

	{#if errorCarga}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorCarga}</span>
			<Button onclick={() => cargar()} icon={RotateCcw}>Reintentar</Button>
		</div>
	{:else}
		<label class="buscar">
			<Search size={16} aria-hidden="true" />
			<input type="search" bind:value={q} oninput={() => (pagina = 1)} placeholder="Buscar por nombre, ciudad o RUC"
				aria-label="Buscar local" />
		</label>

		<DataTable etiqueta="Centros de trabajo" {filas} {columnas} clave={(s) => s.idsede} {cargando} bind:pagina
			{resaltada} {resalteN} por={10}>
			{#snippet fila(s)}
				<td>
					<div class="nom">
						{s.nombre || 'Sin nombre'}
						{#if esPrincipal(s)}<Badge tono="info">Principal</Badge>{/if}
					</div>
					<div class="sub">{[s.razon_social, s.ruc ? `RUC ${s.ruc}` : ''].filter(Boolean).join(' · ') || 'Sin razón social'}</div>
				</td>
				<td class="tenue">{s.ciudad || '-'}</td>
				<td class="tenue">{textoEmpleados(s.cantidad)}</td>
				<td>
					<div class="acciones">
						<IconButton label="Editar {s.nombre || 'local'}" icon={Pencil} onclick={() => abrir(s)} />
					</div>
				</td>
			{/snippet}
			{#snippet vacio()}
				{#if q.trim()}
					Nada coincide con "{q.trim()}". Prueba con la ciudad o el RUC.
				{:else}
					Todavía no hay locales. Agrega el primero con "Nuevo local".
				{/if}
			{/snippet}
		</DataTable>
	{/if}
</div>

<Drawer bind:abierto titulo={actual ? 'Editar local' : 'Nuevo local'} subtitulo={actual?.nombre || ''}
	bloqueado={guardando}>
	<form id="form-sede" class="form" onsubmit={guardar}>
		<h3>El local</h3>
		<Field label="Nombre" error={errorNombre}>
			<input bind:value={form.nombre} maxlength="150" placeholder="Por ejemplo: LOCAL CENTRO" autocomplete="off" class="mayus" />
		</Field>
		<Field label="Ciudad">
			<input bind:value={form.ciudad} maxlength="100" autocomplete="off" class="mayus" />
		</Field>
		<Field label="Dirección">
			<input bind:value={form.direccion} maxlength="100" autocomplete="off" class="mayus" />
		</Field>
		<Field label="Teléfono">
			<input bind:value={form.telefono} maxlength="50" inputmode="tel" autocomplete="off" />
		</Field>

		<h3>La empresa</h3>
		<Field label="RUC">
			<input bind:value={form.ruc} maxlength="15" inputmode="numeric" autocomplete="off" />
		</Field>
		<Field label="Razón social">
			<input bind:value={form.razon_social} maxlength="100" autocomplete="off" class="mayus" />
		</Field>
		<label class="check">
			<input type="checkbox" bind:checked={form.principal} />
			<span>
				<b>Es el principal</b>
				<span class="sub">Con esta razón social salen las boletas de pago.</span>
			</span>
		</label>

		{#if errorGuardar}<p class="err" role="alert">{errorGuardar}</p>{/if}
	</form>
	{#snippet pie()}
		<Button onclick={() => (abierto = false)} disabled={guardando}>Cancelar</Button>
		<Button variante="primario" type="submit" form="form-sede" cargando={guardando}>
			{guardando ? 'Guardando' : actual ? 'Guardar cambios' : 'Guardar'}
		</Button>
	{/snippet}
</Drawer>

<style>
	.pagina { display: flex; flex-direction: column; gap: 20px; font-size: 14px; color: #111827; }
	.cab { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.bajada { margin: 6px 0 0; font-size: 14px; line-height: 1.5; color: #4B5563; }
	.buscar {
		display: flex;
		align-items: center;
		gap: 8px;
		max-width: 420px;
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
	.nom { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-weight: 600; }
	.sub { display: block; font-size: 12px; font-weight: 400; color: #4B5563; }
	.tenue { color: #374151; }
	.acciones { display: flex; justify-content: flex-end; gap: 6px; }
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
	.form { display: flex; flex-direction: column; gap: 16px; }
	h3 { margin: 4px 0 -4px; font-size: 13px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #4B5563; }
	h3:not(:first-child) { margin-top: 12px; }
	.mayus { text-transform: uppercase; }
	.mayus::placeholder { text-transform: none; }
	.check {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		padding: 12px 14px;
		border: 1px solid #E5E7EB;
		border-radius: 10px;
		cursor: pointer;
		transition: border-color var(--t-medio) var(--ease), background-color var(--t-medio) var(--ease);
	}
	.check:has(input:checked) { border-color: var(--acento); background: var(--acento-suave); }
	.check input { width: 18px; height: 18px; margin: 1px 0 0; accent-color: var(--acento); }
	.err { margin: 0; color: #B91C1C; font-size: 13px; }
</style>
