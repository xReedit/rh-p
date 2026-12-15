// Logica de "Quien no esta marcando", sin Svelte: se prueba sola.

export type Que = 'JUSTIFICADA' | 'BAJA' | '';
type Alerta = { idcolaborador: number; nombres: string };

export const CATEGORIAS = [
	{ v: 'VACACIONES', t: 'Vacaciones', paga: true },
	{ v: 'DESCANSO_MEDICO', t: 'Descanso médico', paga: true },
	{ v: 'LICENCIA', t: 'Licencia con goce', paga: true },
	{ v: 'PERMISO_SIN_GOCE', t: 'Permiso sin goce de haber', paga: false }
];

export const categoriaDe = (v: string) => CATEGORIAS.find((c) => c.v === v);

/** Devuelve el problema en palabras simples, o '' si se puede guardar. */
export function validar(f: { que: Que; mbaja: string; desde: string; hasta: string }): string {
	if (!f.que) return 'Elige una de las dos opciones.';
	if (f.que === 'BAJA') return f.mbaja.trim() ? '' : 'Escribe por qué deja de trabajar.';
	if (!f.desde || !f.hasta) return 'Pon desde y hasta qué día.';
	if (f.desde > f.hasta) return 'La fecha "Desde" es después de "Hasta". Cámbiala.';
	return '';
}

export const payloadJustificada = (a: Alerta, desde: string, hasta: string, categoria: string) => ({
	idcolaborador: a.idcolaborador,
	desde,
	hasta,
	categoria
});

export const payloadBaja = (a: Alerta, fecha: string, motivo: string) => ({
	idcolaborador: a.idcolaborador,
	fecha,
	motivo: motivo.trim()
});

export function mensajeGuardado(que: Que, a: Alerta, datos: { dias: number; pagado: boolean } | null): string {
	if (que === 'BAJA') return `${a.nombres} quedó de baja. Deja de aparecer en el día y en la planilla.`;
	return `${datos?.dias} día(s) registrados para ${a.nombres}.` +
		(datos?.pagado ? ' Se pagan normal.' : ' NO se pagan: se descuentan.');
}
