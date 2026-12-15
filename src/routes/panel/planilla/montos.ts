// Montos y unidad de pago, comunes a las pantallas de planilla.

/** "1,025.50" -> 1025.5. Lo que no es numero vale 0 (no NaN en los totales). */
export const numero = (v: unknown): number => {
	if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
	const n = parseFloat(String(v ?? '').replace(/,/g, ''));
	return Number.isFinite(n) ? n : 0;
};

/** Soles con 2 decimales: S/ 1,025.50 */
export const soles = (v: unknown): string =>
	'S/ ' + numero(v).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const POR: Record<string, string> = {
	DIARIO: 'por día',
	SEMANAL: 'por semana',
	QUINCENAL: 'por quincena',
	MENSUAL: 'por mes'
};
const NOMBRE: Record<string, string> = { DIARIO: 'Diario', SEMANAL: 'Semanal', QUINCENAL: 'Quincenal', MENSUAL: 'Mensual' };

const clave = (u: unknown) => String(u ?? '').trim().toUpperCase();

/**
 * En el contrato, el importe es lo que se paga en su periodo (unidad_remuneracion),
 * no siempre el mes: "S/ 350.00 por semana".
 */
export const porUnidad = (u: unknown): string => POR[clave(u)] ?? '';

export const nombreUnidad = (u: unknown): string => NOMBRE[clave(u)] ?? (clave(u) ? String(u) : '-');
