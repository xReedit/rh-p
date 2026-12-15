// Logica de "Asistencia en la boleta", sin pantalla para poder probarla.

export const soles = (n: number | null | undefined): string =>
	n === null || n === undefined
		? '-'
		: Number(n).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const POR: Record<string, string> = { DIARIO: 'por día', SEMANAL: 'por semana', QUINCENAL: 'por quincena', MENSUAL: 'por mes' };

/**
 * "S/ 350.00 por semana · S/ 50.00 por día". El importe del contrato es lo que
 * se paga en SU periodo (diario, semanal, quincenal o mensual), no siempre el mes.
 */
export function sueldoTexto(sueldo: number, unidad: string | null | undefined, valorDia: number): string {
	const u = String(unidad ?? '').toUpperCase();
	const base = `S/ ${soles(sueldo)}${POR[u] ? ` ${POR[u]}` : ''}`;
	return u === 'DIARIO' ? base : `${base} · S/ ${soles(valorDia)} por día`;
}

/** Lo que se manda a calcular y a aplicar. */
export const cuerpoCalculo = (modo: string, periodo: string, desde: string, hasta: string) =>
	modo === 'periodo' ? { periodo } : { desde, hasta };

export const rangoDelMes = (hoy: string) => ({ desde: hoy.slice(0, 8) + '01', hasta: hoy });

/** Solo las filas con algo que mostrar: el resto es ruido en una lista larga. */
export const conMovimiento = (calculo: any): any[] =>
	calculo ? calculo.filas.filter((f: any) => f.conceptos?.length) : [];

export const sinContrato = (calculo: any): any[] =>
	calculo ? calculo.filas.filter((f: any) => f.sin_contrato) : [];

export function textoAplicado(d: { aplicados: number; reemplazados?: number }): string {
	if (d.aplicados === 0) return 'No había nada que llevar a las boletas en este periodo.';
	return `${d.aplicados} línea(s) en las boletas del periodo.` +
		(d.reemplazados ? ` Se reemplazaron ${d.reemplazados} de un cálculo anterior.` : '');
}
