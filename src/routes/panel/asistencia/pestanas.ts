// Pestañas fijas de la sección Asistencia (las usa +layout.svelte).
// Cada pestaña es su propia ruta: el layout no guarda estado.

export type Pestana = { clave: string; etiqueta: string; ruta: string };

const BASE = '/panel/asistencia';

export const PESTANAS: readonly Pestana[] = [
	{ clave: 'dia', etiqueta: 'Día', ruta: BASE },
	{ clave: 'ausencias', etiqueta: 'Ausencias', ruta: '/panel/asistencia/ausencias' },
	{ clave: 'ficha', etiqueta: 'Por trabajador', ruta: '/panel/asistencia/ficha' },
	{ clave: 'horarios', etiqueta: 'Horarios', ruta: '/panel/asistencia/horarios' },
	{ clave: 'calendario', etiqueta: 'Calendario', ruta: '/panel/asistencia/calendario' },
	{ clave: 'planilla', etiqueta: 'A la boleta', ruta: '/panel/asistencia/planilla' }
];

/** Índice de la pestaña de esta ruta; Día solo en la ruta exacta. -1 si ninguna. */
export function pestanaActiva(path: string): number {
	const limpio = path.replace(/\/+$/, '');
	if (limpio === BASE) return 0;
	return PESTANAS.findIndex((p, i) => i > 0 && (limpio === p.ruta || limpio.startsWith(`${p.ruta}/`)));
}

/** Por trabajador conserva el ?id= si ya se está en esa pantalla; el resto va limpio. */
export function hrefPestana(p: Pestana, url: URL): string {
	if (p.clave !== 'ficha') return p.ruta;
	const id = url.searchParams.get('id');
	const enFicha = pestanaActiva(url.pathname) === PESTANAS.indexOf(p);
	return enFicha && id ? `${p.ruta}?id=${encodeURIComponent(id)}` : p.ruta;
}

/** scrollLeft para que la pestaña activa quede centrada en la franja visible. */
export function desplazamiento(activa: number, anchoPestana: number, visible: number, total: number): number {
	const maximo = Math.max(0, anchoPestana * total - visible);
	if (activa < 0 || maximo === 0) return 0;
	const centro = activa * anchoPestana + anchoPestana / 2 - visible / 2;
	return Math.min(maximo, Math.max(0, centro));
}
