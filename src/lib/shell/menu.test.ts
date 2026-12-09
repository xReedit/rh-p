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
