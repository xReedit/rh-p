// Numeros del resumen de Empleados. Activo = estado 0 (regla de la API).

type Colab = { estado: number; f_ingreso?: string | null; f_baja?: string | null };

const mes = (f?: string | null) => (f ? String(f).slice(0, 7) : '');

export function resumen(colabs: Colab[], hoy: string) {
	const esteMes = hoy.slice(0, 7);
	return {
		activos: colabs.filter((c) => c.estado === 0).length,
		deBaja: colabs.filter((c) => c.estado !== 0).length,
		ingresosMes: colabs.filter((c) => c.estado === 0 && mes(c.f_ingreso) === esteMes).length,
		bajasMes: colabs.filter((c) => c.estado !== 0 && mes(c.f_baja) === esteMes).length
	};
}

export function iniciales(nombre: string): string {
	const partes = (nombre || '').trim().split(/\s+/).filter(Boolean);
	if (!partes.length) return '?';
	return partes.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}
