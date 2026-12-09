import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

// Empleados es el piloto del kit (diseño A): nada de gridjs, emojis ni modal.
const s = readFileSync(join(__dirname, '+page.svelte'), 'utf-8');

describe('Empleados con el kit', () => {
	it('sin gridjs ni el lapiz de texto', () => {
		expect(s).not.toMatch(/gridjs/);
		expect(s).not.toContain('✎');
	});
	it('usa las piezas del kit', () => {
		for (const p of ['DataTable', 'Drawer', 'Segmented', 'StatCard', 'IconButton']) expect(s).toContain(`<${p}`);
	});
	it('runes: sin export let ni on:', () => {
		expect(s).not.toMatch(/export let /);
		expect(s).not.toMatch(/\son:[a-z]+=/);
	});
	it('no edita rapido a alguien de otro local (la API lo moveria al local del token)', () => {
		expect(s).toMatch(/otroLocal/);
	});
});
