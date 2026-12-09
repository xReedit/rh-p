import { describe, it, expect } from 'vitest';
import { existsSync } from 'fs';
import { join } from 'path';
import { MENU, activo } from './menu';

const ROUTES = join(__dirname, '..', '..', 'routes');

describe('menu lateral', () => {
	const items = MENU.flatMap((g) => g.items);

	it('cada enlace lleva a una pantalla que existe', () => {
		const rotos = items.filter((i) => !existsSync(join(ROUTES, i.href, '+page.svelte')));
		expect(rotos.map((i) => i.href)).toEqual([]);
	});

	it('marca la seccion aunque se este en una subpantalla', () => {
		const de = (path: string) => items.filter((i) => activo(path, i)).map((i) => i.texto);
		expect(de('/panel/variables/descuentos')).toEqual(['Variables']);
		expect(de('/panel/empleados/file/datos')).toEqual(['Empleados']);
		expect(de('/panel/asistencia/horarios')).toEqual(['Asistencia']);
		expect(de('/panel/planilla/costo')).toEqual(['Costo laboral']);
		expect(de('/panel/planilla/boleta-pago')).toEqual(['Planilla']);
		expect(de('/panel')).toEqual([]);
	});
});

// Revision paso 3: con {#key pathname} el layout de Variables se volvia a montar
// en cada pestaña y "Agregar" en Descuentos guardaba el concepto como Ingreso.
import { claveSeccion } from './menu';
import { readFileSync } from 'fs';

describe('el marco no reinicia layouts internos', () => {
	it('las pestañas de una seccion comparten clave', () => {
		expect(claveSeccion('/panel/variables/ingresos')).toBe(claveSeccion('/panel/variables/descuentos'));
		expect(claveSeccion('/panel/empleados/file/datos')).toBe(claveSeccion('/panel/empleados/file/contratos'));
		expect(claveSeccion('/panel/asistencia')).not.toBe(claveSeccion('/panel/planilla/list'));
	});
	it('el layout del panel usa la seccion como clave, no la ruta completa', () => {
		const s = readFileSync(join(ROUTES, 'panel', '+layout.svelte'), 'utf-8');
		expect(s).toContain('{#key claveSeccion(page.url.pathname)}');
		expect(s).not.toContain('{#key page.url.pathname}');
	});
});

describe('selector de local en el menu lateral', () => {
	it('el menu de locales se ajusta al ancho del lateral', () => {
		const s = readFileSync(join(ROUTES, '..', 'components', 'SedeEnBarra.svelte'), 'utf-8');
		expect(s).toMatch(/class="sede-menu"[^>]*class:claro/);
		expect(s).toMatch(/\.sede-menu\.claro\s*\{[^}]*right:\s*0/);
	});
});
