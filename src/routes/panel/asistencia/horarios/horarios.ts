// Logica de Horarios, sin pantalla para poder probarla.
//
// Las reglas son las mismas que el POS y que la API (services/asistencia.config):
// si una puerta acepta lo que la otra rechaza, el mismo dato queda distinto
// segun por donde se cargo.
//
// POR QUE SE PIDE EL BREAK Y NO DOS TURNOS
// "Entra 11, sale 23, break de 15 a 18" es como lo dice el dueno del local.
// Entrada y salida siguen siendo las del dia y el break es un dato aparte,
// uno para toda la semana (nadie tiene un break distinto los martes).

export const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'] as const;
export type Dia = (typeof DIAS)[number];
export const DIAS_TXT: Record<string, string> = {
	lun: 'Lunes', mar: 'Martes', mie: 'Miércoles', jue: 'Jueves',
	vie: 'Viernes', sab: 'Sábado', dom: 'Domingo'
};

export type Tramo = { activo: boolean; e: string; s: string };
export type Break = { hay: boolean; ini: string; fin: string };
export type Grid = Record<Dia, Tramo>;
type Rango = { e: string; s: string };
export type Leido = { horario: Record<string, Rango[]>; vacio: boolean; error: string };

const BREAK_DEF: Break = { hay: false, ini: '15:00', fin: '18:00' };

/** Los tramos de un dia, venga guardado como tramo suelto o como lista. */
export const tramosDe = (t: any): Rango[] => (t ? (Array.isArray(t) ? t : [t]) : []);

/** "08:00-17:00" o "11:00-15:00 y 18:00-23:00". */
export const txtDia = (t: any): string => tramosDe(t).map((x) => `${x.e}-${x.s}`).join(' y ');

/** El break que sale de un horario ya guardado, si lo tiene. */
export function breakDe(h: any): Break {
	for (const d of DIAS) {
		const ts = tramosDe(h?.[d]);
		if (ts.length > 1) return { hay: true, ini: ts[0].s, fin: ts[1].e };
	}
	return { ...BREAK_DEF };
}

/** El formulario de la semana. Con break, entrada y salida son la del primer y ultimo tramo. */
export function gridVacio(h: any = null): Grid {
	const g = {} as Grid;
	for (const d of DIAS) {
		const ts = tramosDe(h?.[d]);
		g[d] = {
			activo: ts.length > 0,
			e: ts[0]?.e || '08:00',
			s: (ts.length > 1 ? ts[ts.length - 1].s : ts[0]?.s) || '17:00'
		};
	}
	return g;
}

/** Horario en una linea, agrupando dias seguidos con el mismo tramo. */
export function horarioTexto(h: any): string {
	if (!h || !Object.keys(h).length) return 'Sin horario';
	const corto = (d: string) => DIAS_TXT[d].slice(0, 3);
	const partes: string[] = [];
	let i = 0;
	while (i < DIAS.length) {
		const d = DIAS[i];
		const t = h[d];
		if (!t) { i++; continue; }
		let j = i;
		while (j + 1 < DIAS.length) {
			const sig = h[DIAS[j + 1]];
			if (!sig || txtDia(sig) !== txtDia(t)) break;
			j++;
		}
		partes.push(`${j > i ? `${corto(d)}-${corto(DIAS[j])}` : corto(d)} ${txtDia(t)}`);
		i = j + 1;
	}
	return partes.join(' · ') || 'Sin horario';
}

/** true si algun tramo cruza medianoche: cambia a que dia pertenece la salida. */
export const cruzaMedianoche = (h: any): boolean =>
	!!h && DIAS.some((d) => tramosDe(h[d]).some((t) => t.s <= t.e));

/** Lee el formulario y devuelve el horario, o el primer error encontrado. */
export function leerGrid(g: Grid, br: Break): Leido {
	const horario: Record<string, Rango[]> = {};
	let err = '';
	for (const d of DIAS) {
		const x = g[d];
		const nom = DIAS_TXT[d];
		if (!x.activo) continue;
		if (!x.e || !x.s) { err = err || `Falta una hora en ${nom}.`; continue; }
		if (x.e === x.s) { err = err || `En ${nom} la entrada y la salida son iguales.`; continue; }

		if (!br.hay) { horario[d] = [{ e: x.e, s: x.s }]; continue; }

		// Con break se valida con el dia en la mano para poder decir CUAL esta mal.
		if (!br.ini || !br.fin) { err = err || 'Falta una hora del break.'; continue; }
		if (br.ini === br.fin) { err = err || 'El break empieza y termina a la misma hora.'; continue; }
		if (br.fin < br.ini) { err = err || 'El break termina antes de empezar.'; continue; }
		if (x.s <= x.e) { err = err || `${nom} pasa la medianoche, y con break eso no se puede calcular.`; continue; }
		if (br.ini <= x.e || br.fin >= x.s) {
			err = err || `El break (${br.ini} a ${br.fin}) tiene que caer dentro del horario de ${nom} (${x.e} a ${x.s}).`;
			continue;
		}
		horario[d] = [{ e: x.e, s: br.ini }, { e: br.fin, s: x.s }];
	}
	return { horario, vacio: !Object.keys(horario).length, error: err };
}

export const tolValida = (t: unknown): boolean => {
	if (t === null || t === undefined || String(t).trim() === '') return false; // Number('') = 0
	const n = Number(t);
	return Number.isFinite(n) && n >= 0 && n <= 240;
};

/** Copia el tramo del primer dia marcado a los demas marcados. Devuelve uno nuevo. */
export function replicar(g: Grid): Grid {
	const base = DIAS.find((d) => g[d].activo);
	if (!base) return { ...g };
	const out = {} as Grid;
	for (const d of DIAS) out[d] = g[d].activo ? { ...g[d], e: g[base].e, s: g[base].s } : { ...g[d] };
	return out;
}

/** A cuantos alcanza el grupo elegido. Se dice ANTES de aplicar. */
export function contarAlcance(alcance: string, personal: { idarea?: number | null }[], idsSel: number[], sinArea: number): number {
	if (alcance === 'todos') return personal.length;
	if (alcance === 'seleccion') return idsSel.length;
	if (alcance === 'area:0') return sinArea;
	const id = Number(alcance.split(':')[1]);
	return personal.filter((c) => c.idarea === id).length;
}

/** Cuerpo de personal/horario-masivo, igual que antes. */
export function cuerpoMasivo(alcance: string, horario: any, tol: unknown, idsSel: number[]) {
	const cuerpo: Record<string, any> = { horario_semanal: horario, tolerancia_min: Number(tol) };
	if (alcance.startsWith('area:')) {
		cuerpo.alcance = 'area';
		cuerpo.idarea = Number(alcance.split(':')[1]) || null;
	} else {
		cuerpo.alcance = alcance;
		if (alcance === 'seleccion') cuerpo.ids = idsSel;
	}
	return cuerpo;
}

/** Cuerpo de personal/:id/horario. El area va siempre: '' = sin area (asi tambien se quita). */
export const payloadIndividual = (leido: Pick<Leido, 'horario' | 'vacio'>, tol: unknown, area: string) => ({
	horario_semanal: leido.vacio ? null : leido.horario,
	tolerancia_min: Number(tol),
	idarea: area === '' ? null : Number(area)
});

const tieneHorario = (h: any) => !!h && Object.keys(h).length > 0;

export function resumenHorarios(personal: { horario_semanal?: any }[]) {
	const con = personal.filter((c) => tieneHorario(c.horario_semanal)).length;
	return { personal: personal.length, conHorario: con, sinHorario: personal.length - con };
}
