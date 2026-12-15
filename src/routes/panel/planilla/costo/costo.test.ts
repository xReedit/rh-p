import { describe, it, expect } from 'vitest';
import { pct, conClave } from './costo';

describe('costo: peso de cada area', () => {
	it('porcentaje redondeado y sin dividir entre cero', () => {
		expect(pct(250, 1000)).toBe(25);
		expect(pct(1, 3)).toBe(33);
		expect(pct(5, 0)).toBe(0);
	});
	it('cada persona tiene clave unica para la tabla, aunque se repita el nombre', () => {
		const r = conClave([{ nombres: 'ANA' }, { nombres: 'ANA' }]);
		expect(new Set(r.map((p) => p._k)).size).toBe(2);
		expect(r[0].nombres).toBe('ANA');
	});
});

import { readFileSync } from 'fs';
import { join } from 'path';
// Revision: cambiar de periodo mientras calculaba dejaba los numeros del periodo anterior.
describe('costo: no se cambia el periodo a mitad de un calculo', () => {
	it('el selector se bloquea mientras calcula', () => {
		const s = readFileSync(join(__dirname, '+page.svelte'), 'utf8');
		expect(s).toContain('<select bind:value={periodo} onchange={calcular} disabled={calculando}');
	});
});
