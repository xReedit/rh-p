import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { soles, cuerpoCalculo, conMovimiento, sinContrato, textoAplicado, sueldoTexto, rangoDelMes } from './planilla';

describe('planilla: formatos', () => {
	it('soles con dos decimales; vacio es guion', () => {
		expect(soles(1500)).toBe('1,500.00');
		expect(soles(0)).toBe('0.00');
		expect(soles(null)).toBe('-');
		expect(soles(undefined)).toBe('-');
	});
	// El importe del contrato es lo que se paga en SU periodo (no siempre el mes).
	it('el sueldo se rotula segun la unidad del contrato', () => {
		expect(sueldoTexto(350, 'SEMANAL', 50)).toBe('S/ 350.00 por semana · S/ 50.00 por día');
		expect(sueldoTexto(1500, 'MENSUAL', 50)).toBe('S/ 1,500.00 por mes · S/ 50.00 por día');
		expect(sueldoTexto(700, 'QUINCENAL', 46.67)).toBe('S/ 700.00 por quincena · S/ 46.67 por día');
		expect(sueldoTexto(60, 'DIARIO', 60)).toBe('S/ 60.00 por día');
		expect(sueldoTexto(1000, null, 33.33)).toBe('S/ 1,000.00 · S/ 33.33 por día');
	});
});

describe('planilla: consulta', () => {
	it('mismo cuerpo que antes segun el modo', () => {
		expect(cuerpoCalculo('periodo', '2026-12-01', '2026-12-01', '2026-12-15')).toEqual({ periodo: '2026-12-01' });
		expect(cuerpoCalculo('rango', '2026-12-01', '2026-12-01', '2026-12-15')).toEqual({ desde: '2026-12-01', hasta: '2026-12-15' });
	});
	it('rango por defecto: del 1 del mes a hoy', () => {
		expect(rangoDelMes('2026-12-15')).toEqual({ desde: '2026-12-01', hasta: '2026-12-15' });
	});
});

describe('planilla: resultado', () => {
	const calculo = {
		filas: [
			{ idcolaborador: 1, nombres: 'ANA', conceptos: [{ importe: 10 }], sin_contrato: false },
			{ idcolaborador: 2, nombres: 'LUIS', conceptos: [], sin_contrato: true },
			{ idcolaborador: 3, nombres: 'EVA', conceptos: [], sin_contrato: true }
		]
	};
	it('boletas afectadas y personas sin contrato', () => {
		expect(conMovimiento(calculo).map((f) => f.idcolaborador)).toEqual([1]);
		expect(sinContrato(calculo).map((f) => f.nombres)).toEqual(['LUIS', 'EVA']);
		expect(conMovimiento(null)).toEqual([]);
	});
	it('aviso al llevar a las boletas', () => {
		expect(textoAplicado({ aplicados: 0 })).toBe('No había nada que llevar a las boletas en este periodo.');
		expect(textoAplicado({ aplicados: 4, reemplazados: 0 })).toBe('4 línea(s) en las boletas del periodo.');
		expect(textoAplicado({ aplicados: 4, reemplazados: 2 }))
			.toBe('4 línea(s) en las boletas del periodo. Se reemplazaron 2 de un cálculo anterior.');
	});
});

describe('planilla: pantalla en el kit', () => {
	const s = readFileSync(join(__dirname, '+page.svelte'), 'utf-8');
	it('runes, sin $app/stores, sin on: ni gatillos del DOM', () => {
		expect(s).toMatch(/\$state\(/);
		expect(s).not.toContain('$app/stores');
		expect(s).not.toMatch(/\son:[a-z]+=/);
		expect(s).not.toMatch(/export let /);
		expect(s).not.toContain('querySelectorAll');
	});
	it('usa el kit y no el overlay ni modales propios', () => {
		for (const p of ['DataTable', 'Drawer', 'Button', 'StatCard', 'Segmented']) expect(s).toContain(`<${p}`);
		expect(s).not.toContain('Preload');
		expect(s).not.toContain('fixed inset-0');
	});
	it('sigue avisando de la gente sin marcar', () => {
		expect(s).toContain('<AlertaAusencias');
	});
	it('error de carga con Reintentar y sin rayas largas', () => {
		expect(s).toContain('Reintentar');
		expect(s).not.toContain('—');
	});
	// Antes: se calculaba un periodo, se cambiaba el selector y "Llevar a las
	// boletas" mandaba el periodo NUEVO, que nadie habia visto.
	it('lleva a las boletas exactamente lo que se calculo', () => {
		expect(s).toContain("postDataJSON('asistencia-rrhh', 'planilla/aplicar', consulta)");
		expect(s).toContain("postDataJSON('asistencia-rrhh', 'planilla/calcular', pedido)");
	});
	it('la configuracion sale del mismo endpoint', () => {
		expect(s).toContain("getData('asistencia-rrhh', 'planilla/configuracion')");
	});
});
