import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { diasDeTexto, diasATexto, payloadDatos, payloadContratoNuevo, aFechaInput, etiquetaImporte } from './ficha';

describe('ficha: dias de trabajo', () => {
	it('lee "1,3," y vacio', () => {
		expect(diasDeTexto('1,3,')).toEqual([1, 3]);
		expect(diasDeTexto('')).toEqual([]);
		expect(diasDeTexto(null)).toEqual([]);
	});
	it('guarda ordenado y con la coma final de siempre', () => {
		expect(diasATexto([5, 1])).toBe('1,5,');
		expect(diasATexto([])).toBe('');
	});
});

describe('ficha: datos personales', () => {
	const data = {
		idcolaborador: 3, idsede: 4, nombres: ' ana ', apellidos: 'paz', dni: '123', telefono: null,
		sexo: 'F', profesion: undefined, f_nac: '1990-05-02', direccion: 'jr x', ciudad: 'moyobamba',
		provincia: '', cuenta: '0011', nom_banco: 'bcp', f_ingreso: '2023-03-15', correo: 'Ana@Mail.pe', estado: 0
	};
	it('fecha de nacimiento y de ingreso no se cruzan (antes f_ingreso pisaba f_nac)', () => {
		const p = payloadDatos(data);
		expect(p.f_nac).toBe('1990-05-02');
		expect(p.f_ingreso).toBe('2023-03-15');
	});
	it('solo campos de la ficha, en mayusculas salvo el correo; nulos a vacio', () => {
		const p = payloadDatos(data);
		expect(p).not.toHaveProperty('idsede');
		expect(p).not.toHaveProperty('idcolaborador');
		expect(p).not.toHaveProperty('estado');
		expect(p.nombres).toBe('ANA');
		expect(p.correo).toBe('Ana@Mail.pe');
		expect(p.telefono).toBe('');
		expect(p.profesion).toBe('');
	});
});

describe('ficha: contrato nuevo', () => {
	it('los dias elegidos ganan al "8" del borrador y no van ids viejos', () => {
		const p = payloadContratoNuevo(
			{ idcolaborador_contrato: 9, idcolaborador_contrato_detalle: 7, dias: '8', horas: '8', idsede_trabajo: 4 },
			'2026-01-02', '15', '1,2,'
		);
		expect(p.dias).toBe('1,2,');
		expect(p.fecha_empieza).toBe('2026-01-02');
		expect(p.idcolaborador).toBe('15');
		expect(p).not.toHaveProperty('idcolaborador_contrato');
		expect(p).not.toHaveProperty('idcolaborador_contrato_detalle');
	});
});

describe('ficha: fechas para <input type=date>', () => {
	it('acepta ISO y fechas ya cortas', () => {
		expect(aFechaInput('2023-03-15T00:00:00.000Z')).toBe('2023-03-15');
		expect(aFechaInput('2023-03-15')).toBe('2023-03-15');
		expect(aFechaInput(null)).toBe('');
	});
});

describe('ficha: pantallas en el kit', () => {
	const leer = (p: string) => readFileSync(join(__dirname, p), 'utf-8');
	it('runes, sin $app/stores, sin on: ni gatillos del DOM', () => {
		for (const p of ['+layout.svelte', 'datos/+page.svelte', 'contratos/+page.svelte']) {
			const s = leer(p);
			expect(s, p).toMatch(/\$(props|state)\(/);
			expect(s, p).not.toContain('$app/stores');
			expect(s, p).not.toMatch(/\son:[a-z]+=/);
			expect(s, p).not.toContain('querySelectorAll');
		}
	});
	it('contratos: sin la imagen de papel ni el "Cargando" de un segundo', () => {
		const s = leer('contratos/+page.svelte');
		expect(s).not.toContain('paper1.png');
		expect(s).not.toContain('Preload');
	});
	it('todo el panel ya esta en el kit: sin tarjeta blanca de pantallas viejas', () => {
		const s = readFileSync(join(__dirname, '../../+layout.svelte'), 'utf-8');
		expect(s).not.toContain('RUTAS_KIT');
		expect(s).not.toContain('class="tarjeta"');
	});
});

// Revision: ficha es estado de modulo. Sin limpiarlo al salir, "Nuevo empleado"
// abria con los datos de la persona anterior y al guardar la duplicaba.
describe('ficha: se limpia al salir y no se reusa vieja', () => {
	const s = readFileSync(join(__dirname, '+layout.svelte'), 'utf-8');
	it('onDestroy limpia ficha.persona', () => {
		const od = s.slice(s.indexOf('onDestroy('));
		expect(s).toContain('onDestroy(');
		expect(od.slice(0, 200)).toContain('ficha.persona = null');
	});
	it('la primera vez siempre pide (pedidoPara arranca en null)', () => {
		expect(s).toMatch(/let pedidoPara: string \| null = null/);
	});
});

// Revision: si el POST salio bien pero fallo la recarga, decia "no se pudo
// guardar" y seguia en "Crear contrato": otro clic duplicaba el contrato.
describe('contratos: guardar y recargar son pasos separados', () => {
	const s = readFileSync(join(__dirname, 'contratos/+page.svelte'), 'utf-8');
	it('la recarga tiene su propio aviso', () => {
		expect(s).toContain('Guardado, pero no se pudo actualizar la lista');
	});
});

// La planilla divide el importe segun la unidad (semanal / 7, etc.):
// el importe es lo que se le paga en ESE periodo, no el sueldo del mes.
describe('contratos: el importe es por periodo de pago', () => {
	it('la etiqueta sigue a "Se le paga"', () => {
		expect(etiquetaImporte('SEMANAL')).toBe('Cuánto gana por semana');
		expect(etiquetaImporte('QUINCENAL')).toBe('Cuánto gana por quincena');
		expect(etiquetaImporte('DIARIO')).toBe('Cuánto gana por día');
		expect(etiquetaImporte('MENSUAL')).toBe('Cuánto gana por mes');
		expect(etiquetaImporte('')).toBe('Cuánto gana por mes');
	});
	it('la pantalla ya no dice "mensual" fijo', () => {
		const src = readFileSync(join(__dirname, 'contratos/+page.svelte'), 'utf8');
		expect(src).not.toContain('Sueldo básico mensual');
		expect(src).toContain('etiquetaImporte(detalle.unidad_remuneracion)');
	});
});
