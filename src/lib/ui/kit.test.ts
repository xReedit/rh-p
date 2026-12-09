import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join } from 'path';
import { paginasVisibles } from './tabla';

const UI = __dirname;
const SRC = join(UI, '..', '..');
const todos = (dir: string): string[] =>
	readdirSync(dir).flatMap((n) => {
		const p = join(dir, n);
		if (statSync(p).isDirectory()) return n === 'js' ? [] : todos(p);
		return n.endsWith('.svelte') ? [p] : [];
	});

describe('kit de componentes', () => {
	const piezas = ['Button', 'IconButton', 'Field', 'Segmented', 'Badge', 'Avatar', 'StatCard', 'Drawer', 'Toaster', 'DataTable'];

	it('existen todas las piezas', () => {
		expect(piezas.filter((p) => !existsSync(join(UI, `${p}.svelte`)))).toEqual([]);
	});

	it('el kit usa runes: sin directivas on:', () => {
		const conOn = piezas.filter((p) => /\son:[a-z]+/.test(readFileSync(join(UI, `${p}.svelte`), 'utf-8')));
		expect(conOn).toEqual([]);
	});

	it('el movimiento se apaga con prefers-reduced-motion', () => {
		expect(readFileSync(join(UI, 'motion.css'), 'utf-8')).toContain('prefers-reduced-motion');
	});

	it('todo IconButton usado lleva label (es su aria-label)', () => {
		const sinLabel = todos(SRC).filter((p) =>
			(readFileSync(p, 'utf-8').match(/<IconButton\b[^>]*>/g) || []).some((t) => !/\blabel=/.test(t))
		);
		expect(sinLabel).toEqual([]);
	});
});

describe('paginasVisibles', () => {
	it('pocas paginas: todas', () => {
		expect(paginasVisibles(2, 5)).toEqual([1, 2, 3, 4, 5]);
	});
	it('muchas: primera, vecinas de la actual y ultima', () => {
		expect(paginasVisibles(6, 12)).toEqual([1, '…', 5, 6, 7, '…', 12]);
		expect(paginasVisibles(1, 12)).toEqual([1, 2, '…', 12]);
	});
});
