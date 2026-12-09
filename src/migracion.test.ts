import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

// Guardas del Paso 2: nada de Svelte 3 / Kit 1 debe volver a colarse.
const SRC = join(__dirname);
const archivos = (dir: string): string[] =>
	readdirSync(dir).flatMap((n) => {
		const p = join(dir, n);
		if (statSync(p).isDirectory()) return n === 'js' ? [] : archivos(p);
		return /\.(svelte|ts|js)$/.test(n) && !n.endsWith('.test.ts') ? [p] : [];
	});
const fuentes = archivos(SRC).map((p) => ({ p, s: readFileSync(p, 'utf-8') }));
const conTexto = (re: RegExp) => fuentes.filter((f) => re.test(f.s)).map((f) => f.p);
const pkg = JSON.parse(readFileSync(join(SRC, '..', 'package.json'), 'utf-8'));
const version = (n: string) => (pkg.dependencies?.[n] || pkg.devDependencies?.[n] || '');
const mayor = (v: string) => Number((v.match(/\d+/) || ['0'])[0]);

describe('migracion a Svelte 5 + SvelteKit 2', () => {
	it('nada importa de svelte/internal', () => {
		expect(conTexto(/['"]svelte\/internal['"]/)).toEqual([]);
	});

	it('Lucide viene de @lucide/svelte', () => {
		expect(conTexto(/['"]lucide-svelte['"]/)).toEqual([]);
	});

	it('sin simple-svelte-autocomplete', () => {
		expect(conTexto(/simple-svelte-autocomplete/)).toEqual([]);
		expect(version('simple-svelte-autocomplete')).toBe('');
	});

	it('Svelte 5 y Kit 2', () => {
		expect(mayor(version('svelte'))).toBe(5);
		expect(mayor(version('@sveltejs/kit'))).toBe(2);
	});

	it('Contratos: Cargo y Equipo con datalist nativo', () => {
		const s = readFileSync(join(SRC, 'routes/panel/empleados/file/contratos/+page.svelte'), 'utf-8');
		for (const id of ['comboRol', 'comboEquipo']) {
			expect(s).toMatch(new RegExp(`<input[^>]*id="${id}"[^>]*list=|<input[^>]*list=[^>]*id="${id}"`));
		}
		expect((s.match(/<datalist/g) || []).length).toBe(2);
	});

	// Revision paso 2: con value={...} de una sola via, al cambiar a otro contrato
	// con el mismo cargo quedaba lo que se habia escrito sin guardar.
	it('Contratos: Cargo y Equipo enlazados y repuestos al cambiar de contrato', () => {
		const s = readFileSync(join(SRC, 'routes/panel/empleados/file/contratos/+page.svelte'), 'utf-8');
		expect(s).toContain('bind:value={textoRol}');
		expect(s).toContain('bind:value={textoEquipo}');
		const carga = s.slice(s.indexOf('selectedEquipo = listAra.filter'));
		expect(carga.slice(0, 400)).toMatch(/textoRol = /);
		expect(carga.slice(0, 400)).toMatch(/textoEquipo = /);
	});
});
