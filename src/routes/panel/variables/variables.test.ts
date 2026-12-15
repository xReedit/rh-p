import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
	TIPOS,
	pestanaActiva,
	valorTexto,
	afectaA,
	formDesde,
	elegirModo,
	modo,
	validar,
	payloadVariable,
	idNuevo
} from './variables';

describe('variables: pestañas', () => {
	it('cada ruta marca su pestaña; otra ruta no marca ninguna', () => {
		expect(pestanaActiva('/panel/variables/ingresos')).toBe(0);
		expect(pestanaActiva('/panel/variables/descuentos')).toBe(1);
		expect(pestanaActiva('/panel/variables/aportes/')).toBe(2);
		expect(pestanaActiva('/panel/variables/list')).toBe(-1);
	});
	it('los tipos son los de la API: 1 ingreso, 2 descuento, 3 aporte', () => {
		expect(TIPOS[1].ruta).toBe('/panel/variables/ingresos');
		expect(TIPOS[2].ruta).toBe('/panel/variables/descuentos');
		expect(TIPOS[3].ruta).toBe('/panel/variables/aportes');
		expect(TIPOS[2].afecta).toMatch(/resta/i);
	});
});

describe('variables: lo que se ve en la tabla', () => {
	it('porcentaje con %, importe fijo sin numero', () => {
		expect(valorTexto({ porcentaje: '1', valor: '10' })).toBe('10%');
		expect(valorTexto({ porcentaje: 1, valor: 8.5 })).toBe('8.5%');
		expect(valorTexto({ porcentaje: '0', valor: '0' })).toBe('');
	});
	it('a que se suma o resta; sin variable global no revienta', () => {
		expect(afectaA({ variables_globales: { descripcion: 'SUELDO BASICO' } })).toBe('SUELDO BASICO');
		expect(afectaA({ variables_globales: null })).toBe('');
		expect(afectaA({})).toBe('');
	});
});

describe('variables: formulario', () => {
	it('nuevo arranca en porcentaje con el valor editable (antes venia porcentaje Y fijo a la vez)', () => {
		const f = formDesde(null);
		expect(f.porcentaje).toBe('1');
		expect(f.fijo).toBe('0');
		expect(modo(f)).toBe('porcentaje');
		expect(f.descripcion).toBe('');
	});
	it('al editar toma lo guardado', () => {
		const f = formDesde({ descripcion: 'BONO', porcentaje: '0', fijo: '1', valor: '0', idvariables_globales: 4 });
		expect(modo(f)).toBe('fijo');
		expect(f.idvariables_globales).toBe(4);
	});
	it('elegir modo pone porcentaje y fijo como antes, sin tocar el original', () => {
		const f = formDesde(null);
		const g = elegirModo(f, 'fijo');
		expect(g).toMatchObject({ porcentaje: '0', fijo: '1' });
		expect(f.fijo).toBe('0');
		expect(elegirModo(g, 'porcentaje')).toMatchObject({ porcentaje: '1', fijo: '0' });
	});
	it('pide nombre, a que se aplica y el porcentaje', () => {
		const e = validar({ descripcion: ' ', porcentaje: '1', fijo: '0', valor: null, idvariables_globales: 0 });
		expect(e.descripcion).toBeTruthy();
		expect(e.valor).toBeTruthy();
		expect(e.idvariables_globales).toBeTruthy();
	});
	it('con importe fijo no pide valor', () => {
		const e = validar({ descripcion: 'BONO', porcentaje: '0', fijo: '1', valor: '', idvariables_globales: 2 });
		expect(e).toEqual({});
	});
});

describe('variables: lo que se envia (mismo payload que antes)', () => {
	it('nuevo: campos de siempre, descripcion en mayusculas y valor en texto', () => {
		const p = payloadVariable(
			{ descripcion: 'bono noche', porcentaje: '1', fijo: '0', valor: 12, idvariables_globales: 3 },
			2,
			null
		);
		expect(p).toEqual({
			descripcion: 'BONO NOCHE',
			porcentaje: '1',
			fijo: '0',
			valor: '12',
			idtipo_variable: 2,
			leyenda: '',
			idvariables_globales: 3
		});
	});
	it('importe fijo sin valor manda "0" como antes', () => {
		const p = payloadVariable({ descripcion: 'x', porcentaje: '0', fijo: '1', valor: '', idvariables_globales: 3 }, 1, null);
		expect(p.valor).toBe('0');
	});
	it('editar: la fila sin los campos de vista ni las relaciones, con los cambios', () => {
		const original = {
			idvariables: 9, idorg: 5, estado: 0, leyenda: 'L', descripcion: 'OLD', porcentaje: '1', fijo: '0', valor: '5',
			idtipo_variable: 2, idvariables_globales: 1,
			tipo_variable: { idtipo_variable: 2 }, variables_globales: { descripcion: 'X' }, valor_afecta: '5%', afecta_a: 'X'
		};
		const p = payloadVariable(
			{ descripcion: 'afp', porcentaje: '1', fijo: '0', valor: 13, idvariables_globales: 2 },
			2,
			original
		);
		expect(p).toEqual({
			idvariables: 9, idorg: 5, estado: 0, leyenda: 'L', descripcion: 'AFP', porcentaje: '1', fijo: '0', valor: '13',
			idtipo_variable: 2, idvariables_globales: 2
		});
		expect(original.descripcion).toBe('OLD');
	});
	it('el tipo es el de la pestaña: editar un descuento no lo vuelve ingreso', () => {
		const p = payloadVariable(
			{ descripcion: 'x', porcentaje: '1', fijo: '0', valor: 1, idvariables_globales: 1 },
			2,
			{ idvariables: 1, idtipo_variable: 2 }
		);
		expect(p.idtipo_variable).toBe(2);
	});
});

describe('variables: fila recien creada', () => {
	it('encuentra el id que no estaba antes', () => {
		expect(idNuevo([1, 2], [{ idvariables: 1 }, { idvariables: 7 }, { idvariables: 2 }])).toBe(7);
		expect(idNuevo([1], [{ idvariables: 1 }])).toBeNull();
	});
});

describe('variables: pantallas en el kit', () => {
	const leer = (p: string) => readFileSync(join(__dirname, p), 'utf-8');
	const svelte = ['+layout.svelte', 'ListaVariables.svelte', 'ingresos/+page.svelte', 'descuentos/+page.svelte', 'aportes/+page.svelte'];

	it('runes, sin $app/stores, sin on:, sin export let ni gatillos del DOM', () => {
		for (const p of svelte) {
			const s = leer(p);
			expect(s, p).not.toContain('$app/stores');
			expect(s, p).not.toMatch(/\son:[a-z]+=/);
			expect(s, p).not.toMatch(/export let /);
			expect(s, p).not.toContain('querySelectorAll');
			expect(s, p).not.toContain('createEventDispatcher');
		}
		expect(leer('+layout.svelte')).toMatch(/\$props\(/);
		expect(leer('ListaVariables.svelte')).toMatch(/\$state\(/);
	});
	it('sin gridjs, sweetalert ni el modal viejo', () => {
		for (const p of svelte) {
			const s = leer(p);
			expect(s, p).not.toMatch(/gridjs/);
			expect(s, p).not.toMatch(/swal/i);
			expect(s, p).not.toContain('Add-variable');
			expect(s, p).not.toContain('IdVariableStorage');
		}
	});
	it('la lista usa las piezas del kit', () => {
		const s = leer('ListaVariables.svelte');
		for (const p of ['DataTable', 'Drawer', 'Field', 'IconButton', 'Button']) expect(s).toContain(`<${p}`);
		expect(s).toContain('avisar(');
	});
	it('cada pestaña fija su tipo (antes dependia de un store global)', () => {
		expect(leer('ingresos/+page.svelte')).toContain('tipo={1}');
		expect(leer('descuentos/+page.svelte')).toContain('tipo={2}');
		expect(leer('aportes/+page.svelte')).toContain('tipo={3}');
	});
	it('pestañas con raya animada y page de $app/state', () => {
		const s = leer('+layout.svelte');
		expect(s).toContain("from '$app/state'");
		expect(s).toContain('class="raya"');
		expect(s).toContain('aria-current');
	});
	it('/panel/variables/list lleva a Ingresos', () => {
		expect(leer('list/+page.ts')).toMatch(/redirect\(\s*30[278],\s*'\/panel\/variables\/ingresos'\)/);
	});
	it('guardar y recargar son pasos separados', () => {
		expect(leer('ListaVariables.svelte')).toContain('Guardado, pero no se pudo actualizar la lista');
	});
});
