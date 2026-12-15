import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { FRECUENTES, AJUSTES, PASOS } from './inicio';

const ROUTES = join(__dirname, '..');
const existe = (href: string) => existsSync(join(ROUTES, href, '+page.svelte'));

describe('inicio del panel: accesos', () => {
	const todos = [...FRECUENTES, ...AJUSTES, ...PASOS];

	it('cada acceso lleva a una pantalla que existe', () => {
		expect(todos.filter((a) => !existe(a.href)).map((a) => a.href)).toEqual([]);
	});

	it('rutas absolutas (no "../panel/...")', () => {
		expect(todos.filter((a) => !a.href.startsWith('/panel/')).map((a) => a.href)).toEqual([]);
	});

	it('lo frecuente: empleados, asistencia y planilla', () => {
		const hrefs = FRECUENTES.map((a) => a.href);
		for (const h of ['/panel/empleados/list', '/panel/asistencia', '/panel/planilla/list']) expect(hrefs).toContain(h);
	});

	it('los pasos para empezar van en orden: variables, empleados, planilla', () => {
		expect(PASOS.map((p) => p.href)).toEqual(['/panel/variables/ingresos', '/panel/empleados/list', '/panel/planilla/list']);
	});

	it('textos sin rayas largas', () => {
		const textos = todos.flatMap((a) => [a.titulo, a.texto]);
		expect(textos.filter((t) => t.includes('—'))).toEqual([]);
	});
});

describe('inicio del panel con el kit', () => {
	const s = readFileSync(join(__dirname, '+page.svelte'), 'utf-8');
	it('sin la pantalla de carga ni plantilla de metricas', () => {
		expect(s).not.toContain('Preload');
		expect(s).not.toContain('<StatCard');
	});
	it('sigue avisando de la gente sin marcar', () => {
		expect(s).toContain('<AlertaAusencias invitar');
	});
	it('runes, sin on:', () => {
		expect(s).not.toMatch(/export let /);
		expect(s).not.toMatch(/\son:[a-z]+=/);
		expect(s).not.toContain('$app/stores');
	});
});
