import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { ALCANCES, resumenAcceso, elegidasDe, payloadAlcance, errorAlcance, seQuitaAccesoTotal } from './usuarios';

describe('usuarios: resumen del acceso en la lista', () => {
	it('todos, asignados y su local', () => {
		expect(resumenAcceso({ alcance: 'EMPRESA', asignadas: [] })).toBe('Todos los locales');
		expect(resumenAcceso({ alcance: 'ASIGNADAS', asignadas: [3] })).toBe('1 local asignado');
		expect(resumenAcceso({ alcance: 'ASIGNADAS', asignadas: [3, 4] })).toBe('2 locales asignados');
		expect(resumenAcceso({ alcance: 'SEDE', asignadas: [], sede_propia_nombre: 'Baku' })).toBe('Baku');
		expect(resumenAcceso({ alcance: 'SEDE', asignadas: [] })).toBe('Solo su local');
	});
	it('los tres alcances de siempre', () => {
		expect(ALCANCES.map((a) => a.v)).toEqual(['SEDE', 'ASIGNADAS', 'EMPRESA']);
	});
});

describe('usuarios: lo que se manda (mismo payload que antes)', () => {
	const sedes = [{ idsede: 3 }, { idsede: 4 }, { idsede: 5 }];
	it('elegidas desde lo que ya tiene', () => {
		expect(elegidasDe({ asignadas: [4, 5] })).toEqual({ 4: true, 5: true });
		expect(elegidasDe({ asignadas: null })).toEqual({});
	});
	it('{ alcance, sedes } con las sedes marcadas en el orden de la lista', () => {
		expect(payloadAlcance('ASIGNADAS', sedes, { 5: true, 3: true, 4: false })).toEqual({
			alcance: 'ASIGNADAS', sedes: [3, 5]
		});
	});
	it('otro alcance manda igual las marcadas (como antes)', () => {
		expect(payloadAlcance('EMPRESA', sedes, {})).toEqual({ alcance: 'EMPRESA', sedes: [] });
	});
});

describe('usuarios: validaciones', () => {
	it('asignados sin ningun local: pide elegir', () => {
		expect(errorAlcance('ASIGNADAS', {})).toBe('Elige al menos un local, o usa otra opción.');
		expect(errorAlcance('ASIGNADAS', { 3: false })).not.toBe('');
		expect(errorAlcance('ASIGNADAS', { 3: true })).toBe('');
		expect(errorAlcance('SEDE', {})).toBe('');
	});
	it('nadie se quita a si mismo el acceso a todos', () => {
		expect(seQuitaAccesoTotal({ idusuario: 7 }, 7, 'SEDE')).toBe(true);
		expect(seQuitaAccesoTotal({ idusuario: 7 }, 7, 'EMPRESA')).toBe(false);
		expect(seQuitaAccesoTotal({ idusuario: 8 }, 7, 'SEDE')).toBe(false);
		expect(seQuitaAccesoTotal(null, 7, 'SEDE')).toBe(false);
	});
});

describe('Usuarios con el kit', () => {
	const s = readFileSync(join(__dirname, '+page.svelte'), 'utf-8');
	it('usa las piezas del kit', () => {
		for (const p of ['DataTable', 'Drawer', 'Button', 'Badge', 'Avatar']) expect(s).toContain(`<${p}`);
		expect(s).toContain('avisar(');
		expect(s).toContain('Reintentar');
	});
	it('mismos endpoints que antes', () => {
		expect(s).toContain("getData('asistencia-rrhh', 'usuarios')");
		expect(s).toContain("putData('asistencia-rrhh', `usuarios/${");
	});
	it('sigue la puerta: sin permiso no muestra la lista', () => {
		expect(s).toContain('sinPermiso');
		expect(s).toContain('Esta pantalla es para quien administra todos los locales.');
	});
	it('guardar bloqueado mientras guarda y si se quitaria el acceso propio', () => {
		expect(s).toMatch(/cargando=\{guardando\}/);
		expect(s).toMatch(/disabled=\{bloqueoPropio\}/);
		expect(s).toMatch(/if \(guardando[^)]*\) return/);
	});
	it('runes, sin Preload ni modal propio, sin on:', () => {
		expect(s).toMatch(/\$state\(/);
		expect(s).not.toContain('Preload');
		expect(s).not.toContain('fixed inset-0');
		expect(s).not.toContain('$app/stores');
		expect(s).not.toMatch(/export let /);
		expect(s).not.toMatch(/\son:[a-z]+=/);
		expect(s).not.toMatch(/\$:/);
	});
});
