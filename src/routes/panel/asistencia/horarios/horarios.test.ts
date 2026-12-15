import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
	gridVacio, breakDe, horarioTexto, cruzaMedianoche, leerGrid, tolValida, replicar,
	contarAlcance, cuerpoMasivo, payloadIndividual, resumenHorarios
} from './horarios';

const sinBreak = { hay: false, ini: '15:00', fin: '18:00' };

describe('horarios: texto de la tabla', () => {
	it('agrupa dias seguidos con el mismo tramo', () => {
		const h = {
			lun: [{ e: '08:00', s: '17:00' }], mar: [{ e: '08:00', s: '17:00' }], mie: [{ e: '08:00', s: '17:00' }],
			sab: { e: '10:00', s: '14:00' }
		};
		expect(horarioTexto(h)).toBe('Lun-Mié 08:00-17:00 · Sáb 10:00-14:00');
	});
	it('con break muestra los dos tramos', () => {
		expect(horarioTexto({ vie: [{ e: '11:00', s: '15:00' }, { e: '18:00', s: '23:00' }] }))
			.toBe('Vie 11:00-15:00 y 18:00-23:00');
	});
	it('sin horario', () => {
		expect(horarioTexto(null)).toBe('Sin horario');
		expect(horarioTexto({})).toBe('Sin horario');
	});
	it('cruza medianoche si la salida no es mayor que la entrada', () => {
		expect(cruzaMedianoche({ lun: [{ e: '18:00', s: '02:00' }] })).toBe(true);
		expect(cruzaMedianoche({ lun: [{ e: '08:00', s: '17:00' }] })).toBe(false);
		expect(cruzaMedianoche(null)).toBe(false);
	});
});

describe('horarios: del guardado al formulario', () => {
	it('con break, entrada y salida del dia son la del primer y ultimo tramo', () => {
		const h = { lun: [{ e: '11:00', s: '15:00' }, { e: '18:00', s: '23:00' }] };
		const g = gridVacio(h);
		expect(g.lun).toEqual({ activo: true, e: '11:00', s: '23:00' });
		expect(g.mar).toEqual({ activo: false, e: '08:00', s: '17:00' });
		expect(breakDe(h)).toEqual({ hay: true, ini: '15:00', fin: '18:00' });
	});
	it('sin break', () => {
		expect(breakDe({ lun: { e: '08:00', s: '17:00' } })).toEqual(sinBreak);
		expect(breakDe(null)).toEqual(sinBreak);
	});
});

describe('horarios: leer el formulario (mismas reglas que el POS)', () => {
	it('sin break: un tramo por dia marcado', () => {
		const g = gridVacio();
		g.lun = { activo: true, e: '08:00', s: '17:00' };
		const r = leerGrid(g, sinBreak);
		expect(r).toEqual({ horario: { lun: [{ e: '08:00', s: '17:00' }] }, vacio: false, error: '' });
	});
	it('ningun dia: vacio', () => {
		expect(leerGrid(gridVacio(), sinBreak).vacio).toBe(true);
	});
	it('con break parte el dia en dos', () => {
		const g = gridVacio();
		g.mar = { activo: true, e: '11:00', s: '23:00' };
		const r = leerGrid(g, { hay: true, ini: '15:00', fin: '18:00' });
		expect(r.horario.mar).toEqual([{ e: '11:00', s: '15:00' }, { e: '18:00', s: '23:00' }]);
	});
	it('errores dicen el dia', () => {
		const g = gridVacio();
		g.mie = { activo: true, e: '08:00', s: '08:00' };
		expect(leerGrid(g, sinBreak).error).toBe('En Miércoles la entrada y la salida son iguales.');
		g.mie = { activo: true, e: '08:00', s: '20:00' };
		expect(leerGrid(g, { hay: true, ini: '07:00', fin: '09:00' }).error).toContain('Miércoles');
		g.mie = { activo: true, e: '18:00', s: '02:00' };
		expect(leerGrid(g, { hay: true, ini: '20:00', fin: '21:00' }).error).toContain('medianoche');
	});
	it('break al reves', () => {
		const g = gridVacio();
		g.lun = { activo: true, e: '08:00', s: '20:00' };
		expect(leerGrid(g, { hay: true, ini: '16:00', fin: '15:00' }).error).toBe('El break termina antes de empezar.');
	});
	it('tolerancia entre 0 y 240', () => {
		expect(tolValida(0)).toBe(true);
		expect(tolValida(240)).toBe(true);
		expect(tolValida(241)).toBe(false);
		expect(tolValida(-1)).toBe(false);
		expect(tolValida('abc')).toBe(false);
	});
});

describe('horarios: copiar el horario a todos los dias', () => {
	it('copia el primer dia marcado a los demas marcados, sin tocar el original', () => {
		const g = gridVacio();
		g.lun = { activo: true, e: '09:00', s: '18:00' };
		g.mie = { activo: true, e: '07:00', s: '12:00' };
		const r = replicar(g);
		expect(r.mie).toEqual({ activo: true, e: '09:00', s: '18:00' });
		expect(r.mar.activo).toBe(false);
		expect(g.mie.e).toBe('07:00');
	});
});

describe('horarios: horario para varios', () => {
	const personal = [{ idcolaborador: 1, idarea: 3 }, { idcolaborador: 2, idarea: 3 }, { idcolaborador: 3, idarea: null }];
	it('cuenta a cuantos alcanza antes de aplicar', () => {
		expect(contarAlcance('todos', personal, [], 1)).toBe(3);
		expect(contarAlcance('seleccion', personal, [1], 1)).toBe(1);
		expect(contarAlcance('area:3', personal, [], 1)).toBe(2);
		expect(contarAlcance('area:0', personal, [], 1)).toBe(1);
	});
	it('arma el mismo cuerpo que antes', () => {
		const h = { lun: [{ e: '08:00', s: '17:00' }] };
		expect(cuerpoMasivo('todos', h, '15', [1])).toEqual({ horario_semanal: h, tolerancia_min: 15, alcance: 'todos' });
		expect(cuerpoMasivo('seleccion', h, 10, [1, 2])).toEqual({ horario_semanal: h, tolerancia_min: 10, alcance: 'seleccion', ids: [1, 2] });
		expect(cuerpoMasivo('area:3', null, 10, [])).toEqual({ horario_semanal: null, tolerancia_min: 10, alcance: 'area', idarea: 3 });
		expect(cuerpoMasivo('area:0', h, 10, [])).toMatchObject({ alcance: 'area', idarea: null });
	});
	it('individual: el area vacia se manda como null para poder quitarla', () => {
		const h = { lun: [{ e: '08:00', s: '17:00' }] };
		expect(payloadIndividual({ horario: h, vacio: false }, 5, '')).toEqual({ horario_semanal: h, tolerancia_min: 5, idarea: null });
		expect(payloadIndividual({ horario: {}, vacio: true }, '5', '7')).toEqual({ horario_semanal: null, tolerancia_min: 5, idarea: 7 });
	});
	it('resumen de la cabecera', () => {
		const p = [
			{ horario_semanal: { lun: [{ e: '08:00', s: '17:00' }] } },
			{ horario_semanal: null },
			{ horario_semanal: {} }
		];
		expect(resumenHorarios(p)).toEqual({ personal: 3, conHorario: 1, sinHorario: 2 });
	});
});

describe('horarios: pantalla en el kit', () => {
	const s = readFileSync(join(__dirname, '+page.svelte'), 'utf-8');
	it('runes, sin $app/stores, sin on: ni gatillos del DOM', () => {
		expect(s).toMatch(/\$state\(/);
		expect(s).not.toContain('$app/stores');
		expect(s).not.toMatch(/\son:[a-z]+=/);
		expect(s).not.toMatch(/export let /);
		expect(s).not.toContain('querySelectorAll');
	});
	it('usa el kit y no el overlay ni modales propios', () => {
		for (const p of ['DataTable', 'Drawer', 'Button', 'IconButton', 'StatCard']) expect(s).toContain(`<${p}`);
		expect(s).not.toContain('Preload');
		expect(s).not.toContain('fixed inset-0');
	});
	it('error de carga con Reintentar y sin rayas largas', () => {
		expect(s).toContain('Reintentar');
		expect(s).not.toContain('—');
	});
	it('los endpoints no cambian', () => {
		expect(s).toContain("getData('asistencia-rrhh', 'personal')");
		expect(s).toContain("getData('asistencia-rrhh', 'areas')");
		expect(s).toContain('personal/${c.idcolaborador}/horario');
		expect(s).toContain("postDataJSON('asistencia-rrhh', 'personal/horario-masivo'");
	});
});

// Revision: con la confirmacion abierta se podia cambiar el formulario y se mandaba lo de antes.
describe('horarios: el formulario se congela mientras se confirma', () => {
	it('fieldset deshabilitado con confirmar abierto', () => {
		const s = readFileSync(join(__dirname, '+page.svelte'), 'utf8');
		expect(s).toContain('<fieldset class="form" disabled={guardando || !!confirmar}>');
	});
	it('tolerancia vacia no vale 0', () => {
		expect(tolValida(null)).toBe(false);
		expect(tolValida('')).toBe(false);
		expect(tolValida(' ')).toBe(false);
		expect(tolValida(0)).toBe(true);
		expect(tolValida('10')).toBe(true);
	});
});
