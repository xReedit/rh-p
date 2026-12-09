import { describe, it, expect } from 'vitest';
import { filtrar, paginar } from './tabla';

const gente = [
	{ n: 'María Quispe', dni: '45872311' },
	{ n: 'José Ramírez', dni: '70125548' },
	{ n: 'Ana Torres', dni: '48820991' }
];
const campos = (f: { n: string; dni: string }) => [f.n, f.dni];

describe('filtrar', () => {
	it('sin tildes ni mayusculas', () => {
		expect(filtrar(gente, 'MARIA', campos).map((f) => f.n)).toEqual(['María Quispe']);
		expect(filtrar(gente, 'ramírez', campos).length).toBe(1);
	});
	it('por DNI parcial', () => {
		expect(filtrar(gente, '7012', campos).map((f) => f.n)).toEqual(['José Ramírez']);
	});
	it('busqueda vacia devuelve todo', () => {
		expect(filtrar(gente, '  ', campos)).toHaveLength(3);
	});
});

describe('paginar', () => {
	const filas = Array.from({ length: 16 }, (_, i) => i + 1);
	it('ultima pagina con el resto', () => {
		const p = paginar(filas, 3, 7);
		expect(p.filas).toEqual([15, 16]);
		expect([p.desde, p.hasta, p.total, p.paginas]).toEqual([15, 16, 16, 3]);
	});
	it('pagina fuera de rango se ajusta', () => {
		expect(paginar(filas, 9, 7).pagina).toBe(3);
		expect(paginar(filas, 0, 7).pagina).toBe(1);
	});
	it('sin filas', () => {
		const p = paginar([], 1, 7);
		expect([p.desde, p.hasta, p.paginas, p.filas.length]).toEqual([0, 0, 1, 0]);
	});
});
