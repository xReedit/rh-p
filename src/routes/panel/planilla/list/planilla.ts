// Logica de la lista de Planilla, sin pantalla para poder probarla.
import { numero } from '../montos';

type Fila = Record<string, any>;

export const CLAVE_PERIODO = 'sys::periodo';

export const periodoValido = (p: unknown): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(p ?? ''));

/**
 * El periodo que se abre si no se eligio otro: el mes anterior (el que se esta pagando).
 * Antes se armaba con getMonth() sin sumar 1: en enero salia "AAAA-00".
 */
export function periodoPorDefecto(hoy: Date): string {
	const d = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Totales de cada persona (tipo 1 ingreso, 2 descuento, 3 aporte). Neto = ingresos - descuentos. */
export function cocinar(filas: Fila[]): Fila[] {
	return filas.map((x) => {
		let ingresos = numero(x.total_ingresos);
		let descuentos = numero(x.total_descuentos);
		let aportes = numero(x.total_aportes);
		for (const t of x.totales ?? []) {
			const imp = numero(t.importe);
			if (t.tipo === 1) ingresos += imp;
			else if (t.tipo === 2) descuentos += imp;
			else if (t.tipo === 3) aportes += imp;
		}
		return {
			...x,
			total_ingresos: ingresos,
			total_descuentos: descuentos,
			total_aportes: aportes,
			neto_pagar: ingresos - descuentos
		};
	});
}

export function resumen(filas: Fila[]) {
	return {
		sueldos: filas.reduce((a, x) => a + numero(x.importe_remuneracion), 0),
		pagado: filas.reduce((a, x) => a + numero(x.total_pagado), 0),
		mujeres: filas.filter((x) => x.sexo === 'F').length,
		varones: filas.filter((x) => x.sexo === 'M').length
	};
}
