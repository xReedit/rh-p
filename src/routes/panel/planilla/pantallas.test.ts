import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

// Planilla en el diseño A (kit Svelte 5).
const leer = (p: string) => readFileSync(join(__dirname, p), 'utf-8');
const PANTALLAS = ['+layout.svelte', 'list/+page.svelte', 'boleta-pago/+page.svelte', 'configuracion/+page.svelte', 'costo/+page.svelte'];

describe('planilla: pantallas en el kit', () => {
	it('runes, sin $app/stores, sin on:, sin export let ni lectura del DOM', () => {
		for (const p of PANTALLAS) {
			const s = leer(p);
			expect(s, p).toMatch(/\$(props|state)\(/);
			expect(s, p).not.toContain('$app/stores');
			expect(s, p).not.toMatch(/\son:[a-z]+=/);
			expect(s, p).not.toMatch(/export let /);
			expect(s, p).not.toContain('querySelectorAll');
			expect(s, p).not.toContain('getElementById');
			expect(s, p).not.toContain('<slot');
		}
	});
	it('sin overlay de carga, sweetalert, gridjs ni modal viejo', () => {
		for (const p of PANTALLAS) {
			const s = leer(p);
			expect(s, p).not.toContain('Preload');
			expect(s, p).not.toContain('mi.swal');
			expect(s, p).not.toContain('gridjs');
			expect(s, p).not.toContain('components/Modal');
			expect(s, p).not.toContain('List-Variable');
			expect(s, p).not.toContain('—');
		}
	});
	it('usan las piezas del kit', () => {
		expect(leer('list/+page.svelte')).toContain('<DataTable');
		expect(leer('list/+page.svelte')).toContain('<StatCard');
		expect(leer('costo/+page.svelte')).toContain('<DataTable');
		expect(leer('configuracion/+page.svelte')).toContain('<Seccion');
		expect(leer('boleta-pago/+page.svelte')).toContain('<Drawer');
	});
	it('errores de red con Reintentar', () => {
		for (const p of ['list/+page.svelte', 'boleta-pago/+page.svelte', 'configuracion/+page.svelte', 'costo/+page.svelte']) {
			expect(leer(p), p).toContain('Reintentar');
		}
	});
});

describe('planilla: textos', () => {
	it('sin faltas de los textos viejos', () => {
		const todo = PANTALLAS.map(leer).join('\n');
		for (const t of ['Suledo', 'Renumerecion', 'Incio', 'Obervaciones', 'WhastApp']) expect(todo).not.toContain(t);
	});
	it('el sueldo base no se rotula como mensual fijo (el importe es por su unidad de pago)', () => {
		expect(leer('list/+page.svelte')).not.toMatch(/B[aá]sica Mensual|Pagado Mensual/);
		expect(leer('list/+page.svelte')).toContain('porUnidad(');
		expect(leer('boleta-pago/+page.svelte')).toContain('porUnidad(');
	});
});

describe('boleta: impresion', () => {
	const s = leer('boleta-pago/+page.svelte');
	it('se imprime con @media print, sin menu lateral ni botones', () => {
		expect(s).toContain('@media print');
		expect(s).toContain('no-imprimir');
		expect(s).toMatch(/body:has\(#boleta-imprimir\)/);
		expect(s).toContain('window.print()');
	});
	it('sin datos de pension inventados (AFP / Rimac / CUSPP fijos en el codigo)', () => {
		expect(s).not.toContain('132132132');
		expect(s).not.toContain('Rimac');
	});
});

// Antes, tras el primer cierre no se guardaba el id del cierre creado: abrir
// y volver a cerrar en la misma visita hacia otro "create" (cierre duplicado).
describe('boleta: cierre del periodo', () => {
	const s = leer('boleta-pago/+page.svelte');
	it('despues de crear el cierre se trae su id', () => {
		const f = s.slice(s.indexOf('async function guardarCierre'));
		expect(f.slice(0, 1400)).toContain('refrescarIdCierre()');
	});
	it('observaciones por bind, no leidas del DOM', () => {
		expect(s).toContain('bind:value={observacionesCierre}');
	});
});
