<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import { paginar, paginasVisibles } from './tabla';
	// Tabla del kit. Quien la usa pasa las filas ya filtradas y un snippet que
	// dibuja los <td> de una fila. La tabla pagina, muestra esqueleto mientras
	// carga y hace entrar las filas escalonadas cuando cambia la pagina o
	// `version` (p. ej. al pasar de Activos a De baja).
	type Columna = { titulo: string; oculto?: boolean; derecha?: boolean; ancho?: string };
	type Props = {
		filas: T[];
		columnas: Columna[];
		clave: (f: T) => string | number;
		fila: Snippet<[T]>;
		vacio?: Snippet;
		etiqueta: string;
		por?: number;
		pagina?: number;
		cargando?: boolean;
		version?: number;
		/** Clave de la fila que se ilumina (recien guardada) y un contador para repetir el brillo */
		resaltada?: string | number | null;
		resalteN?: number;
	};
	let {
		filas,
		columnas,
		clave,
		fila,
		vacio,
		etiqueta,
		por = 10,
		pagina = $bindable(1),
		cargando = false,
		version = 0,
		resaltada = null,
		resalteN = 0
	}: Props = $props();

	let vuelta = $state(0);
	const p = $derived(paginar(filas, pagina, por));
	const botones = $derived(paginasVisibles(p.pagina, p.paginas));
	const ESQUELETO = [1, 2, 3, 4, 5, 6, 7];

	function ir(n: number) {
		if (n < 1 || n > p.paginas || n === p.pagina) return;
		pagina = n;
		vuelta++;
	}
</script>

<div class="caja">
	<div class="scroll">
		<table aria-label={etiqueta} aria-busy={cargando}>
			<thead>
				<tr>
					{#each columnas as c}
						<th style:width={c.ancho} class:der={c.derecha}>
							{#if c.oculto}<span class="sr">{c.titulo}</span>{:else}{c.titulo}{/if}
						</th>
					{/each}
				</tr>
			</thead>
			{#if cargando}
				<tbody>
					{#each ESQUELETO as _}
						<tr class="esq">
							{#each columnas as c, i}
								<td>
									{#if i === 0}
										<div class="persona-esq">
											<div class="ui-esqueleto" style="width: 36px; height: 36px; border-radius: 50%"></div>
											<div style="flex: 1">
												<div class="ui-esqueleto" style="width: 60%"></div>
												<div class="ui-esqueleto" style="width: 35%; height: 10px; margin-top: 8px"></div>
											</div>
										</div>
									{:else if !c.oculto}
										<div class="ui-esqueleto" style="width: {50 + ((i * 17) % 40)}%"></div>
									{/if}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			{:else if p.total === 0}
				<tbody>
					<tr class="ui-entra">
						<td colspan={columnas.length} class="vacio">
							{#if vacio}{@render vacio()}{:else}No hay nada que mostrar.{/if}
						</td>
					</tr>
				</tbody>
			{:else}
				{#key `${version}-${vuelta}`}
					<tbody>
						{#each p.filas as f, i (clave(f))}
							<tr class="fila ui-entra"
								class:brillo1={resaltada === clave(f) && resalteN % 2 === 1}
								class:brillo2={resaltada === clave(f) && resalteN % 2 === 0 && resalteN > 0}
								style="animation-delay: {Math.min(i * 35, 210)}ms">
								{@render fila(f)}
							</tr>
						{/each}
					</tbody>
				{/key}
			{/if}
		</table>
	</div>

	{#if !cargando && p.total > 0}
		<nav class="pie" aria-label="Paginas">
			<span>Mostrando {p.desde}–{p.hasta} de {p.total}</span>
			{#if p.paginas > 1}
				<div class="botones">
					<button type="button" class="pg txt" onclick={() => ir(p.pagina - 1)} disabled={p.pagina <= 1}>Anterior</button>
					{#each botones as b, i (i)}
						{#if b === '…'}
							<span class="puntos" aria-hidden="true">…</span>
						{:else}
							<button type="button" class="pg" class:actual={b === p.pagina}
								aria-current={b === p.pagina ? 'page' : undefined} onclick={() => ir(b)}>{b}</button>
						{/if}
					{/each}
					<button type="button" class="pg txt" onclick={() => ir(p.pagina + 1)} disabled={p.pagina >= p.paginas}>Siguiente</button>
				</div>
			{/if}
		</nav>
	{/if}
</div>

<style>
	.caja { overflow: hidden; border: 1px solid #E5E7EB; border-radius: 12px; background: #fff; }
	.scroll { overflow-x: auto; overflow-y: hidden; } /* las filas entran 6px abajo: sin esto sale una barra vertical durante la animacion */
	table {
		width: 100%;
		min-width: 720px;
		margin: 0;
		border: 0;
		border-collapse: collapse;
		box-shadow: none;
		color: #111827;
		font-size: 14px;
		text-align: left;
	}
	thead { background: transparent; }
	th {
		padding: 10px 16px;
		background: #fff;
		color: #4B5563;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: .04em;
		text-transform: uppercase;
		border-bottom: 1px solid #E5E7EB;
	}
	th.der { text-align: right; }
	tr { border: 0; }
	tbody tr { border-top: 1px solid #F3F4F6; }
	tbody tr:first-child { border-top: 0; }
	.fila { transition: background-color var(--t-medio) var(--ease); }
	.fila:hover { background: #F9FAFB; }
	.esq:hover { background: transparent; }
	.caja :global(td) { padding: 12px 16px; vertical-align: middle; }
	.brillo1 > :global(td) { animation: ui-brillo1 1.4s ease-out; }
	.brillo2 > :global(td) { animation: ui-brillo2 1.4s ease-out; }
	.persona-esq { display: flex; align-items: center; gap: 12px; }
	.vacio { padding: 48px 16px !important; text-align: center; color: #4B5563; }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

	.pie {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 12px 16px;
		border-top: 1px solid #E5E7EB;
		color: #4B5563;
		font-size: 13px;
	}
	.botones { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
	.pg {
		min-width: 36px;
		height: 36px;
		margin: 0;
		padding: 0 8px;
		border: 1px solid #E5E7EB;
		border-radius: 8px;
		background: #fff;
		box-shadow: none;
		color: #111827;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
		transition: background-color var(--t-medio) var(--ease), border-color var(--t-medio) var(--ease),
			transform var(--t-rapido) var(--ease);
	}
	.pg.txt { padding: 0 10px; font-weight: 500; color: #374151; }
	.pg:hover:not(:disabled):not(.actual) { background: #F9FAFB; border-color: #9CA3AF; }
	.pg:active:not(:disabled) { transform: scale(.95); }
	.pg:disabled { opacity: .5; cursor: default; }
	.pg.actual { border-color: transparent; background: var(--acento); color: #fff; }
	.pg:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
	.puntos { padding: 0 4px; color: #6B7280; }
</style>
