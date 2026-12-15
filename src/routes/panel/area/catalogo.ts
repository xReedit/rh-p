// Logica de Areas y Roles (la misma pantalla): lista de nombres + "Agregar".
// Sin Svelte: se prueba sola.

type Item = { descripcion?: string | null };

/** Minusculas, sin tildes ni espacios a los lados: "Salón " y "salon" son el mismo nombre. */
const normal = (s: string | null | undefined) =>
	(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Lo que se manda al crear: { descripcion } en mayusculas, como siempre. Vacio: null (no se manda). */
export function payloadNombre(texto: string): { descripcion: string } | null {
	const limpio = (texto || '').trim();
	return limpio ? { descripcion: limpio.toUpperCase() } : null;
}

/** Solo para avisar: no bloquea, quien crea decide. */
export function yaExiste(texto: string, items: Item[]): boolean {
	const buscado = normal(texto);
	return !!buscado && items.some((i) => normal(i.descripcion) === buscado);
}

export function textoEmpleados(n: number | string | null | undefined): string {
	const c = Number(n) || 0;
	if (!c) return 'Nadie todavía';
	return `${c} empleado${c === 1 ? '' : 's'}`;
}
