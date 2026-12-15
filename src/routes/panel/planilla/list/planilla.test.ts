import { describe, it, expect } from 'vitest';
import { periodoPorDefecto, periodoValido, cocinar, resumen } from './planilla';

describe('planilla: periodo por defecto', () => {
	it('el mes anterior, como antes', () => {
		expect(periodoPorDefecto(new Date(2026, 11, 15))).toBe('2026-11');
		expect(periodoPorDefecto(new Date(2026, 1, 1))).toBe('2026-01');
	});
	it('en enero es diciembre del ano anterior (antes salia "2027-00")', () => {
		expect(periodoPorDefecto(new Date(2027, 0, 10))).toBe('2026-12');
	});
	it('un periodo guardado roto no se usa', () => {
		expect(periodoValido('2026-12')).toBe(true);
		expect(periodoValido('2027-00')).toBe(false);
		expect(periodoValido('')).toBe(false);
		expect(periodoValido(null)).toBe(false);
	});
});

describe('planilla: totales por persona', () => {
	const filas = [
		{
			idcolaborador: 1, total_ingresos: null, total_descuentos: undefined, total_aportes: 0,
			totales: [
				{ tipo: 1, importe: '1025.00' },
				{ tipo: 1, importe: '50' },
				{ tipo: 2, importe: '100.5' },
				{ tipo: 3, importe: '92.25' },
				{ tipo: 2, importe: 'x' }
			]
		},
		{ idcolaborador: 2, totales: [] },
		{ idcolaborador: 3 }
	];
	it('suma ingresos, descuentos y aportes; neto = ingresos - descuentos', () => {
		const [a, b, c] = cocinar(filas);
		expect(a.total_ingresos).toBe(1075);
		expect(a.total_descuentos).toBe(100.5);
		expect(a.total_aportes).toBe(92.25);
		expect(a.neto_pagar).toBe(974.5);
		expect(b.neto_pagar).toBe(0);
		expect(c.neto_pagar).toBe(0);
	});
	it('no toca las filas que llegaron de la API', () => {
		cocinar(filas);
		expect(filas[0].total_ingresos).toBeNull();
	});
	it('un total que llega como texto se suma, no se pega ("10" + 5 no es "105")', () => {
		const [a] = cocinar([{ total_ingresos: '10', totales: [{ tipo: 1, importe: '5' }] }]);
		expect(a.total_ingresos).toBe(15);
	});
});

describe('planilla: resumen', () => {
	it('suma sueldos y pagado, cuenta mujeres y varones', () => {
		const r = resumen([
			{ importe_remuneracion: '1,025.00', total_pagado: '900.00', sexo: 'F' },
			{ importe_remuneracion: '350', total_pagado: '0.00', sexo: 'M' },
			{ importe_remuneracion: null, total_pagado: null, sexo: 'F' }
		]);
		expect(r).toEqual({ sueldos: 1375, pagado: 900, mujeres: 2, varones: 1 });
	});
});
