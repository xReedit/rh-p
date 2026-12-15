import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
	hoyLima,
	inicioMes,
	rangoInvalido,
	minutosATexto,
	estadoDe,
	limpiar,
	lineasReporte,
	lineasJornada,
	contenidoCsv,
	notaDia,
	numerar
} from './asistencia';

describe('asistencia: fechas', () => {
	it('hoy es el dia de Lima, no el de UTC (de noche UTC ya es manana)', () => {
		// 21:00 del 14 en Lima = 02:00 del 15 en UTC
		expect(hoyLima(new Date('2026-12-15T02:00:00Z'))).toBe('2026-12-14');
		expect(hoyLima(new Date('2026-12-15T15:00:00Z'))).toBe('2026-12-15');
	});
	it('el periodo por defecto arranca el 1 del mes', () => {
		expect(inicioMes('2026-12-15')).toBe('2026-12-01');
	});
	it('desde despues de hasta no vale', () => {
		expect(rangoInvalido('2026-12-10', '2026-12-01')).toBe(true);
		expect(rangoInvalido('2026-12-01', '2026-12-10')).toBe(false);
		expect(rangoInvalido('2026-12-01', '2026-12-01')).toBe(false);
		expect(rangoInvalido('', '2026-12-01')).toBe(false);
	});
});

describe('asistencia: textos', () => {
	it('minutos a texto sin "0 min" de relleno', () => {
		expect(minutosATexto(0)).toBe('0');
		expect(minutosATexto(45)).toBe('45 min');
		expect(minutosATexto(180)).toBe('3 h');
		expect(minutosATexto(135)).toBe('2 h 15 min');
	});
	it('estado del dia con su tono; uno desconocido se muestra tal cual', () => {
		expect(estadoDe('FALTA')).toEqual({ txt: 'Falta', tono: 'peligro' });
		expect(estadoDe('COMPLETO').tono).toBe('exito');
		expect(estadoDe('INCOMPLETO')).toEqual({ txt: 'Sin salida', tono: 'aviso' });
		expect(estadoDe('PENDIENTE').txt).toBe('No llegó aún');
		expect(estadoDe('RARO')).toEqual({ txt: 'RARO', tono: 'neutro' });
	});
	it('nota de un dia del detalle', () => {
		expect(notaDia({ descanso_trabajado: 1 })).toBe('descanso trabajado');
		expect(notaDia({ categoria: 'DESCANSO_MEDICO' })).toBe('descanso medico');
		expect(notaDia({ motivo: 'olvido' })).toBe('olvido');
		expect(notaDia({ motivo: 'olvido', manual: 1 })).toBe('olvido · manual');
		expect(notaDia({})).toBe('');
	});
	it('numerar da una clave estable aunque la fila no traiga id', () => {
		const n = numerar([{ a: 1 }, { a: 2 }]);
		expect(n.map((f) => f._i)).toEqual([0, 1]);
		expect(n[1].a).toBe(2);
	});
});

describe('asistencia: CSV (mismo archivo que antes)', () => {
	it('limpiar saca el separador y los saltos', () => {
		expect(limpiar('a;b\nc')).toBe('a b c');
		expect(limpiar(null)).toBe('');
		expect(limpiar(0)).toBe('0');
	});
	it('reporte del periodo: cabecera y fila con coma decimal', () => {
		const l = lineasReporte({
			filas: [{
				nombres: 'Ana; Paz', dni: '123', area: null, dias_esperados: 26, asistencias: 24, tardanzas: 2,
				tardanza_min_total: 15, faltas: 1, dias_incompletos: 1, descansos_trabajados: 0, feriados_trabajados: 1,
				dias_pagados_sin_trabajar: 0, dias_sin_goce: 0, marcas_manuales: 3, horas_trabajadas: 190.5,
				sobretiempo_min: 40
			}]
		});
		expect(l[0]).toBe('Colaborador;DNI;Area;Dias esperados;Asistencias;Tardanzas;Minutos tarde;Faltas;' +
			'Dias sin salida;Descansos trabajados;Feriados trabajados;Dias pagados sin trabajar;Dias sin goce;' +
			'Marcas manuales;Horas trabajadas;Minutos extra');
		expect(l[1]).toBe('Ana  Paz;123;;26;24;2;15;1;1;0;1;0;0;3;190,5;40');
	});
	it('registro de jornada: lleva al empleador arriba', () => {
		const l = lineasJornada({
			desde: '2026-12-01', hasta: '2026-12-15',
			empleador: { razon_social: 'Resto SAC', ruc: '20123', sede: 'Centro', direccion: 'Jr. Uno' },
			filas: [
				{ fecha: '2026-12-01', nombres: 'Ana', dni: '1', area: 'Cocina', hora_entrada: '08:00',
					hora_salida: '16:00', horas: 7.5, tardanza_min: 0, metodo: 'QR', observacion: null },
				{ fecha: '2026-12-02', nombres: 'Ana', dni: '1', area: 'Cocina', hora_entrada: null,
					hora_salida: null, horas: null, tardanza_min: null, metodo: null, observacion: 'Falta' }
			]
		});
		expect(l.slice(0, 7)).toEqual([
			'Registro de control de asistencia (D.S. 004-2006-TR)',
			'Empleador;Resto SAC',
			'RUC;20123',
			'Establecimiento;Centro;Jr. Uno',
			'Periodo;2026-12-01;2026-12-15',
			'',
			'Fecha;Trabajador;DNI;Area;Entrada;Salida;Horas;Tardanza (min);Registro;Observacion'
		]);
		expect(l[7]).toBe('2026-12-01;Ana;1;Cocina;08:00;16:00;7,5;0;QR;');
		expect(l[8]).toBe('2026-12-02;Ana;1;Cocina;;;;;;Falta');
	});
	it('BOM + CRLF para que Excel en espanol lo abra bien', () => {
		const c = contenidoCsv(['a;b', 'c;d']);
		expect(c.charCodeAt(0)).toBe(0xfeff);
		expect(c.slice(1)).toBe('a;b\r\nc;d');
	});
});

describe('asistencia: pantalla en el kit', () => {
	const s = readFileSync(join(__dirname, '+page.svelte'), 'utf-8');
	it('runes, sin $app/stores, on:, Preload ni gatillos del DOM', () => {
		expect(s).toMatch(/\$state\(/);
		expect(s).not.toContain('$app/stores');
		expect(s).not.toMatch(/\son:[a-z]+=/);
		expect(s).not.toMatch(/export let /);
		expect(s).not.toContain('Preload');
		expect(s).not.toContain('querySelectorAll');
	});
	it('usa las piezas del kit', () => {
		for (const p of ['DataTable', 'Drawer', 'Segmented', 'StatCard', 'Field']) expect(s).toContain(`<${p}`);
	});
	it('hoy sale de Lima, no de toISOString', () => {
		expect(s).not.toContain('toISOString');
		expect(s).toContain('hoyLima(');
	});
	it('los accesos a las otras pantallas pasaron a las pestañas del layout', () => {
		expect(s).not.toContain('class="accesos"');
		const p = readFileSync(join(__dirname, 'pestanas.ts'), 'utf-8');
		for (const r of ['horarios', 'calendario', 'ausencias', 'ficha', 'planilla'])
			expect(p).toContain(`/panel/asistencia/${r}`);
		// El enlace a la ficha de cada persona se queda en la pantalla.
		expect(s).toContain('/panel/asistencia/ficha?id=');
	});
	it('mismas llamadas a la API', () => {
		expect(s).toContain("getData('asistencia-rrhh', `dia/${");
		expect(s).toContain("getData('asistencia-rrhh', `reporte/${");
		expect(s).toContain("getData('asistencia-rrhh', `registro-jornada/${");
	});
	it('un error de carga ofrece Reintentar', () => {
		expect(s).toContain('Reintentar');
	});
});
