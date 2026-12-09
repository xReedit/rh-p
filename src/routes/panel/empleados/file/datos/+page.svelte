<script lang="ts">
	// Datos personales del empleado (diseño A). La persona la trae el marco (ficha.persona).
	import { Save } from '@lucide/svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import Button from '$root/lib/ui/Button.svelte';
	import Field from '$root/lib/ui/Field.svelte';
	import Seccion from '$root/lib/ui/Seccion.svelte';
	import { avisar } from '$root/lib/ui/toast.svelte';
	import { postDataJSON, putData } from '$root/services/httpClient.services';
	import { ficha } from '../ficha.svelte';
	import { payloadDatos, aFechaInput } from '../ficha';

	const VACIO = {
		nombres: '', apellidos: '', dni: '', telefono: '', sexo: '', profesion: '', f_nac: '',
		direccion: '', ciudad: '', provincia: '', cuenta: '', nom_banco: '', f_ingreso: '', correo: ''
	};

	const id = $derived(page.url.searchParams.get('id') || '');
	let form = $state<Record<string, string>>({ ...VACIO });
	let guardando = $state(false);
	let error = $state('');

	// Se llena una vez por persona (no pisa lo que se esta escribiendo).
	let llenoDe = '';
	$effect(() => {
		const p = ficha.persona;
		const clave = p ? String(p.idcolaborador) : id ? '' : 'nuevo';
		if (!clave || clave === llenoDe) return;
		llenoDe = clave;
		form = p
			? { ...VACIO, ...Object.fromEntries(Object.keys(VACIO).map((k) => [k, String(p[k] ?? '')])),
				f_nac: aFechaInput(p.f_nac), f_ingreso: aFechaInput(p.f_ingreso) }
			: { ...VACIO };
	});

	const cargando = $derived(!!id && !ficha.persona);

	async function guardar(e: SubmitEvent) {
		e.preventDefault();
		if (guardando) return;
		guardando = true;
		error = '';
		const datos = payloadDatos(form);
		try {
			if (id) {
				const r = await putData('colaborador', `update/${id}`, datos);
				if (r?.status !== 200) throw new Error(String(r?.status));
				ficha.persona = { ...ficha.persona, ...datos };
				avisar('Cambios guardados');
			} else {
				const r = await postDataJSON('colaborador', 'create', datos);
				if (!r?.idcolaborador) throw new Error('sin id');
				ficha.persona = r;
				llenoDe = String(r.idcolaborador);
				avisar('Empleado creado. Ahora agrega su contrato.');
				await goto(`/panel/empleados/file/contratos?id=${r.idcolaborador}`);
			}
		} catch {
			error = 'No se pudo guardar. Revisa tu conexión e inténtalo otra vez.';
		} finally {
			guardando = false;
		}
	}
</script>

<form class="hoja ui-entra" onsubmit={guardar} aria-busy={cargando}>
	<fieldset disabled={cargando || guardando}>
		<Seccion titulo="Datos personales" descripcion="Como figura en su DNI.">
			<Field label="Nombres"><input class="may" bind:value={form.nombres} required autocomplete="off" /></Field>
			<Field label="Apellidos"><input class="may" bind:value={form.apellidos} required autocomplete="off" /></Field>
			<Field label="DNI"><input bind:value={form.dni} required inputmode="numeric" autocomplete="off" /></Field>
			<Field label="Sexo">
				<select bind:value={form.sexo} required>
					<option value="">Elegir</option>
					<option value="M">Masculino</option>
					<option value="F">Femenino</option>
				</select>
			</Field>
			<Field label="Fecha de nacimiento"><input type="date" bind:value={form.f_nac} required /></Field>
			<Field label="Profesión u oficio"><input class="may" bind:value={form.profesion} /></Field>
		</Seccion>

		<Seccion titulo="Contacto" descripcion="Para ubicarlo si hace falta.">
			<Field label="Teléfono"><input type="tel" bind:value={form.telefono} /></Field>
			<Field label="Correo"><input bind:value={form.correo} inputmode="email" autocomplete="off" /></Field>
			<Field label="Dirección"><input class="may" bind:value={form.direccion} required /></Field>
			<Field label="Ciudad"><input class="may" bind:value={form.ciudad} required /></Field>
			<Field label="Provincia"><input class="may" bind:value={form.provincia} /></Field>
		</Seccion>

		<Seccion titulo="Ingreso y pago" descripcion="Desde cuándo trabaja y dónde se le deposita.">
			<Field label="Empezó a trabajar el"><input type="date" bind:value={form.f_ingreso} required /></Field>
			<Field label="Banco"><input class="may" bind:value={form.nom_banco} /></Field>
			<Field label="Número de cuenta"><input bind:value={form.cuenta} inputmode="numeric" /></Field>
		</Seccion>
	</fieldset>

	<footer class="pie">
		{#if error}<p class="err" role="alert">{error}</p>{/if}
		<Button type="submit" variante="primario" icon={Save} cargando={guardando} disabled={cargando}>
			{id ? 'Guardar cambios' : 'Crear empleado'}
		</Button>
	</footer>
</form>

<style>
	.hoja { padding: 4px 28px 0; border: 1px solid #E5E7EB; border-radius: 14px; background: #fff; }
	fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
	fieldset:disabled { opacity: .6; transition: opacity var(--t-medio) var(--ease); }
	.may { text-transform: uppercase; }
	.pie {
		position: sticky; bottom: 0; display: flex; align-items: center; justify-content: flex-end; gap: 16px;
		margin: 0 -28px; padding: 14px 28px; border-top: 1px solid #EEF0F3; border-radius: 0 0 14px 14px;
		background: #fff; box-shadow: 0 -10px 18px -16px rgb(17 24 39 / .35);
	}
	.err { margin: 0 auto 0 0; font-size: 14px; color: #B91C1C; animation: ui-entra var(--t-medio) var(--ease) both; }
	@media (max-width: 767px) {
		.hoja { padding: 0 16px; }
		.pie { margin: 0 -16px; padding: 12px 16px; }
	}
</style>
