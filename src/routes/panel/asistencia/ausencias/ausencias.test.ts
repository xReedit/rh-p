import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { CATEGORIAS, categoriaDe, validar, payloadJustificada, payloadBaja, mensajeGuardado } from './ausencias';

const ana = { idcolaborador: 7, nombres: 'Ana', dias: 4, desde: '2026-12-01', hasta: '2026-12-04' };

describe('ausencias: motivos', () => {
	it('las cuatro categorias de siempre; solo el permiso sin goce no se paga', () => {
		expect(CATEGORIAS.map((c) => c.v)).toEqual(['VACACIONES', 'DESCANSO_MEDICO', 'LICENCIA', 'PERMISO_SIN_GOCE']);
		expect(CATEGORIAS.filter((c) => !c.paga).map((c) => c.v)).toEqual(['PERMISO_SIN_GOCE']);
		expect(categoriaDe('LICENCIA')?.paga).toBe(true);
	});
});

describe('ausencias: validar antes de guardar', () => {
	it('la baja pide motivo', () => {
		expect(validar({ que: 'BAJA', mbaja: '  ', desde: '', hasta: '' })).toBe('Escribe por qué deja de trabajar.');
		expect(validar({ que: 'BAJA', mbaja: 'renuncia', desde: '', hasta: '' })).toBe('');
	});
	it('la justificacion pide las dos fechas, en orden', () => {
		expect(validar({ que: 'JUSTIFICADA', mbaja: '', desde: '', hasta: '2026-12-04' })).toBe('Pon desde y hasta qué día.');
		expect(validar({ que: 'JUSTIFICADA', mbaja: '', desde: '2026-12-05', hasta: '2026-12-04' }))
			.toBe('La fecha "Desde" es después de "Hasta". Cámbiala.');
		expect(validar({ que: 'JUSTIFICADA', mbaja: '', desde: '2026-12-01', hasta: '2026-12-04' })).toBe('');
	});
	it('sin elegir opcion no se guarda', () => {
		expect(validar({ que: '', mbaja: '', desde: '', hasta: '' })).toBe('Elige una de las dos opciones.');
	});
});

describe('ausencias: lo que se manda (igual que antes)', () => {
	it('justificada', () => {
		expect(payloadJustificada(ana, '2026-12-01', '2026-12-04', 'VACACIONES')).toEqual({
			idcolaborador: 7, desde: '2026-12-01', hasta: '2026-12-04', categoria: 'VACACIONES'
		});
	});
	it('baja con el motivo recortado', () => {
		expect(payloadBaja(ana, '2026-12-01', ' renuncia ')).toEqual({
			idcolaborador: 7, fecha: '2026-12-01', motivo: 'renuncia'
		});
	});
	it('mensaje al guardar', () => {
		expect(mensajeGuardado('BAJA', ana, null)).toContain('Ana quedó de baja');
		expect(mensajeGuardado('JUSTIFICADA', ana, { dias: 4, pagado: true })).toBe(
			'4 día(s) registrados para Ana. Se pagan normal.'
		);
		expect(mensajeGuardado('JUSTIFICADA', ana, { dias: 2, pagado: false })).toContain('NO se pagan');
	});
});

describe('ausencias: pantalla en el kit', () => {
	const s = readFileSync(join(__dirname, '+page.svelte'), 'utf-8');
	it('runes, sin $app/stores, on:, Preload ni modal propio', () => {
		expect(s).toMatch(/\$state\(/);
		expect(s).not.toContain('$app/stores');
		expect(s).not.toMatch(/\son:[a-z]+=/);
		expect(s).not.toContain('Preload');
		expect(s).not.toContain('bg-black/40');
	});
	it('resolver se hace en el panel lateral, con aviso no bloqueante', () => {
		expect(s).toContain('<Drawer');
		expect(s).toContain('avisar(');
	});
	it('mismos endpoints', () => {
		expect(s).toContain("getData('asistencia-rrhh', 'ausencias/alertas')");
		expect(s).toContain("'ausencias/registrar'");
		expect(s).toContain("'ausencias/baja'");
	});
	it('guardar no se puede apretar dos veces ni sin elegir', () => {
		expect(s).toMatch(/cargando=\{guardando\}/);
		expect(s).toMatch(/disabled=\{!que\}/);
	});
	it('sin enlace propio de volver (lo dan las pestañas) y ofrece Reintentar', () => {
		expect(s).not.toContain('class="volver"');
		expect(s).not.toContain('ArrowLeft');
		expect(s).toContain('Reintentar');
	});
});
