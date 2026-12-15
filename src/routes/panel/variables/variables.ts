// Variables de planilla: ingresos (1), descuentos (2) y aportes (3).
// Logica de la vista sin Svelte, para probarla sola.

export type Tipo = 1 | 2 | 3;
export type Modo = 'porcentaje' | 'fijo';
type Fila = Record<string, any>;

export const TIPOS: Record<Tipo, { ruta: string; plural: string; singular: string; nuevo: string; afecta: string; ayuda: string }> = {
	1: {
		ruta: '/panel/variables/ingresos',
		plural: 'Ingresos',
		singular: 'ingreso',
		nuevo: 'Nuevo ingreso',
		afecta: 'Se suma a',
		ayuda: 'Lo que se le suma al pago del empleado.'
	},
	2: {
		ruta: '/panel/variables/descuentos',
		plural: 'Descuentos',
		singular: 'descuento',
		nuevo: 'Nuevo descuento',
		afecta: 'Se resta de',
		ayuda: 'Lo que se le resta al pago del empleado.'
	},
	3: {
		ruta: '/panel/variables/aportes',
		plural: 'Aportes',
		singular: 'aporte',
		nuevo: 'Nuevo aporte',
		afecta: 'Se suma a',
		ayuda: 'Los aportes que se calculan sobre el pago.'
	}
};

export const ORDEN: Tipo[] = [1, 2, 3];

/** Indice de la pestaña de la ruta, o -1 si ninguna. */
export function pestanaActiva(path: string): number {
	const limpio = path.replace(/\/+$/, '');
	return ORDEN.findIndex((t) => TIPOS[t].ruta === limpio);
}

export const esPorcentaje = (v: Fila) => String(v.porcentaje) === '1';

/** "10%" si es porcentaje; vacio si es importe fijo (se escribe en la planilla). */
export const valorTexto = (v: Fila) => (esPorcentaje(v) ? `${v.valor}%` : '');

export const afectaA = (v: Fila): string => v.variables_globales?.descripcion ?? '';

export type FormVariable = {
	descripcion: string;
	porcentaje: string;
	fijo: string;
	valor: string | number | null;
	idvariables_globales: number | string;
};

// Antes el nuevo venia con porcentaje '1' Y fijo '1': marcaba "Porcentaje"
// pero dejaba la casilla del valor bloqueada.
export function formDesde(v: Fila | null): FormVariable {
	if (!v) return { descripcion: '', porcentaje: '1', fijo: '0', valor: '', idvariables_globales: 0 };
	return {
		descripcion: v.descripcion ?? '',
		porcentaje: String(v.porcentaje ?? '1'),
		fijo: String(v.fijo ?? '0'),
		valor: v.valor ?? '',
		idvariables_globales: v.idvariables_globales ?? 0
	};
}

export const modo = (f: FormVariable): Modo => (f.porcentaje === '1' ? 'porcentaje' : 'fijo');

export function elegirModo(f: FormVariable, m: Modo): FormVariable {
	return { ...f, porcentaje: m === 'porcentaje' ? '1' : '0', fijo: m === 'fijo' ? '1' : '0' };
}

const vacio = (x: unknown) => x === null || x === undefined || String(x).trim() === '';

export function validar(f: FormVariable): Partial<Record<keyof FormVariable, string>> {
	const e: Partial<Record<keyof FormVariable, string>> = {};
	if (!f.descripcion.trim()) e.descripcion = 'Escribe el nombre, por ejemplo BONO NOCTURNO.';
	if (modo(f) === 'porcentaje' && (vacio(f.valor) || isNaN(Number(f.valor))))
		e.valor = 'Escribe el porcentaje en números, por ejemplo 10.';
	if (!Number(f.idvariables_globales)) e.idvariables_globales = 'Elige sobre qué se calcula.';
	return e;
}

// Campos que la API devuelve pero no acepta al actualizar (o que arma la vista)
const SOLO_LECTURA = ['tipo_variable', 'variables_globales', 'valor_afecta', 'afecta_a'];

/** Mismo cuerpo que mandaba el modal viejo. El tipo sale de la pestaña, no de un store. */
export function payloadVariable(f: FormVariable, tipo: Tipo, original: Fila | null) {
	const base = original
		? Object.fromEntries(Object.entries(original).filter(([k]) => !SOLO_LECTURA.includes(k)))
		: { leyenda: '' };
	return {
		...base,
		descripcion: f.descripcion.toLocaleUpperCase(),
		porcentaje: f.porcentaje,
		fijo: f.fijo,
		valor: vacio(f.valor) ? '0' : String(f.valor),
		idtipo_variable: tipo,
		idvariables_globales: f.idvariables_globales
	};
}

/** Id de la fila que aparecio despues de crear (para iluminarla). */
export function idNuevo(antes: (string | number)[], despues: Fila[]): string | number | null {
	const viejos = new Set(antes);
	return despues.find((v) => !viejos.has(v.idvariables))?.idvariables ?? null;
}
