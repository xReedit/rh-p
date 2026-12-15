import { describe, it, expect } from 'vitest';
import { numero, soles, porUnidad, nombreUnidad } from './montos';

describe('montos: numero', () => {
	it('lee texto con coma de miles, numeros y vacios', () => {
		expect(numero('1,025.50')).toBe(1025.5);
		expect(numero('1,234,567.10')).toBe(1234567.1);
		expect(numero(350)).toBe(350);
		expect(numero('')).toBe(0);
		expect(numero(null)).toBe(0);
		expect(numero('abc')).toBe(0);
	});
});

describe('montos: soles con 2 decimales', () => {
	it('formato peruano', () => {
		expect(soles(1025.5)).toBe('S/ 1,025.50');
		expect(soles('350')).toBe('S/ 350.00');
		expect(soles(undefined)).toBe('S/ 0.00');
	});
});

// En el contrato, el importe es lo que se paga en ESE periodo, no siempre el mes.
describe('montos: unidad de pago del contrato', () => {
	it('dice por cuanto tiempo es el importe', () => {
		expect(porUnidad('SEMANAL')).toBe('por semana');
		expect(porUnidad('quincenal')).toBe('por quincena');
		expect(porUnidad('DIARIO')).toBe('por día');
		expect(porUnidad('MENSUAL')).toBe('por mes');
		expect(porUnidad('')).toBe('');
	});
	it('nombre para mostrar', () => {
		expect(nombreUnidad('SEMANAL')).toBe('Semanal');
		expect(nombreUnidad(null)).toBe('-');
	});
});
