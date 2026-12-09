// Logica de las tablas del kit, sin Svelte: se prueba sola.

/** Minusculas y sin tildes: "María" y "maria" son lo mismo para buscar. */
const normal = (s: string) =>
	(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function filtrar<T>(filas: T[], q: string, campos: (f: T) => string[]): T[] {
	const buscado = normal(q).trim();
	if (!buscado) return filas;
	return filas.filter((f) => campos(f).some((c) => normal(String(c ?? '')).includes(buscado)));
}

export function paginar<T>(filas: T[], pagina: number, por: number) {
	const total = filas.length;
	const paginas = Math.max(1, Math.ceil(total / por));
	const actual = Math.min(Math.max(1, pagina), paginas);
	const inicio = (actual - 1) * por;
	const visibles = filas.slice(inicio, inicio + por);
	return {
		filas: visibles,
		pagina: actual,
		paginas,
		total,
		desde: total ? inicio + 1 : 0,
		hasta: inicio + visibles.length
	};
}

/** Botones del paginador: todas si son pocas; si no, primera, vecinas y ultima. */
export function paginasVisibles(actual: number, total: number): (number | '…')[] {
	if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
	const vecinas = [actual - 1, actual, actual + 1].filter((n) => n > 1 && n < total);
	const out: (number | '…')[] = [1];
	if (vecinas[0] > 2) out.push('…');
	out.push(...vecinas);
	if (vecinas[vecinas.length - 1] < total - 1) out.push('…');
	out.push(total);
	return out;
}
