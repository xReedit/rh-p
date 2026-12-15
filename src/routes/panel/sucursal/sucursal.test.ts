import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { formDeSede, payloadSede, esPrincipal, errorSede } from './sucursal';

const sede = {
	idsede: 5, idorg: 5, idsede_restobar: 13, ruc: '20123', razon_social: 'Rest. San Carlos', nombre: 'Baku',
	ciudad: 'Tarapoto', direccion: null, telefono: '123121', estado: '0', principal: '1', cantidad: 4
};

describe('centro de trabajo: formulario', () => {
	it('nuevo: todo vacio y no principal', () => {
		expect(formDeSede(null)).toEqual({
			ruc: '', razon_social: '', nombre: '', ciudad: '', direccion: '', telefono: '', principal: false
		});
	});
	it('editar: copia (no la fila de la lista) y nulos a vacio', () => {
		const f = formDeSede(sede);
		expect(f.nombre).toBe('Baku');
		expect(f.direccion).toBe('');
		expect(f.principal).toBe(true);
		f.nombre = 'otro';
		expect(sede.nombre).toBe('Baku');
	});
	it('principal viene como texto "1" o numero 1', () => {
		expect(esPrincipal({ principal: '1' })).toBe(true);
		expect(esPrincipal({ principal: 1 })).toBe(true);
		expect(esPrincipal({ principal: '0' })).toBe(false);
		expect(esPrincipal({ principal: null })).toBe(false);
	});
});

describe('centro de trabajo: lo que se manda (mismo payload que el form viejo)', () => {
	it('campos del form en mayusculas, principal "1"/"0" e idsede_restobar del token', () => {
		const p = payloadSede(formDeSede(sede), 13);
		expect(p).toEqual({
			ruc: '20123', razon_social: 'REST. SAN CARLOS', nombre: 'BAKU', ciudad: 'TARAPOTO',
			direccion: '', telefono: '123121', principal: '1', idsede_restobar: 13
		});
	});
	it('no manda ids, estado ni cantidad de la fila', () => {
		const p = payloadSede(formDeSede(sede), 13);
		for (const k of ['idsede', 'idorg', 'estado', 'cantidad']) expect(p).not.toHaveProperty(k);
	});
	it('no principal se manda "0" y se quitan espacios de los lados', () => {
		const p = payloadSede({ ...formDeSede(null), nombre: '  local 2 ' }, '7');
		expect(p.principal).toBe('0');
		expect(p.nombre).toBe('LOCAL 2');
		expect(p.idsede_restobar).toBe('7');
	});
});

describe('centro de trabajo: validacion', () => {
	it('pide el nombre', () => {
		expect(errorSede(formDeSede(null))).toBe('Escribe el nombre del local.');
		expect(errorSede({ ...formDeSede(null), nombre: '  ' })).toBe('Escribe el nombre del local.');
		expect(errorSede(formDeSede(sede))).toBe('');
	});
});

describe('Centros de trabajo con el kit', () => {
	const s = readFileSync(join(__dirname, '+page.svelte'), 'utf-8');
	it('usa las piezas del kit', () => {
		for (const p of ['DataTable', 'Drawer', 'Field', 'IconButton', 'Button']) expect(s).toContain(`<${p}`);
		expect(s).toContain('avisar(');
		expect(s).toContain('Reintentar');
	});
	it('mismos endpoints que antes', () => {
		expect(s).toContain("getData('sede', `byListOrg/${");
		expect(s).toContain("postData('sede', 'create-sucursal', ");
		expect(s).toContain("putData('sede', `update-sucursal/${");
	});
	it('runes, enlazado con bind (sin FormData ni querySelectorAll), sin on:', () => {
		expect(s).toMatch(/\$state\(/);
		expect(s).toContain('bind:value={form.nombre}');
		expect(s).toContain('bind:checked={form.principal}');
		expect(s).not.toContain('new FormData');
		expect(s).not.toContain('querySelectorAll');
		expect(s).not.toMatch(/gridjs/);
		expect(s).not.toContain('$app/stores');
		expect(s).not.toMatch(/export let /);
		expect(s).not.toMatch(/\son:[a-z]+=/);
		expect(s).not.toContain('console.');
	});
	it('guardar sin doble envio', () => {
		expect(s).toMatch(/cargando=\{guardando\}/);
		expect(s).toMatch(/if \(guardando\) return/);
	});
});
