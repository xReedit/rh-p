import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { payloadNombre, yaExiste, textoEmpleados } from './catalogo';

// Areas y Roles son la misma pantalla: una lista de nombres y "Agregar".
describe('catalogo: lo que se manda al crear', () => {
	it('mismo payload de siempre: { descripcion } en mayusculas', () => {
		expect(payloadNombre('cocina')).toEqual({ descripcion: 'COCINA' });
	});
	it('sin espacios de mas a los lados', () => {
		expect(payloadNombre('  barra  ')).toEqual({ descripcion: 'BARRA' });
	});
	it('vacio o solo espacios: no se manda', () => {
		expect(payloadNombre('')).toBeNull();
		expect(payloadNombre('   ')).toBeNull();
	});
});

describe('catalogo: aviso de nombre repetido', () => {
	const items = [{ descripcion: 'COCINA' }, { descripcion: 'SALÓN' }, { descripcion: null }];
	it('compara sin mayusculas ni tildes', () => {
		expect(yaExiste('cocina', items)).toBe(true);
		expect(yaExiste(' salon ', items)).toBe(true);
		expect(yaExiste('barra', items)).toBe(false);
		expect(yaExiste('', items)).toBe(false);
	});
});

describe('catalogo: cuantos empleados', () => {
	it('singular, plural y nadie', () => {
		expect(textoEmpleados(1)).toBe('1 empleado');
		expect(textoEmpleados('3')).toBe('3 empleados');
		expect(textoEmpleados(0)).toBe('Nadie todavía');
		expect(textoEmpleados(null)).toBe('Nadie todavía');
	});
});

describe('Areas y Roles con el kit', () => {
	const leer = (p: string) => readFileSync(join(__dirname, p), 'utf-8');
	const comun = leer('Catalogo.svelte');

	it('la pieza comun usa tabla y panel lateral del kit', () => {
		for (const p of ['DataTable', 'Drawer', 'Field', 'Button']) expect(comun).toContain(`<${p}`);
		expect(comun).toContain('avisar(');
		expect(comun).toContain('Reintentar');
	});

	it('mismos endpoints que antes', () => {
		expect(comun).toContain('getData(recurso, `byListColaborador/${');
		expect(comun).toContain("postData(recurso, 'create', ");
		expect(leer('+page.svelte')).toContain('recurso="area"');
		expect(leer('../roles/+page.svelte')).toContain('recurso="rol"');
	});

	it('el boton de guardar no permite doble envio', () => {
		expect(comun).toMatch(/cargando=\{guardando\}/);
		expect(comun).toMatch(/if \(guardando\) return/);
	});

	it('runes, sin gridjs, sin Modal viejo, sin on:', () => {
		for (const p of ['Catalogo.svelte', '+page.svelte', '../roles/+page.svelte']) {
			const s = leer(p);
			expect(s, p).not.toMatch(/gridjs/);
			expect(s, p).not.toContain('components/Modal');
			expect(s, p).not.toContain('Preload');
			expect(s, p).not.toContain('$app/stores');
			expect(s, p).not.toMatch(/export let /);
			expect(s, p).not.toMatch(/\son:[a-z]+=/);
			expect(s, p).not.toContain('console.log');
		}
		expect(comun).toMatch(/\$(props|state)\(/);
	});
});

// La clave de cada fila tiene que ser el id que manda la API (rrhh_rol.idrrhh_rol, area.idarea).
// Con un nombre que no existe todas las filas quedan sin clave y la tabla se queda en "cargando".
describe('catalogo: id de cada pantalla', () => {
	const leer = (p: string) => readFileSync(join(__dirname, p), 'utf-8');
	it('roles usa idrrhh_rol y areas idarea', () => {
		expect(leer('../roles/+page.svelte')).toContain('idCampo="idrrhh_rol"');
		expect(leer('./+page.svelte')).toContain('idCampo="idarea"');
	});
});
