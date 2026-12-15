// Logica de Control de Asistencia (pantalla principal), sin Svelte: se prueba sola.

/**
 * Hoy en Lima (AAAA-MM-DD). Con toISOString() salia el dia de UTC: desde las
 * 7 de la noche la vista "Por dia" abria el dia de manana, vacio.
 */
export const hoyLima = (d: Date = new Date()): string =>
	d.toLocaleDateString('en-CA', { timeZone: 'America/Lima' });

/** El periodo por defecto es el mes en curso: con el que se arma la planilla. */
export const inicioMes = (iso: string): string => iso.slice(0, 8) + '01';

export const rangoInvalido = (desde: string, hasta: string): boolean => !!desde && !!hasta && desde > hasta;

export function minutosATexto(min: number): string {
	if (!min) return '0';
	if (min < 60) return `${min} min`;
	const h = Math.floor(min / 60),
		m = min % 60;
	// "3 h", no "3 h 0 min": el cero no agrega nada y hace mas lenta la
	// lectura de una columna que se recorre de arriba abajo.
	return m ? `${h} h ${m} min` : `${h} h`;
}

export type Tono = 'exito' | 'aviso' | 'peligro' | 'neutro';

const ESTADOS: Record<string, { txt: string; tono: Tono }> = {
	COMPLETO: { txt: 'Completo', tono: 'exito' },
	PRESENTE: { txt: 'Presente', tono: 'exito' },
	INCOMPLETO: { txt: 'Sin salida', tono: 'aviso' },
	FALTA: { txt: 'Falta', tono: 'peligro' },
	PENDIENTE: { txt: 'No llegó aún', tono: 'neutro' },
	LIBRE: { txt: 'Día libre', tono: 'neutro' },
	SIN_HORARIO: { txt: 'Sin horario', tono: 'neutro' }
};

export const estadoDe = (codigo: string): { txt: string; tono: Tono } =>
	ESTADOS[codigo] ?? { txt: codigo, tono: 'neutro' };

/** La nota de un dia en "Ver dias" del reporte. */
export function notaDia(d: Record<string, any>): string {
	let t = '';
	if (d.descanso_trabajado) t = 'descanso trabajado';
	else if (d.categoria) t = String(d.categoria).replace(/_/g, ' ').toLowerCase();
	else if (d.motivo) t = String(d.motivo);
	if (d.manual) t = t ? `${t} · manual` : 'manual';
	return t;
}

/** Clave estable para la tabla aunque la fila no traiga id (una por persona y dia en jornada). */
export const numerar = <T extends Record<string, any>>(filas: T[]): (T & { _i: number })[] =>
	filas.map((f, i) => ({ ...f, _i: i }));

// ---------- CSV para Excel en espanol ----------

// Se arman por codigo de caracter: son justo los que se rompen al pasar
// por capas de escapado, y un BOM invisible en el codigo no se revisa.
const CRLF = String.fromCharCode(13, 10);
const BOM = String.fromCharCode(0xfeff);

/** El separador dentro de un campo romperia las columnas. */
export const limpiar = (v: unknown): string =>
	(v === null || v === undefined ? '' : String(v)).replace(/[;\u000d\u000a]/g, ' ');

/**
 * BOM + punto y coma + CRLF: sin el BOM, Excel en Windows abre las tildes
 * como basura; con coma como separador parte los decimales en dos columnas
 * porque la configuracion regional usa coma decimal.
 */
export const contenidoCsv = (lineas: string[]): string => BOM + lineas.join(CRLF);

export function lineasReporte(reporte: { filas: Record<string, any>[] }): string[] {
	const cab = ['Colaborador', 'DNI', 'Area', 'Dias esperados', 'Asistencias',
		'Tardanzas', 'Minutos tarde', 'Faltas', 'Dias sin salida',
		'Descansos trabajados', 'Feriados trabajados',
		'Dias pagados sin trabajar', 'Dias sin goce',
		'Marcas manuales', 'Horas trabajadas', 'Minutos extra'];
	const lineas = [cab.join(';')];
	for (const f of reporte.filas) {
		lineas.push([
			limpiar(f.nombres), limpiar(f.dni), limpiar(f.area),
			f.dias_esperados, f.asistencias, f.tardanzas, f.tardanza_min_total,
			f.faltas, f.dias_incompletos,
			f.descansos_trabajados, f.feriados_trabajados,
			f.dias_pagados_sin_trabajar, f.dias_sin_goce,
			f.marcas_manuales,
			// Coma decimal, que es lo que espera el Excel en espanol
			String(f.horas_trabajadas).replace('.', ','),
			// En minutos y no como texto: en el CSV esto se suma.
			f.sobretiempo_min
		].join(';'));
	}
	return lineas;
}

/**
 * El registro de jornada. Es el documento que se muestra en una fiscalizacion,
 * asi que lleva la cabecera con el RUC del empleador: una planilla de horas sin
 * decir de quien es no prueba nada.
 */
export function lineasJornada(jornada: {
	desde: string;
	hasta: string;
	empleador: Record<string, any>;
	filas: Record<string, any>[];
}): string[] {
	const e = jornada.empleador;
	const lineas = [
		`Registro de control de asistencia (D.S. 004-2006-TR)`,
		`Empleador;${limpiar(e.razon_social)}`,
		`RUC;${limpiar(e.ruc)}`,
		`Establecimiento;${limpiar(e.sede)};${limpiar(e.direccion)}`,
		`Periodo;${jornada.desde};${jornada.hasta}`,
		'',
		['Fecha', 'Trabajador', 'DNI', 'Area', 'Entrada', 'Salida',
			'Horas', 'Tardanza (min)', 'Registro', 'Observacion'].join(';')
	];
	for (const f of jornada.filas) {
		lineas.push([
			f.fecha, limpiar(f.nombres), limpiar(f.dni), limpiar(f.area),
			f.hora_entrada || '', f.hora_salida || '',
			f.horas !== null ? String(f.horas).replace('.', ',') : '',
			f.tardanza_min ?? '', f.metodo || '', limpiar(f.observacion)
		].join(';'));
	}
	return lineas;
}
