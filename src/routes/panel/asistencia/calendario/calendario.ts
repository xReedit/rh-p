// Logica del Calendario, sin pantalla para poder probarla.
//
// Las reglas viven en la API (services/asistencia.config); aqui solo se arma
// lo que se manda. Lo que se decide termina en la boleta: un dia trabajado en
// descanso se paga doble si no corre a otra fecha.
import { DIAS, DIAS_TXT } from '../horarios/horarios';

export { DIAS, DIAS_TXT };

export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
	'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export type Cambio = { tipo: string; compensacion: string | null; fecha_sustituto: string | null };
export type Op = { borrar: number } | { guardar: Record<string, any> };

/** "2026-12" + n meses. */
export function moverMes(mes: string, n: number): string {
	const [a, m] = mes.split('-').map(Number);
	return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export const tituloMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`;

export const tituloDia = (fecha: string, diaSemana?: string) =>
	`${DIAS_TXT[diaSemana || ''] || ''} ${Number(fecha.slice(8))} de ${MESES[Number(fecha.slice(5, 7)) - 1].toLowerCase()}`.trim();

/** Huecos antes del dia 1 para que cada columna caiga bajo su dia. */
export const huecoInicial = (cal: any): number =>
	cal?.dias?.length ? Math.max(0, DIAS.indexOf(cal.dias[0].dia_semana)) : 0;

export function etiquetaNormal(d: any, diasCierre: string[]): string {
	if (!d) return 'Como siempre';
	if (d.feriado) return 'Como siempre (cerrado por feriado)';
	return diasCierre.includes(d.dia_semana) ? 'Como siempre (cerrado)' : 'Como siempre (abierto)';
}

/** Como queda la persona ese dia: lo cambiado en pantalla gana a lo guardado. */
export const estadoPersona = (p: any, c: Cambio | undefined) => ({
	viene: c ? c.tipo === 'LABORABLE' : !!p.labora,
	extra: c ? !!c.compensacion : !!p.es_descanso_trabajado,
	comp: c ? c.compensacion : p.compensacion,
	sus: c ? c.fecha_sustituto : p.fecha_sustituto
});

/**
 * Tildar a quien NO trabajaba abre la pregunta de como se le paga: es lo
 * unico que la ley obliga a decidir. Destildar, o tildar a quien ya
 * trabajaba, no pregunta nada.
 */
export function decidirToque(p: any, marcado: boolean): 'no-viene' | 'quitar-cambio' | 'preguntar' {
	if (!marcado) return 'no-viene';
	if (p.labora && !p.es_descanso_trabajado) return 'quitar-cambio';
	return 'preguntar';
}

export function validarCompensacion(tipo: string, fecha: string, fechaDia: string): string {
	if (!tipo) return 'Elige cómo se le compensa el día.';
	if (tipo === 'SUSTITUTORIO' && !fecha) return 'Elige qué día descansa a cambio.';
	if (tipo === 'SUSTITUTORIO' && fecha === fechaDia) return 'No puede descansar el mismo día que trabaja.';
	return '';
}

export const cambioCompensado = (tipo: string, fecha: string): Cambio => ({
	tipo: 'LABORABLE',
	compensacion: tipo,
	fecha_sustituto: tipo === 'SUSTITUTORIO' ? fecha : null
});

/**
 * Lo que hay que mandar para guardar el dia, en orden. Se ejecuta en cadena y
 * no en paralelo: el upsert es por (sede, persona, fecha) y dispararlas juntas
 * puede dejar filas a medias.
 */
export function planDia(dia: any, local: string, motivo: string, cambios: Record<number, Cambio>): { error: string; ops: Op[] } {
	const m = motivo.trim();
	if (local !== 'normal' && !m) return { error: 'Escribe el motivo del cambio.', ops: [] };

	const ops: Op[] = [];
	if (local === 'normal' && dia.idexcepcion_sede) {
		ops.push({ borrar: dia.idexcepcion_sede });
	} else if (local !== 'normal') {
		ops.push({ guardar: { fecha: dia.fecha, idcolaborador: 0, tipo: local === 'abre' ? 'LABORABLE' : 'NO_LABORABLE', motivo: m } });
	}

	for (const [id, c] of Object.entries(cambios)) {
		const p = dia.personal.find((x: any) => x.idcolaborador === Number(id));
		if (!p) continue;
		// Volver al estado original = borrar la excepcion, no guardar una igual
		const vuelveANormal = (c.tipo === 'LABORABLE') === p.labora && !c.compensacion;
		if (vuelveANormal && p.idexcepcion) {
			ops.push({ borrar: p.idexcepcion });
			continue;
		}
		ops.push({
			guardar: {
				fecha: dia.fecha, idcolaborador: Number(id), tipo: c.tipo,
				motivo: m || (c.tipo === 'LABORABLE' ? 'Viene en su dia libre' : 'No viene'),
				compensacion: c.compensacion || '',
				fecha_sustituto: c.fecha_sustituto || ''
			}
		});
	}
	return { error: '', ops };
}

/** La configuracion como la necesita el formulario. */
export function cfgDesdeApi(datos: any) {
	const cfg: any = {
		...datos,
		feriados: (datos.feriados || []).map((f: any) => ({ ...f })),
		feriado_extra: datos.feriado_recargo_pct > 0,
		marcador_auto: datos.marcador_personas === null || datos.marcador_personas === undefined
	};
	if (!cfg.marcador_personas) cfg.marcador_personas = datos.marcador_personas_auto || 15;
	if (!cfg.feriado_recargo_pct) cfg.feriado_recargo_pct = 100;
	const cierre: Record<string, boolean> = {};
	for (const d of DIAS) cierre[d] = (datos.dias_cierre || []).includes(d);
	return { cfg, cierre };
}

/** Cuerpo de POST configuracion, igual que antes. */
export function payloadConfig(cfg: any, cierre: Record<string, boolean>): Record<string, any> {
	const dias = DIAS.filter((d) => cierre[d]);
	if (dias.length === 7) return { error: 'No se pueden cerrar los siete días.' };
	return {
		anio: cfg.anio,
		dias_cierre: dias,
		feriados_labora: cfg.feriados.filter((f: any) => f.labora).map((f: any) => f.fecha),
		feriados_total: cfg.feriados.length,
		// Trabajar un solo feriado al ano tambien se paga con recargo
		feriado_recargo_pct: cfg.feriado_extra ? Number(cfg.feriado_recargo_pct) : 0,
		descanso_trabajado: cfg.descanso_trabajado,
		descanso_recargo_pct: Number(cfg.descanso_recargo_pct),
		// null = automatico: el servidor cuenta el personal cargado
		marcador_personas: cfg.marcador_auto ? null : Number(cfg.marcador_personas)
	};
}

export const marcarFeriados = <T extends { labora: boolean }>(fs: T[], v: boolean): T[] =>
	fs.map((f) => ({ ...f, labora: v }));

/** "2026-12-09" -> "09/12" */
export const fechaCorta = (f: string | null | undefined): string =>
	f ? `${f.slice(8, 10)}/${f.slice(5, 7)}` : '';

/** "2026-12-05 14:33:10" -> "05/12 14:33" (tal como llega, sin cambiar de zona) */
export const fechaHora = (f: string | null | undefined): string =>
	f ? `${fechaCorta(f)} ${f.slice(11, 16)}`.trim() : '';

/** El mes en curso en Lima ("2026-12"). */
export const mesDeHoy = (ahora = new Date()): string =>
	ahora.toLocaleDateString('en-CA', { timeZone: 'America/Lima' }).slice(0, 7);
