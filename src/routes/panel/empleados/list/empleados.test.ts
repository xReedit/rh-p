import { describe, it, expect } from 'vitest';
import { resumen, iniciales } from './empleados';

describe('resumen de Empleados', () => {
	const colabs = [
		{ estado: 0, f_ingreso: '2026-12-03', f_baja: null },
		{ estado: 0, f_ingreso: '2026-11-30', f_baja: null },
		{ estado: 0, f_ingreso: null, f_baja: null },
		{ estado: 1, f_ingreso: '2025-01-10', f_baja: '2026-12-01' },
		{ estado: 1, f_ingreso: '2024-04-04', f_baja: '2026-10-31' }
	];
	it('cuenta activos, bajas y movimientos del mes', () => {
		expect(resumen(colabs, '2026-12-09')).toEqual({ activos: 3, deBaja: 2, ingresosMes: 1, bajasMes: 1 });
	});
	it('fechas con hora tambien cuentan', () => {
		expect(resumen([{ estado: 0, f_ingreso: '2026-12-01T05:00:00.000Z', f_baja: null }], '2026-12-09').ingresosMes).toBe(1);
	});
});

describe('iniciales', () => {
	it('dos letras', () => {
		expect(iniciales('MARIA QUISPE HUAMAN')).toBe('MQ');
		expect(iniciales('ana')).toBe('A');
		expect(iniciales('')).toBe('?');
	});
});
