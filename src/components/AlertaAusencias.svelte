<script lang="ts">
	// El aviso de que hay gente sin marcar.
	//
	// Vive en un componente porque tiene que aparecer en los tres lugares por
	// donde se pasa antes de que el problema cueste plata: al entrar al panel,
	// en Control de Asistencia y, sobre todo, en la pantalla que manda los
	// descuentos a la boleta.
	//
	// Consulta en silencio: si la API no responde, la pantalla que lo contiene
	// sigue funcionando. Es un aviso, no un requisito.
	import { onMount } from 'svelte';
	import { Smartphone, TriangleAlert } from '@lucide/svelte';
	import Button from '$root/lib/ui/Button.svelte';
	import { getData } from '$root/services/httpClient.services';

	type Props = {
		/** Texto extra según dónde aparezca: en planilla el riesgo es distinto. */
		contexto?: string;
		/** Cuántas hay, para quien lo incluye (bind:cantidad). Evita una segunda consulta. */
		cantidad?: number;
		/** Invitar a activar el módulo; solo en la pantalla de entrada para que no se aprenda a ignorar. */
		invitar?: boolean;
	};
	let { contexto = '', cantidad = $bindable(0), invitar = false }: Props = $props();

	let alertas: any[] = $state([]);
	let estado: any = $state(null);

	onMount(async () => {
		try {
			const r = await getData('asistencia-rrhh', 'ausencias/alertas');
			if (r?.success) {
				alertas = r.datos.alertas ?? [];
				cantidad = alertas.length;
				estado = r.datos;
			}
		} catch {
			// Silencio a propósito: no poder ver la pantalla porque el aviso falló sería peor.
		}
	});

	const nombres = $derived(
		alertas.slice(0, 3).map((a) => a.nombres).join(', ') + (alertas.length > 3 ? ` y ${alertas.length - 3} más` : '')
	);
	const titulo = $derived(
		alertas.length === 1 ? '1 persona lleva días sin marcar' : `${alertas.length} personas llevan días sin marcar`
	);
</script>

<!-- Sin marcadores nadie PUEDE marcar y todo el personal saldría ausente:
     en ese caso se invita a activarlo, que es lo que realmente falta. -->
{#if estado && !estado.operativo && invitar}
	<div class="aviso info ui-entra">
		<span class="ico" aria-hidden="true"><Smartphone size={18} /></span>
		<div class="txt">
			<p class="tit">Activa el Control de Asistencia</p>
			<p>El personal marca entrada y salida escaneando un QR con su celular. Las tardanzas, las faltas y los días
				de descanso trabajados entran solos a la boleta, sin sacar cuentas a mano.</p>
			<p>Se configura desde el POS, en <b>Control de Asistencia</b>:
				{#if !estado.marcadores}falta crear el primer marcador (la pantalla que muestra el QR).
				{:else if !estado.con_dispositivo}ya hay marcador; falta vincular el celular del personal.
				{:else}falta terminar de configurarlo.{/if}</p>
		</div>
	</div>
{/if}

{#if alertas.length}
	<div class="aviso alerta ui-entra" role="status">
		<span class="ico" aria-hidden="true"><TriangleAlert size={18} /></span>
		<div class="txt">
			<p class="tit">{titulo}</p>
			<p>{nombres}.</p>
			<p>{contexto || 'Si están de vacaciones o ya no trabajan, hay que registrarlo: mientras tanto esos días cuentan como falta y se descuentan de la boleta.'}</p>
		</div>
		<Button variante="primario" href="/panel/asistencia/ausencias">Resolver</Button>
	</div>
{/if}

<style>
	.aviso {
		display: flex; align-items: center; gap: 14px; flex-wrap: wrap;
		margin-bottom: 20px; padding: 16px 18px; border-radius: 14px; border: 1px solid;
	}
	.alerta { background: #FFFBEB; border-color: #FDE68A; color: #78350F; }
	.info { background: #F0F9FF; border-color: #BAE6FD; color: #0C4A6E; }
	.ico { display: inline-flex; align-self: flex-start; padding-top: 2px; }
	.txt { flex: 1; min-width: 220px; }
	.txt p { margin: 2px 0 0; font-size: 13px; line-height: 1.45; }
	.txt .tit { margin: 0; font-size: 15px; font-weight: 600; }
</style>
