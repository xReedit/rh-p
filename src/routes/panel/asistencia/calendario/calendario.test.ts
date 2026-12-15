import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
	moverMes, tituloMes, tituloDia, huecoInicial, etiquetaNormal, estadoPersona, decidirToque,
	validarCompensacion, cambioCompensado, planDia, cfgDesdeApi, payloadConfig, marcarFeriados,
	fechaCorta, fechaHora, mesDeHoy
} from './calendario';

describe('calendario: fechas para leer', () => {
	it('dia/mes y dia/mes hora', () => {
		expect(fechaCorta('2026-12-09')).toBe('09/12');
		expect(fechaCorta(null)).toBe('');
		expect(fechaHora('2026-12-05 14:33:10')).toBe('05/12 14:33');
		expect(fechaHora('2026-12-05T14:33:10.000Z')).toBe('05/12 14:33');
		expect(fechaHora('')).toBe('');
	});
	// Antes el mes salia de toISOString (UTC): el ultimo dia del mes despues de
	// las 7 de la noche abria el mes siguiente.
	it('el mes de hoy es el de Lima, no el de UTC', () => {
		expect(mesDeHoy(new Date('2026-12-01T03:00:00Z'))).toBe('2026-11');
		expect(mesDeHoy(new Date('2026-12-01T06:00:00Z'))).toBe('2026-12');
	});
});

describe('calendario: mes', () => {
	it('mueve de mes cruzando el ano', () => {
		expect(moverMes('2026-12', 1)).toBe('2027-01');
		expect(moverMes('2026-01', -1)).toBe('2025-12');
	});
	it('titulos', () => {
		expect(tituloMes('2026-12')).toBe('Diciembre 2026');
		expect(tituloDia('2026-12-05', 'sab')).toBe('Sábado 5 de diciembre');
	});
	it('huecos antes del dia 1 para que cada dia caiga en su columna', () => {
		expect(huecoInicial({ dias: [{ dia_semana: 'mar' }] })).toBe(1);
		expect(huecoInicial({ dias: [{ dia_semana: 'dom' }] })).toBe(6);
		expect(huecoInicial(null)).toBe(0);
	});
	it('etiqueta del local como siempre', () => {
		expect(etiquetaNormal({ dia_semana: 'lun', feriado: 'Navidad' }, [])).toBe('Como siempre (cerrado por feriado)');
		expect(etiquetaNormal({ dia_semana: 'lun' }, ['lun'])).toBe('Como siempre (cerrado)');
		expect(etiquetaNormal({ dia_semana: 'mar' }, ['lun'])).toBe('Como siempre (abierto)');
		expect(etiquetaNormal(undefined, [])).toBe('Como siempre');
	});
});

describe('calendario: personal del dia', () => {
	const libre = { idcolaborador: 1, labora: false, es_descanso_trabajado: false, compensacion: null, fecha_sustituto: null };
	const trabaja = { idcolaborador: 2, labora: true, es_descanso_trabajado: false, compensacion: null, fecha_sustituto: null };

	it('estado: lo cambiado gana a lo guardado', () => {
		expect(estadoPersona(libre, undefined)).toEqual({ viene: false, extra: false, comp: null, sus: null });
		expect(estadoPersona(libre, { tipo: 'LABORABLE', compensacion: 'RECARGO', fecha_sustituto: null }))
			.toEqual({ viene: true, extra: true, comp: 'RECARGO', sus: null });
	});
	it('tildar a quien no trabajaba pregunta como se le paga; lo demas no', () => {
		expect(decidirToque(libre, true)).toBe('preguntar');
		expect(decidirToque(trabaja, true)).toBe('quitar-cambio');
		expect(decidirToque(trabaja, false)).toBe('no-viene');
		expect(decidirToque({ ...trabaja, es_descanso_trabajado: true }, true)).toBe('preguntar');
	});
	it('compensacion: valida y arma el cambio', () => {
		expect(validarCompensacion('', '', '2026-12-05')).toBe('Elige cómo se le compensa el día.');
		expect(validarCompensacion('SUSTITUTORIO', '', '2026-12-05')).toBe('Elige qué día descansa a cambio.');
		expect(validarCompensacion('SUSTITUTORIO', '2026-12-05', '2026-12-05')).toBe('No puede descansar el mismo día que trabaja.');
		expect(validarCompensacion('RECARGO', '', '2026-12-05')).toBe('');
		expect(cambioCompensado('RECARGO', '2026-12-09')).toEqual({ tipo: 'LABORABLE', compensacion: 'RECARGO', fecha_sustituto: null });
		expect(cambioCompensado('SUSTITUTORIO', '2026-12-09'))
			.toEqual({ tipo: 'LABORABLE', compensacion: 'SUSTITUTORIO', fecha_sustituto: '2026-12-09' });
	});
});

describe('calendario: guardar el dia (mismas llamadas que antes, en cadena)', () => {
	const dia = {
		fecha: '2026-12-05',
		idexcepcion_sede: 40,
		personal: [
			{ idcolaborador: 1, labora: false, idexcepcion: null },
			{ idcolaborador: 2, labora: true, idexcepcion: 77 }
		]
	};
	it('sin motivo no se puede abrir ni cerrar', () => {
		expect(planDia(dia, 'cierra', '  ', {}).error).toBe('Escribe el motivo del cambio.');
	});
	it('volver a normal borra la excepcion del local', () => {
		expect(planDia(dia, 'normal', '', {}).ops).toEqual([{ borrar: 40 }]);
	});
	it('cerrar el local guarda la excepcion con idcolaborador 0', () => {
		expect(planDia(dia, 'cierra', ' Fumigacion ', {}).ops).toEqual([
			{ guardar: { fecha: '2026-12-05', idcolaborador: 0, tipo: 'NO_LABORABLE', motivo: 'Fumigacion' } }
		]);
	});
	it('personas: viene en su dia libre, y volver a lo normal borra', () => {
		const r = planDia({ ...dia, idexcepcion_sede: null }, 'normal', '', {
			1: { tipo: 'LABORABLE', compensacion: 'RECARGO', fecha_sustituto: null },
			2: { tipo: 'LABORABLE', compensacion: null, fecha_sustituto: null }
		});
		expect(r.ops).toEqual([
			{ guardar: { fecha: '2026-12-05', idcolaborador: 1, tipo: 'LABORABLE', motivo: 'Viene en su dia libre',
				compensacion: 'RECARGO', fecha_sustituto: '' } },
			{ borrar: 77 }
		]);
	});
	it('no viene', () => {
		const r = planDia({ ...dia, idexcepcion_sede: null }, 'normal', '', {
			2: { tipo: 'NO_LABORABLE', compensacion: null, fecha_sustituto: null }
		});
		expect(r.ops).toEqual([{ guardar: { fecha: '2026-12-05', idcolaborador: 2, tipo: 'NO_LABORABLE', motivo: 'No viene',
			compensacion: '', fecha_sustituto: '' } }]);
	});
	it('nada que hacer', () => {
		expect(planDia({ ...dia, idexcepcion_sede: null }, 'normal', '', {}).ops).toEqual([]);
	});
});

describe('calendario: configuracion del local', () => {
	const api = {
		anio: 2026, dias_cierre: ['lun'], feriados: [{ fecha: '2026-07-28', labora: true }, { fecha: '2026-12-25', labora: false }],
		feriado_recargo_pct: 0, descanso_trabajado: 'RECARGO', descanso_recargo_pct: 100,
		marcador_personas: null, marcador_personas_auto: 12
	};
	it('lee lo que manda la API', () => {
		const { cfg, cierre } = cfgDesdeApi(api);
		expect(cfg.feriado_extra).toBe(false);
		expect(cfg.feriado_recargo_pct).toBe(100);
		expect(cfg.marcador_auto).toBe(true);
		expect(cfg.marcador_personas).toBe(12);
		expect(cierre.lun).toBe(true);
		expect(cierre.mar).toBe(false);
	});
	it('arma el mismo cuerpo que antes', () => {
		const { cfg, cierre } = cfgDesdeApi(api);
		expect(payloadConfig(cfg, cierre)).toEqual({
			anio: 2026, dias_cierre: ['lun'], feriados_labora: ['2026-07-28'], feriados_total: 2,
			feriado_recargo_pct: 0, descanso_trabajado: 'RECARGO', descanso_recargo_pct: 100, marcador_personas: null
		});
		const manual = { ...cfg, feriado_extra: true, feriado_recargo_pct: '50', marcador_auto: false, marcador_personas: '20' };
		expect(payloadConfig(manual, cierre)).toMatchObject({ feriado_recargo_pct: 50, marcador_personas: 20 });
	});
	it('no se pueden cerrar los siete dias', () => {
		const { cfg } = cfgDesdeApi(api);
		const todos = { lun: true, mar: true, mie: true, jue: true, vie: true, sab: true, dom: true };
		expect(payloadConfig(cfg, todos)).toEqual({ error: 'No se pueden cerrar los siete días.' });
	});
	it('marcar todos los feriados no toca el original', () => {
		const f = [{ fecha: 'a', labora: false }];
		expect(marcarFeriados(f, true)).toEqual([{ fecha: 'a', labora: true }]);
		expect(f[0].labora).toBe(false);
	});
});

describe('calendario: pantalla en el kit', () => {
	const s = readFileSync(join(__dirname, '+page.svelte'), 'utf-8');
	it('runes, sin $app/stores, sin on: ni gatillos del DOM', () => {
		expect(s).toMatch(/\$state\(/);
		expect(s).not.toContain('$app/stores');
		expect(s).not.toMatch(/\son:[a-z]+=/);
		expect(s).not.toMatch(/export let /);
		expect(s).not.toContain('querySelectorAll');
	});
	it('usa el kit y no el overlay ni modales propios', () => {
		for (const p of ['Drawer', 'Button', 'IconButton', 'Field']) expect(s).toContain(`<${p}`);
		expect(s).not.toContain('Preload');
		expect(s).not.toContain('fixed inset-0');
		expect(s).toContain('ui-esqueleto');
	});
	it('sin tocar el checkbox a mano: el tilde sale del estado', () => {
		expect(s).not.toContain('HTMLInputElement');
	});
	it('error de carga con Reintentar y sin rayas largas', () => {
		expect(s).toContain('Reintentar');
		expect(s).not.toContain('—');
	});
	it('los endpoints no cambian', () => {
		for (const e of ['calendario/${mes}', 'calendario/dia/${pedido}', "'calendario/excepcion'", 'calendario/excepcion/${',
			"getData('asistencia-rrhh', 'configuracion')", "postDataJSON('asistencia-rrhh', 'configuracion'",
			'feriados/${', "postDataJSON('asistencia-rrhh', 'feriados'", "getData('asistencia-rrhh', 'bitacora')"]) {
			expect(s, e).toContain(e);
		}
	});
});
