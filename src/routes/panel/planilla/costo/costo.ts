// Logica del costo de personal, sin pantalla para poder probarla.

/** Cuanto pesa una parte sobre el total, en % entero. */
export const pct = (parte: number, total: number): number => (total > 0 ? Math.round((parte / total) * 100) : 0);

/** La API no manda id por persona: la tabla necesita una clave unica por fila. */
export const conClave = <T extends Record<string, any>>(personas: T[]): (T & { _k: number })[] =>
	personas.map((p, i) => ({ ...p, _k: i }));
