<script lang="ts">
	// Inicio del panel: accesos a lo de todos los dias, los pasos para empezar
	// y los ajustes. Sin numeros grandes: para eso estan las pantallas.
	import { ChevronRight } from '@lucide/svelte';
	import AlertaAusencias from '$root/components/AlertaAusencias.svelte';
	import { FRECUENTES, AJUSTES, PASOS } from './inicio';

	const retraso = (i: number) => `animation-delay: ${Math.min(i * 35, 210)}ms`;
</script>

<div class="pagina">
	<header>
		<p class="miga">Inicio</p>
		<h1>Recursos Humanos</h1>
		<p class="bajada">¿Qué quieres hacer hoy?</p>
	</header>

	<!-- Gente sin marcar (o la invitacion a activar el Control de Asistencia) -->
	<AlertaAusencias invitar />

	<section aria-labelledby="t-frecuentes">
		<h2 id="t-frecuentes">Lo de todos los días</h2>
		<div class="accesos">
			{#each FRECUENTES as a, i (a.href)}
				{@const Icono = a.icon}
				<a class="acceso ui-entra" href={a.href} style={retraso(i)}>
					<span class="icono" aria-hidden="true"><Icono size={20} /></span>
					<span class="txt">
						<span class="tit">{a.titulo}</span>
						<span class="desc">{a.texto}</span>
					</span>
					<ChevronRight size={18} class="flecha" aria-hidden="true" />
				</a>
			{/each}
		</div>
	</section>

	<div class="dos">
		<section class="caja ui-entra" style={retraso(4)} aria-labelledby="t-pasos">
			<h2 id="t-pasos">Si recién empiezas</h2>
			<ol class="pasos">
				{#each PASOS as p, i (p.href)}
					<li>
						<span class="num" aria-hidden="true">{i + 1}</span>
						<a href={p.href}>
							<span class="tit">{p.titulo}</span>
							<span class="desc">{p.texto}</span>
						</a>
					</li>
				{/each}
			</ol>
		</section>

		<section class="caja ui-entra" style={retraso(5)} aria-labelledby="t-ajustes">
			<h2 id="t-ajustes">Ajustes</h2>
			<ul class="ajustes">
				{#each AJUSTES as a (a.href)}
					{@const Icono = a.icon}
					<li>
						<a href={a.href}>
							<Icono size={18} aria-hidden="true" />
							<span class="txt">
								<span class="tit">{a.titulo}</span>
								<span class="desc">{a.texto}</span>
							</span>
							<ChevronRight size={16} class="flecha" aria-hidden="true" />
						</a>
					</li>
				{/each}
			</ul>
		</section>
	</div>
</div>

<style>
	.pagina { display: flex; flex-direction: column; gap: 24px; max-width: 1040px; font-size: 14px; color: #111827; }
	.miga { margin: 0; font-size: 13px; color: #4B5563; }
	h1 { margin: 4px 0 0; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
	.bajada { margin: 6px 0 0; font-size: 15px; color: #4B5563; }
	h2 { margin: 0 0 12px; font-size: 13px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #4B5563; }
	a { color: inherit; text-decoration: none; }

	.accesos { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; }
	.acceso {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 76px;
		padding: 16px;
		border: 1px solid #E5E7EB;
		border-radius: 12px;
		background: #fff;
		transition: border-color var(--t-medio) var(--ease), box-shadow var(--t-medio) var(--ease),
			transform var(--t-rapido) var(--ease);
	}
	.acceso:hover { border-color: #93C5FD; box-shadow: 0 4px 14px rgb(17 24 39 / .06); }
	.acceso:active { transform: scale(.98); }
	.acceso:focus-visible, .pasos a:focus-visible, .ajustes a:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
	.icono {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: 0 0 auto;
		width: 42px;
		height: 42px;
		border-radius: 10px;
		background: var(--acento-suave);
		color: var(--acento);
	}
	.txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
	.tit { font-weight: 600; }
	.desc { font-size: 13px; line-height: 1.4; color: #4B5563; }
	.acceso :global(.flecha), .ajustes :global(.flecha) {
		flex: 0 0 auto;
		color: #9CA3AF;
		transition: transform var(--t-medio) var(--ease), color var(--t-medio) var(--ease);
	}
	.acceso:hover :global(.flecha), .ajustes a:hover :global(.flecha) { color: var(--acento); transform: translateX(2px); }

	.dos { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; align-items: start; }
	.caja { padding: 20px; border: 1px solid #E5E7EB; border-radius: 12px; background: #fff; }

	.pasos { display: flex; flex-direction: column; gap: 4px; margin: 0; padding: 0; list-style: none; }
	.pasos li { display: flex; align-items: flex-start; gap: 12px; }
	.num {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: 0 0 auto;
		width: 28px;
		height: 28px;
		margin-top: 8px;
		border-radius: 50%;
		background: #F3F4F6;
		color: #374151;
		font-size: 13px;
		font-weight: 700;
	}
	.pasos a {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 8px 10px;
		border-radius: 8px;
		transition: background-color var(--t-medio) var(--ease);
	}
	.pasos a:hover { background: #F9FAFB; }
	.pasos a:hover .tit { color: var(--acento); }

	.ajustes { margin: 0 -10px; padding: 0; list-style: none; }
	.ajustes a {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 52px;
		padding: 6px 10px;
		border-radius: 8px;
		color: #374151;
		transition: background-color var(--t-medio) var(--ease);
	}
	.ajustes a:hover { background: #F9FAFB; color: #111827; }
	.ajustes .tit { color: #111827; }

	@media (max-width: 480px) {
		.dos { grid-template-columns: 1fr; }
		.caja { padding: 16px; }
	}
</style>
