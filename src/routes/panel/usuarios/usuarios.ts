// Logica de "Usuarios y accesos": que locales ve cada persona. Sin Svelte: se prueba sola.

export type Alcance = 'SEDE' | 'ASIGNADAS' | 'EMPRESA';

export const ALCANCES: { v: Alcance; t: string; d: string }[] = [
	{
		v: 'SEDE',
		t: 'Solo su local',
		d: 'Ve y edita únicamente el local al que pertenece. Es lo indicado para el encargado de un restaurante.'
	},
	{
		v: 'ASIGNADAS',
		t: 'Los locales que le asignes',
		d: 'Para el encargado de zona que lleva algunos de los locales, no todos.'
	},
	{
		v: 'EMPRESA',
		t: 'Todos los locales',
		d: 'Ve y edita todo, incluidos los locales que abran más adelante. Es el centro de Recursos Humanos.'
	}
];

type Usuario = { alcance?: string; asignadas?: number[] | null; sede_propia_nombre?: string | null };

/** Como se resume el acceso de alguien en la lista. */
export function resumenAcceso(u: Usuario): string {
	if (u.alcance === 'EMPRESA') return 'Todos los locales';
	if (u.alcance === 'ASIGNADAS') {
		const n = (u.asignadas || []).length;
		return `${n} local${n === 1 ? '' : 'es'} asignado${n === 1 ? '' : 's'}`;
	}
	return u.sede_propia_nombre || 'Solo su local';
}

export function elegidasDe(u: { asignadas?: number[] | null }): Record<number, boolean> {
	const r: Record<number, boolean> = {};
	for (const id of u.asignadas || []) r[id] = true;
	return r;
}

export const cuantasElegidas = (e: Record<number, boolean>) => Object.values(e).filter(Boolean).length;

/** Mismo cuerpo del PUT de siempre: { alcance, sedes } con las marcadas, en el orden de la lista. */
export function payloadAlcance(alcance: string, sedes: { idsede: number }[], elegidas: Record<number, boolean>) {
	return { alcance, sedes: sedes.filter((s) => elegidas[s.idsede]).map((s) => s.idsede) };
}

export function errorAlcance(alcance: string, elegidas: Record<number, boolean>): string {
	return alcance === 'ASIGNADAS' && !cuantasElegidas(elegidas) ? 'Elige al menos un local, o usa otra opción.' : '';
}

/** Si eres el unico con acceso total y te lo quitas, nadie podria devolvertelo desde aqui. */
export function seQuitaAccesoTotal(u: { idusuario: number } | null, yo: number, alcance: string): boolean {
	return !!u && u.idusuario === yo && alcance !== 'EMPRESA';
}
