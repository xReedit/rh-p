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

export { iniciales } from '../../../../lib/ui/iniciales';
