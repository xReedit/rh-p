// Logica de la boleta de pago, sin pantalla para poder probarla.
// Los payloads son los mismos que se mandaban antes: no cambiar sus campos.
import { numero, nombreUnidad } from '../montos';

type Fila = Record<string, any>;

/** Variable "Sueldo basico" que la boleta agrega sola si no esta. */
export const ID_SUELDO_BASE = 42;

export function separar(boleta: Fila[]) {
	return {
		ingresos: boleta.filter((x) => x.idtipo_variable === 1),
		descuentos: boleta.filter((x) => x.idtipo_variable === 2),
		aportes: boleta.filter((x) => x.idtipo_variable === 3)
	};
}

const suma = (l: Fila[]) => l.reduce((a, x) => a + numero(x.importe), 0);

/** Neto = ingresos - descuentos. Los aportes los paga la empresa: no se restan. */
export function totales(s: { ingresos: Fila[]; descuentos: Fila[]; aportes: Fila[] }) {
	const ingresos = suma(s.ingresos);
	const descuentos = suma(s.descuentos);
	return { ingresos, descuentos, aportes: suma(s.aportes), neto: ingresos - descuentos };
}

/** Lo pagado en el mes: el neto mas los adelantos (que ya se entregaron antes). */
export function totalPagado(descuentos: Fila[], neto: number): number {
	const adelantos = suma(descuentos.filter((x) => String(x.nom_variable ?? '').toLowerCase().includes('adelanto')));
	return neto + adelantos;
}

/** Importe fijo: el valor escrito. Porcentaje: sobre el importe de su variable global. */
export function importeConcepto(variable: Fila, valor: unknown): unknown {
	if (variable.porcentaje === '1') {
		return parseFloat(variable.variables_globales?.importe) * (Number(valor) / 100);
	}
	return valor;
}

type FormConcepto = { valor: unknown; fecha_registro: string; observaciones: string; permanente: boolean };

export function payloadConcepto(variable: Fila, f: FormConcepto, idcolaborador: string, periodo: string, hoy: string) {
	return {
		idvariables: variable.idvariables,
		idcolaborador: parseInt(idcolaborador),
		f_add: hoy,
		periodo,
		importe: String(importeConcepto(variable, f.valor)),
		permanente: f.permanente ? '1' : '0',
		// Vacias no se mandaban (el campo quedaba sin definir)
		fecha_registro: f.fecha_registro || undefined,
		observaciones: f.observaciones || undefined
	};
}

export function payloadSueldoBase(sueldo: unknown, idcolaborador: string, periodo: string, hoy: string) {
	return {
		idvariables: ID_SUELDO_BASE,
		idcolaborador: parseInt(idcolaborador),
		f_add: hoy,
		importe: numero(sueldo).toString(),
		permanente: '1',
		periodo
	};
}

export function payloadCierre(d: {
	idcolaborador: string;
	periodo: string;
	observaciones: string;
	total: number;
	cerrado: '0' | '1';
	idusuario: unknown;
}) {
	return {
		idcolaborador: parseInt(d.idcolaborador),
		periodo: d.periodo,
		observaciones: d.observaciones,
		total_pagado: d.total.toString(),
		cerrado: d.cerrado,
		idusuario: d.idusuario
	};
}

/** "2026-03-05..." -> "05/03/2026" */
export const fechaCorta = (f: unknown): string =>
	f ? String(f).slice(0, 10).split('-').reverse().join('/') : '-';

/** El sueldo del contrato cambio respecto al de la boleta (compara montos, no textos). */
export const sueldoCambio = (enBoleta: unknown, enContrato: unknown): boolean =>
	numero(enBoleta) !== numero(enContrato);

/** PUT colaborador-boleta/sueldo-base: guarda el sueldo del contrato solo desde este mes. */
export const payloadSueldoDesdeMes = (sueldo: unknown, idcolaborador: string, periodo: string) => ({
	idcolaborador: parseInt(idcolaborador),
	periodo,
	importe: numero(sueldo).toString()
});

/** El nombre del sueldo base viene de la BD ("...MENSUAL", comun a todas las empresas): en la boleta va segun su unidad. */
export const nombreConcepto = (f: { idvariables?: unknown; nom_variable?: unknown }, unidad: unknown): string => {
	if (Number(f.idvariables) !== ID_SUELDO_BASE) return String(f.nom_variable ?? '');
	const u = nombreUnidad(unidad);
	return u === '-' ? 'Sueldo base' : `Sueldo base (${u.toLowerCase()})`;
};
