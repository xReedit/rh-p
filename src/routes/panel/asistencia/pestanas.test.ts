import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PESTANAS, pestanaActiva, hrefPestana, desplazamiento } from './pestanas';

const url = (s: string) => new URL(s, 'http://x');

describe('asistencia: pestañas', () => {
	it('seis pestañas fijas, en orden, con sus rutas', () => {
		expect(PESTANAS.map((p) => [p.etiqueta, p.ruta])).toEqual([
			['Día', '/panel/asistencia'],
			['Ausencias', '/panel/asistencia/ausencias'],
			['Por trabajador', '/panel/asistencia/ficha'],
			['Horarios', '/panel/asistencia/horarios'],
			['Calendario', '/panel/asistencia/calendario'],
			['A la boleta', '/panel/asistencia/planilla']
		]);
	});
	it('Día solo se marca en la ruta exacta', () => {
		expect(pestanaActiva('/panel/asistencia')).toBe(0);
		expect(pestanaActiva('/panel/asistencia/')).toBe(0);
		expect(pestanaActiva('/panel/asistencia/horarios')).toBe(3);
	});
	it('cada sección marca su pestaña (también subrutas)', () => {
		expect(pestanaActiva('/panel/asistencia/ausencias')).toBe(1);
		expect(pestanaActiva('/panel/asistencia/ficha')).toBe(2);
		expect(pestanaActiva('/panel/asistencia/calendario/')).toBe(4);
		expect(pestanaActiva('/panel/asistencia/planilla/algo')).toBe(5);
	});
	it('fuera de la sección no marca ninguna', () => {
		expect(pestanaActiva('/panel/asistenciax')).toBe(-1);
		expect(pestanaActiva('/panel/planilla/list')).toBe(-1);
		expect(pestanaActiva('/panel/asistencia/otra')).toBe(-1);
	});
	it('Por trabajador conserva el id solo si ya se está en esa pantalla', () => {
		const ficha = PESTANAS[2];
		expect(hrefPestana(ficha, url('/panel/asistencia/ficha?id=12'))).toBe('/panel/asistencia/ficha?id=12');
		expect(hrefPestana(ficha, url('/panel/asistencia/ficha'))).toBe('/panel/asistencia/ficha');
		expect(hrefPestana(ficha, url('/panel/asistencia?id=12'))).toBe('/panel/asistencia/ficha');
		expect(hrefPestana(ficha, url('/panel/asistencia/horarios?id=7'))).toBe('/panel/asistencia/ficha');
	});
	it('las demás pestañas van limpias, sin parámetros', () => {
		expect(hrefPestana(PESTANAS[0], url('/panel/asistencia/ficha?id=12'))).toBe('/panel/asistencia');
		expect(hrefPestana(PESTANAS[3], url('/panel/asistencia/ficha?id=12'))).toBe('/panel/asistencia/horarios');
	});
	it('desplazamiento centra la activa sin pasarse de los bordes', () => {
		// 6 pestañas de 140 px en una franja visible de 350 px (840 de ancho total).
		expect(desplazamiento(0, 140, 350, 6)).toBe(0);
		expect(desplazamiento(2, 140, 350, 6)).toBe(280 - 105);
		expect(desplazamiento(5, 140, 350, 6)).toBe(840 - 350);
		expect(desplazamiento(-1, 140, 350, 6)).toBe(0);
		// Si todo cabe, no se mueve.
		expect(desplazamiento(4, 150, 900, 6)).toBe(0);
	});
});

describe('asistencia: layout con pestañas', () => {
	const s = readFileSync(join(__dirname, '+layout.svelte'), 'utf-8');
	it('runes, page de $app/state, sin on: ni stores', () => {
		expect(s).toContain("from '$app/state'");
		expect(s).not.toContain('$app/stores');
		expect(s).not.toMatch(/\son:[a-z]+=/);
		expect(s).not.toMatch(/export let /);
		expect(s).toMatch(/\$props\(/);
		expect(s).toContain('{@render children()}');
	});
	it('usa las rutas de las seis pestañas y la raya animada', () => {
		expect(s).toContain('PESTANAS');
		expect(s).toContain('hrefPestana(');
		expect(s).toContain('pestanaActiva(page.url.pathname)');
		expect(s).toContain('class="raya"');
		expect(s).toContain('aria-current');
	});
	it('encabezado común: miga, título y bajada', () => {
		expect(s).toContain('Personas / Asistencia');
		expect(s).toMatch(/<h1>Asistencia<\/h1>/);
		expect(s).toContain('class="bajada"');
	});
	it('en celular las pestañas se deslizan dentro de su franja', () => {
		expect(s).toMatch(/\.pestanas\s*\{[^}]*overflow-x:\s*auto/);
		expect(s).toContain('desplazamiento(');
	});
});

describe('asistencia: las pantallas no repiten lo que da el layout', () => {
	const pantallas = ['+page.svelte', 'ausencias/+page.svelte', 'ficha/+page.svelte', 'horarios/+page.svelte',
		'calendario/+page.svelte', 'planilla/+page.svelte'];
	it('sin volver, sin miga, sin h1 propio ni fila de accesos', () => {
		for (const p of pantallas) {
			const s = readFileSync(join(__dirname, p), 'utf-8');
			expect(s, p).not.toContain('class="volver"');
			expect(s, p).not.toContain('Personas / Asistencia');
			expect(s, p).not.toMatch(/<h1[\s>]/);
			expect(s, p).not.toContain('class="accesos"');
		}
	});
});
