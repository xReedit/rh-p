// Logica de la ficha de asistencia (el mes de una persona), sin Svelte: se prueba sola.

type Dia = Record<string, any>;

export const ORDEN = ['ASISTIO', 'TARDANZA', 'FALTA', 'SIN_SALIDA', 'JUSTIFICADO', 'DESCANSO', 'PENDIENTE'];

export const TITULO: Record<string, string> = {
	ASISTIO: 'Asistió',
	TARDANZA: 'Tardanza',
	FALTA: 'Falta',
	SIN_SALIDA: 'Entró y no marcó salida',
	JUSTIFICADO: 'Justificado',
	DESCANSO: 'Descanso',
	PENDIENTE: 'Todavía no cierra'
};

/**
 * Cuantas celdas vacias van antes del dia 1.
 *
 * La semana arranca en lunes, pero getUTCDay() cuenta desde el domingo: sin
 * este corrimiento, todo el mes queda un dia desfasado.
 */
export const huecos = (desde: string): number => (new Date(desde + 'T00:00:00Z').getUTCDay() + 6) % 7;

/** Solo los estados que de verdad aparecen este mes. */
export const leyenda = (dias: Dia[]): string[] => ORDEN.filter((e) => dias.some((d) => d.estado === e));

/** El dia entero, una linea por dato. */
export function detalle(d: Dia): string {
	const p = [`${d.fecha} - ${TITULO[d.estado] ?? d.estado}`];
	if (d.entrada) p.push(`Entrada ${d.entrada}${d.salida ? ' · Salida ' + d.salida : ''}`);
	if (d.tardanza_min) p.push(`${d.tardanza_min} min tarde`);
	if (d.horas) p.push(`${d.horas} h trabajadas`);
	if (d.sobretiempo_min) p.push(`${d.sobretiempo_min} min extra`);
	if (d.feriado) p.push(`Feriado: ${d.feriado}`);
	if (d.descanso_trabajado) p.push('Vino en su dia de descanso');
	if (d.motivo) p.push(d.motivo);
	return p.join('\n');
}

export const soles = (n: number): string =>
	'S/ ' + Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Minutos a horas con un decimal. Antes se redondeaban solo los minutos sueltos
 * y de 57 a 59 salia "1.10 h"; ahora se redondea el total.
 */
export function horasTxt(min: number): string {
	if (!min) return '0 h';
	return `${Math.round(min / 6) / 10} h`;
}
