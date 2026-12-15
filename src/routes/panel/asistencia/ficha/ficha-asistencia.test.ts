import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { huecos, detalle, soles, horasTxt, leyenda, TITULO } from './ficha-asistencia';

describe('ficha de asistencia: calendario', () => {
	it('la semana arranca en lunes', () => {
		expect(huecos('2026-12-01')).toBe(1); // martes
		expect(huecos('2026-06-01')).toBe(0); // lunes
		expect(huecos('2026-11-01')).toBe(6); // domingo
	});
	it('leyenda: solo los estados que aparecen, en orden fijo', () => {
		expect(leyenda([{ estado: 'FALTA' }, { estado: 'ASISTIO' }, { estado: 'FALTA' }])).toEqual(['ASISTIO', 'FALTA']);
		expect(leyenda([])).toEqual([]);
	});
	it('detalle del dia en lineas', () => {
		const t = detalle({
			fecha: '2026-12-10', estado: 'TARDANZA', entrada: '08:12', salida: '16:00', tardanza_min: 12,
			horas: 7.8, feriado: null, motivo: null
		});
		expect(t.split('\n')).toEqual([
			'2026-12-10 - Tardanza',
			'Entrada 08:12 · Salida 16:00',
			'12 min tarde',
			'7.8 h trabajadas'
		]);
		expect(detalle({ fecha: '2026-12-11', estado: 'DESCANSO', descanso_trabajado: 1 })).toContain(
			'Vino en su dia de descanso'
		);
	});
	it('cada estado tiene titulo', () => {
		for (const e of ['ASISTIO', 'TARDANZA', 'FALTA', 'SIN_SALIDA', 'JUSTIFICADO', 'DESCANSO', 'PENDIENTE'])
			expect(TITULO[e]).toBeTruthy();
	});
});

describe('ficha de asistencia: numeros', () => {
	it('soles con dos decimales', () => {
		expect(soles(12.5)).toMatch(/^S\/ 12[.,]50$/);
		expect(soles(0)).toMatch(/^S\/ 0[.,]00$/);
	});
	it('horas extra en decimal', () => {
		expect(horasTxt(0)).toBe('0 h');
		expect(horasTxt(60)).toBe('1 h');
		expect(horasTxt(90)).toBe('1.5 h');
		expect(horasTxt(3)).toBe('0.1 h');
	});
	it('de 57 a 59 min redondea a la hora siguiente (antes salia "1.10 h")', () => {
		expect(horasTxt(117)).toBe('2 h');
		expect(horasTxt(59)).toBe('1 h');
	});
});

describe('ficha de asistencia: pantalla en el kit', () => {
	const s = readFileSync(join(__dirname, '+page.svelte'), 'utf-8');
	it('runes, $app/state, sin on:, Preload ni gatillos del DOM', () => {
		expect(s).toMatch(/\$state\(/);
		expect(s).not.toContain('$app/stores');
		expect(s).toContain('$app/state');
		expect(s).not.toMatch(/\son:[a-z]+=/);
		expect(s).not.toContain('Preload');
		expect(s).not.toContain('querySelectorAll');
	});
	it('usa las piezas del kit', () => {
		for (const p of ['StatCard', 'Field']) expect(s).toContain(`<${p}`);
	});
	it('mismas llamadas a la API', () => {
		expect(s).toContain("getData('asistencia-rrhh', 'personal')");
		expect(s).toContain("getData('asistencia-rrhh', 'planilla/configuracion')");
		expect(s).toContain("postDataJSON('asistencia-rrhh', 'asistencia/ficha'");
	});
	it('sin enlace propio de volver (lo dan las pestañas) y ofrece Reintentar', () => {
		expect(s).not.toContain('class="volver"');
		expect(s).not.toContain('ArrowLeft');
		expect(s).toContain('Reintentar');
	});
});
