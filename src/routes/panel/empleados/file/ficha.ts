// Logica de la ficha del empleado (Datos y Contratos), sin pantalla para poder probarla.

/** "1,3," -> [1, 3]. Asi se guardan los dias en colaborador_contrato_detalle.dias */
export const diasDeTexto = (s: string | null | undefined): number[] =>
	String(s ?? '')
		.split(',')
		.map((x) => Number(x.trim()))
		.filter((n) => n >= 1 && n <= 7);

/** [5, 1] -> "1,5," (con la coma final, como siempre se guardo) */
export const diasATexto = (ids: number[]): string =>
	[...ids].sort((a, b) => a - b).map((n) => `${n},`).join('');

/** Para <input type="date">: solo AAAA-MM-DD */
export const aFechaInput = (v: unknown): string => String(v ?? '').slice(0, 10);

const CAMPOS_DATOS = [
	'nombres', 'apellidos', 'dni', 'telefono', 'sexo', 'profesion', 'f_nac',
	'direccion', 'ciudad', 'provincia', 'cuenta', 'nom_banco', 'f_ingreso', 'correo'
] as const;

/**
 * Lo que se manda al guardar los datos personales. Solo los campos de la ficha:
 * de que local es la persona no se cambia desde aqui.
 * Antes salia de un FormData donde la fecha de ingreso tenia name="f_nac" y la pisaba.
 */
export function payloadDatos(data: Record<string, any>): Record<string, string> {
	const p: Record<string, string> = {};
	for (const k of CAMPOS_DATOS) {
		const v = String(data[k] ?? '').trim();
		p[k] = k === 'correo' ? v : v.toUpperCase();
	}
	return p;
}

/** Contrato nuevo: los dias elegidos van al final para que no los pise el borrador. */
export function payloadContratoNuevo(
	detalle: Record<string, any>,
	fecha_empieza: string,
	idcolaborador: string,
	dias: string
) {
	const { idcolaborador_contrato, idcolaborador_contrato_detalle, ...resto } = detalle;
	return { ...resto, fecha_empieza, idcolaborador, dias };
}

const PERIODO: Record<string, string> = { DIARIO: 'día', SEMANAL: 'semana', QUINCENAL: 'quincena', MENSUAL: 'mes' };

/** La planilla toma el importe como lo que se paga en ese periodo (semanal / 7, etc.). */
export const etiquetaImporte = (unidad: string | null | undefined): string =>
	`Cuánto gana por ${PERIODO[String(unidad ?? '').toUpperCase()] ?? 'mes'}`;
