<script lang="ts">
	// Quien ve que locales.
	//
	// Sin esta pantalla el permiso solo se cambia con SQL, y en la practica no
	// se cambia nunca: queda el default para siempre y la funcion no existe.
	//
	// Solo entra quien administra TODOS los locales. Sin ese candado, un
	// usuario limitado a su local se asciende solo y los alcances son
	// decorativos. El servidor lo verifica igual: esto es la puerta, no la
	// cerradura.
	import { onMount } from 'svelte';
	import { Pencil, RotateCcw, Search, Lock } from '@lucide/svelte';
	import { getData, putData } from '$root/services/httpClient.services';
	import Button from '$root/lib/ui/Button.svelte';
	import IconButton from '$root/lib/ui/IconButton.svelte';
	import Badge from '$root/lib/ui/Badge.svelte';
	import Avatar from '$root/lib/ui/Avatar.svelte';
	import Drawer from '$root/lib/ui/Drawer.svelte';
	import DataTable from '$root/lib/ui/DataTable.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { filtrar } from '$root/lib/ui/tabla';
	import {
		ALCANCES,
		resumenAcceso,
		elegidasDe,
		cuantasElegidas,
		payloadAlcance,
		errorAlcance,
		seQuitaAccesoTotal
	} from './usuarios';

	type Usuario = Record<string, any>;

	let usuarios: Usuario[] = $state([]);
	let sedes: Record<string, any>[] = $state([]);
	let yo = $state(0);
	let cargando = $state(true);
	let errorCarga = $state('');
	let sinPermiso = $state(false);
	let pagina = $state(1);
	let q = $state('');

	const filas = $derived(filtrar(usuarios, q, (u) => [u.nombres, u.usuario, u.cargo, u.sede_propia_nombre]));
	const columnas = [
		{ titulo: 'Usuario' },
		{ titulo: 'Su local' },
		{ titulo: 'Accede a' },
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
			const r = await getData('asistencia-rrhh', 'usuarios');
			if (!r?.success) {
				// 403: el usuario no administra todos los locales. No es un
				// error que haya que arreglar, es que esta pantalla no es suya.
				sinPermiso = true;
			} else {
				usuarios = r.datos.usuarios;
				sedes = r.datos.sedes;
				yo = r.datos.yo;
				ok = true;
			}
		} catch {
			if (!silencioso) errorCarga = 'No se pudo traer la lista de usuarios. Revisa tu conexión e intenta otra vez.';
		}
		cargando = false;
		return ok;
	}

	// ---------- cambiar acceso ----------
	let abierto = $state(false);
	let editando: Usuario | null = $state(null);
	let alcance = $state('SEDE');
	let elegidas: Record<number, boolean> = $state({});
	let guardando = $state(false);
	let errorEdit = $state('');
	let resaltada: number | null = $state(null);
	let resalteN = $state(0);

	const nElegidas = $derived(cuantasElegidas(elegidas));
	const bloqueoPropio = $derived(seQuitaAccesoTotal(editando as any, yo, alcance));

	function abrir(u: Usuario) {
		editando = u;
		alcance = u.alcance;
		elegidas = elegidasDe(u);
		errorEdit = '';
		abierto = true;
	}

	async function guardar(e: SubmitEvent) {
		e.preventDefault();
		if (guardando || !editando || bloqueoPropio) return;
		errorEdit = errorAlcance(alcance, elegidas);
		if (errorEdit) return;

		guardando = true;
		const u = editando;
		let r: any = null;
		try {
			const resp = await putData('asistencia-rrhh', `usuarios/${u.idusuario}/alcance`,
				payloadAlcance(alcance, sedes as any, elegidas));
			r = await resp.json();
		} catch {
			r = null;
		}
		if (!r?.success) {
			// El servidor explica por que no (p. ej. sin permiso); si no hubo respuesta, es la conexion.
			errorEdit = r?.error || 'No se pudo guardar. Revisa tu conexión e intenta otra vez.';
			guardando = false;
			return;
		}

		abierto = false;
		guardando = false;
		if (await cargar(true)) {
			resaltada = u.idusuario;
			resalteN++;
			avisar(`Acceso de ${u.nombres} actualizado`);
		} else {
			avisar('Guardado, pero no se pudo actualizar la lista. Recarga la página.', 'error');
		}
	}
</script>

<div class="pagina">
	<header class="cab">
		<div>
			<p class="miga">Ajustes / Usuarios</p>
			<h1>Usuarios y accesos</h1>
			<p class="bajada">Qué locales ve y edita cada persona en Recursos Humanos.</p>
		</div>
	</header>

	{#if sinPermiso}
		<div class="sin-permiso ui-entra">
			<Lock size={20} aria-hidden="true" />
			<div>
				<p class="fuerte">Esta pantalla es para quien administra todos los locales.</p>
				<p>Si necesitas cambiar los accesos de alguien, pídeselo a quien lleva Recursos Humanos.</p>
			</div>
		</div>
	{:else if errorCarga}
		<div class="error-carga ui-entra" role="alert">
			<span>{errorCarga}</span>
			<Button onclick={() => cargar()} icon={RotateCcw}>Reintentar</Button>
		</div>
	{:else}
		<label class="buscar">
			<Search size={16} aria-hidden="true" />
			<input type="search" bind:value={q} oninput={() => (pagina = 1)} placeholder="Buscar por nombre o usuario"
				aria-label="Buscar usuario" />
		</label>

		<DataTable etiqueta="Usuarios" {filas} {columnas} clave={(u) => u.idusuario} {cargando} bind:pagina
			{resaltada} {resalteN} por={10}>
			{#snippet fila(u)}
				<td>
					<div class="persona">
						<Avatar nombre={u.nombres || u.usuario || ''} />
						<div>
							<div class="nom">
								{u.nombres}
								{#if u.idusuario === yo}<Badge tono="info">Tú</Badge>{/if}
							</div>
							<div class="sub">{u.usuario}{u.cargo ? ` · ${u.cargo}` : ''}</div>
						</div>
					</div>
				</td>
				<td class="tenue">{u.sede_propia_nombre || '-'}</td>
				<td>
					{#if u.alcance === 'EMPRESA'}
						<Badge tono="exito">Todos los locales</Badge>
					{:else}
						<span class="tenue">{resumenAcceso(u)}</span>
					{/if}
				</td>
				<td>
					<div class="acciones">
						<IconButton label="Cambiar acceso de {u.nombres}" icon={Pencil} onclick={() => abrir(u)} />
					</div>
				</td>
			{/snippet}
			{#snippet vacio()}
				{#if q.trim()}
					Nadie coincide con "{q.trim()}".
				{:else}
					No hay usuarios todavía.
				{/if}
			{/snippet}
		</DataTable>

		<p class="pie-nota">
			Los usuarios se crean solos la primera vez que alguien entra desde el POS, y empiezan viendo
			<strong>solo su local</strong>. Darles acceso a más locales se decide aquí.
		</p>
	{/if}
</div>

<Drawer bind:abierto titulo="Cambiar acceso" bloqueado={guardando}
	subtitulo={editando ? `Su local es ${editando.sede_propia_nombre || 'el que tenga asignado'}` : ''}>
	{#snippet cabecera()}
		{#if editando}<Avatar nombre={editando.nombres || editando.usuario || ''} size={44} />{/if}
	{/snippet}
	<form id="form-acceso" class="form" onsubmit={guardar}>
		<fieldset class="opciones">
			<legend>¿Qué locales puede ver{editando ? ` ${editando.nombres}` : ''}?</legend>
			{#each ALCANCES as a (a.v)}
				<label class="opcion" class:elegida={alcance === a.v}>
					<input type="radio" name="alcance" bind:group={alcance} value={a.v} />
					<span>
						<b>{a.t}</b>
						<span class="sub">{a.d}</span>
					</span>
				</label>
			{/each}
		</fieldset>

		{#if alcance === 'ASIGNADAS'}
			<div class="locales ui-entra">
				<p class="titulo-locales">Locales ({nElegidas} elegido{nElegidas === 1 ? '' : 's'})</p>
				{#each sedes as s (s.idsede)}
					<label class="local">
						<input type="checkbox" bind:checked={elegidas[s.idsede]} />
						<span class="nombre-local">
							{s.nombre}
							{#if editando && s.idsede === editando.sede_propia}<span class="sub">(su local)</span>{/if}
						</span>
						<span class="sub">{s.personal} persona{Number(s.personal) === 1 ? '' : 's'}</span>
					</label>
				{/each}
				<p class="sub">
					Su propio local se incluye siempre, aunque no lo marques: así nadie se queda sin acceso al
					local donde trabaja por un olvido.
				</p>
			</div>
		{/if}

		{#if bloqueoPropio}
			<p class="aviso ui-entra">
				No puedes quitarte a ti mismo el acceso a todos los locales: si eres el único que lo tiene, nadie
				podría devolvértelo desde aquí.
			</p>
		{/if}

		{#if errorEdit}<p class="err" role="alert">{errorEdit}</p>{/if}
	</form>
	{#snippet pie()}
		<Button onclick={() => (abierto = false)} disabled={guardando}>Cancelar</Button>
		<Button variante="primario" type="submit" form="form-acceso" cargando={guardando} disabled={bloqueoPropio}>
			{guardando ? 'Guardando' : 'Guardar'}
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
	.persona { display: flex; align-items: center; gap: 12px; }
	.nom { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-weight: 600; }
	.sub { display: block; font-size: 12px; font-weight: 400; color: #4B5563; }
	.tenue { color: #374151; }
	.acciones { display: flex; justify-content: flex-end; gap: 6px; }
	.pie-nota { margin: 0; font-size: 13px; line-height: 1.5; color: #4B5563; }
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
	.sin-permiso {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding: 20px;
		border: 1px solid #E5E7EB;
		border-radius: 12px;
		background: #fff;
		color: #4B5563;
	}
	.sin-permiso p { margin: 0; font-size: 13px; line-height: 1.5; }
	.sin-permiso .fuerte { margin-bottom: 4px; font-size: 14px; font-weight: 600; color: #111827; }

	.form { display: flex; flex-direction: column; gap: 16px; }
	.opciones { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; border: 0; }
	legend { margin-bottom: 8px; padding: 0; font-size: 14px; font-weight: 500; color: #111827; }
	.opcion {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		padding: 12px 14px;
		border: 1px solid #E5E7EB;
		border-radius: 10px;
		cursor: pointer;
		transition: border-color var(--t-medio) var(--ease), background-color var(--t-medio) var(--ease);
	}
	.opcion:hover { border-color: #9CA3AF; }
	.opcion.elegida { border-color: var(--acento); background: var(--acento-suave); }
	.opcion input, .local input { width: 18px; height: 18px; margin: 1px 0 0; flex: 0 0 auto; accent-color: var(--acento); }
	.locales { padding: 12px 14px; border: 1px solid #E5E7EB; border-radius: 10px; }
	.titulo-locales { margin: 0 0 6px; font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #4B5563; }
	.local { display: flex; align-items: center; gap: 10px; min-height: 40px; border-bottom: 1px solid #F3F4F6; cursor: pointer; }
	.local:last-of-type { border-bottom: 0; }
	.nombre-local { flex: 1; min-width: 0; }
	.nombre-local .sub { display: inline; margin-left: 4px; }
	.locales > .sub { margin-top: 8px; line-height: 1.5; }
	.aviso { margin: 0; padding: 12px 14px; border: 1px solid #FDE68A; border-radius: 10px; background: #FFFBEB; color: #92400E; font-size: 13px; line-height: 1.5; }
	.err { margin: 0; color: #B91C1C; font-size: 13px; }
</style>
