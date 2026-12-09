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
