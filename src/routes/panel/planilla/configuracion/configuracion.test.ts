import { describe, it, expect } from 'vitest';
import { cuerpoGuardar, avisoGuardado, nivel } from './configuracion';

const cfg = {
	regimen_laboral: 'MICRO',
	rmv: 1130,
	frecuencia_pago: 'SEMANAL',
	semana_empieza: 5,
	sobretiempo_min_umbral: 15,
	interruptores: [
		{ campo: 'usa_cts', activo: true },
		{ campo: 'usa_essalud', activo: false }
	]
};

describe('configuracion: lo que se manda al guardar', () => {
	it('regimen igual: van los interruptores como estan en pantalla', () => {
		expect(cuerpoGuardar(cfg, 'MICRO')).toEqual({
			regimen_laboral: 'MICRO', rmv: 1130, frecuencia_pago: 'SEMANAL', semana_empieza: 5,
			usa_cts: true, usa_essalud: false, sobretiempo_min_umbral: 15
		});
	});
	it('regimen cambiado: los interruptores los decide el servidor', () => {
		const c = cuerpoGuardar({ ...cfg, regimen_laboral: 'PEQUENA' }, 'MICRO');
		expect(c).not.toHaveProperty('usa_cts');
		expect(c).not.toHaveProperty('usa_essalud');
		expect(c.regimen_laboral).toBe('PEQUENA');
	});
});

describe('configuracion: avisos', () => {
	it('si cambio el regimen avisa que se ajustaron los beneficios', () => {
		expect(avisoGuardado('MICRO', 'PEQUENA')).toContain('Se ajustaron CTS');
		expect(avisoGuardado('MICRO', 'MICRO')).toBe('Configuración guardada');
		expect(avisoGuardado('', 'MICRO')).toBe('Configuración guardada');
	});
	it('nivel de la planilla', () => {
		expect(nivel([{ activo: false }, { activo: false }])).toBe('Nivel básico: control de personal y boleta simple.');
		expect(nivel([{ activo: true }, { activo: false }])).toBe('1 de 2 activados.');
	});
});
