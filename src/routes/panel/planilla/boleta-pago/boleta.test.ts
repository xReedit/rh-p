import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
	separar, totales, totalPagado, importeConcepto, payloadConcepto, payloadSueldoBase, payloadCierre, sueldoCambio, payloadSueldoDesdeMes, nombreConcepto
} from './boleta';

const filas = [
	{ idcolaborador_boleta: 1, idtipo_variable: 1, nom_variable: 'SUELDO BASICO', importe: '1,025.00' },
	{ idcolaborador_boleta: 2, idtipo_variable: 1, nom_variable: 'BONO', importe: '75' },
	{ idcolaborador_boleta: 3, idtipo_variable: 2, nom_variable: 'Adelanto de quincena', importe: '300' },
	{ idcolaborador_boleta: 4, idtipo_variable: 2, nom_variable: 'TARDANZAS', importe: '20' },
	{ idcolaborador_boleta: 5, idtipo_variable: 3, nom_variable: 'ESSALUD', importe: '92.25' }
];

describe('boleta: listas y totales', () => {
	it('separa por tipo de concepto', () => {
		const s = separar(filas);
		expect(s.ingresos.map((x) => x.idcolaborador_boleta)).toEqual([1, 2]);
		expect(s.descuentos.map((x) => x.idcolaborador_boleta)).toEqual([3, 4]);
		expect(s.aportes.map((x) => x.idcolaborador_boleta)).toEqual([5]);
	});
	it('neto = ingresos - descuentos (los aportes los paga la empresa)', () => {
		const s = separar(filas);
		expect(totales(s)).toEqual({ ingresos: 1100, descuentos: 320, aportes: 92.25, neto: 780 });
	});
	it('total pagado del cierre suma de vuelta los adelantos (ya se pagaron)', () => {
		const s = separar(filas);
		expect(totalPagado(s.descuentos, totales(s).neto)).toBe(1080);
	});
});

describe('boleta: concepto nuevo', () => {
	it('importe fijo: el valor escrito', () => {
		expect(importeConcepto({ porcentaje: '0' }, 50)).toBe(50);
	});
	it('porcentaje: sobre el importe de la variable global', () => {
		expect(importeConcepto({ porcentaje: '1', variables_globales: { importe: '1025' } }, 9)).toBeCloseTo(92.25);
	});
	it('payload igual al de antes', () => {
		const p = payloadConcepto(
			{ idvariables: 7, porcentaje: '0', valor: '10' },
			{ valor: 50, fecha_registro: '2026-12-01', observaciones: 'feriado', permanente: true },
			'15', '2026-11-01', '2026-12-15'
		);
		expect(p).toEqual({
			idvariables: 7, idcolaborador: 15, f_add: '2026-12-15', periodo: '2026-11-01',
			importe: '50', permanente: '1', fecha_registro: '2026-12-01', observaciones: 'feriado'
		});
	});
	it('fecha y observacion vacias no se mandan (como antes, si no se llenaban)', () => {
		const p = payloadConcepto(
			{ idvariables: 7, porcentaje: '0' },
			{ valor: '20', fecha_registro: '', observaciones: '', permanente: false },
			'15', '2026-11-01', '2026-12-15'
		);
		expect(p.permanente).toBe('0');
		expect(p.fecha_registro).toBeUndefined();
		expect(p.observaciones).toBeUndefined();
	});
});

describe('boleta: sueldo base y cierre', () => {
	it('fila de sueldo base (variable 42), permanente', () => {
		expect(payloadSueldoBase('1,025.00', '15', '2026-11-01', '2026-12-15')).toEqual({
			idvariables: 42, idcolaborador: 15, f_add: '2026-12-15', importe: '1025', permanente: '1', periodo: '2026-11-01'
		});
	});
	it('cierre: mismos campos que antes', () => {
		expect(payloadCierre({ idcolaborador: '15', periodo: '2026-11-01', observaciones: 'ok', total: 1080, cerrado: '1', idusuario: '3' }))
			.toEqual({ idcolaborador: 15, periodo: '2026-11-01', observaciones: 'ok', total_pagado: '1080', cerrado: '1', idusuario: '3' });
	});
});

describe('boleta: fechas', () => {
	it('dd/mm/aaaa para leer en la boleta', async () => {
		const { fechaCorta } = await import('./boleta');
		expect(fechaCorta('2026-03-05T00:00:00.000Z')).toBe('05/03/2026');
		expect(fechaCorta('2026-03-05')).toBe('05/03/2026');
		expect(fechaCorta(null)).toBe('-');
	});
});

// Antes mandaba el id de la fila de BOLETA al update de CONTRATO y la API lo
// rechazaba siempre: en la practica la pantalla solo muestra el sueldo del contrato.
describe('boleta: sueldo base se muestra segun el contrato', () => {
	it('compara montos, no textos ("1200" = "1,200.00")', () => {
		expect(sueldoCambio('1200', '1,200.00')).toBe(false);
		expect(sueldoCambio('1200', '1,300.00')).toBe(true);
	});
	it('con la planilla abierta guarda el sueldo SOLO desde este mes (API sueldo-base)', () => {
		const s = readFileSync(join(__dirname, '+page.svelte'), 'utf8');
		expect(s).not.toContain("'colaborador-contrato'");
		expect(s).not.toMatch(/putData\('colaborador-boleta', `update/);
		expect(s).toContain("putData('colaborador-boleta', 'sueldo-base', payloadSueldoDesdeMes(sueldo, idColaborador, periodo))");
	});
	it('payload: periodo del mes e importe sin comas', () => {
		expect(payloadSueldoDesdeMes('1,300.50', '18', '2026-12-01')).toEqual({ idcolaborador: 18, periodo: '2026-12-01', importe: '1300.5' });
	});
});

// Revision: si la carga fallaba, "Cerrar planilla" seguia activo y creaba un cierre con datos a medias.
describe('boleta: sin carga completa no se cierra ni se abre', () => {
	it('botones y guardarCierre miran errorCarga', () => {
		const s = readFileSync(join(__dirname, '+page.svelte'), 'utf8');
		expect(s).toContain('if (guardandoCierre || cargando || errorCarga) return;');
		expect(s).toContain('disabled={cargando || !!errorCarga} onclick={pedirApertura}');
		expect(s).toContain('disabled={cargando || !!errorCarga} onclick={pedirCierre}');
	});
});

describe('boleta: nombre del sueldo base segun la unidad', () => {
	it('no dice "mensual" a quien cobra por quincena', () => {
		expect(nombreConcepto({ idvariables: 42, nom_variable: 'SUELDO BASICO MENSUAL' }, 'QUINCENAL')).toBe('Sueldo base (quincenal)');
		expect(nombreConcepto({ idvariables: 42, nom_variable: 'SUELDO BASICO MENSUAL' }, 'MENSUAL')).toBe('Sueldo base (mensual)');
		expect(nombreConcepto({ idvariables: 7, nom_variable: 'BONO' }, 'QUINCENAL')).toBe('BONO');
	});
});
