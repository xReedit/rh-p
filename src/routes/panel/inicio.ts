// Accesos de la pantalla de inicio del panel. Sin Svelte: se prueba sola
// (cada enlace tiene que llevar a una pantalla que exista).
import {
	Users,
	CalendarCheck,
	Banknote,
	ChartLine,
	Layers,
	Building,
	BriefcaseBusiness,
	ShieldCheck,
	SlidersHorizontal
} from '@lucide/svelte';

export type Acceso = { titulo: string; texto: string; href: string; icon?: any };

/** Lo que se usa todas las semanas. */
export const FRECUENTES: Acceso[] = [
	{ titulo: 'Empleados', texto: 'Ver, agregar o dar de baja a tu personal.', href: '/panel/empleados/list', icon: Users },
	{ titulo: 'Asistencia', texto: 'Tardanzas, faltas y horas trabajadas.', href: '/panel/asistencia', icon: CalendarCheck },
	{ titulo: 'Planilla', texto: 'Pagos, adelantos, descuentos y boletas.', href: '/panel/planilla/list', icon: Banknote },
	{ titulo: 'Costo laboral', texto: 'Cuánto te cuesta el personal cada periodo.', href: '/panel/planilla/costo', icon: ChartLine }
];

/** Lo que se configura una vez y casi no se toca. */
export const AJUSTES: Acceso[] = [
	{ titulo: 'Variables de cálculo', texto: 'Ingresos, descuentos y aportes.', href: '/panel/variables/ingresos', icon: SlidersHorizontal },
	{ titulo: 'Áreas', texto: 'Cocina, salón, barra...', href: '/panel/area', icon: Layers },
	{ titulo: 'Roles', texto: 'Cocinero, mozo, cajero...', href: '/panel/roles', icon: BriefcaseBusiness },
	{ titulo: 'Centros de trabajo', texto: 'Tus locales o sucursales.', href: '/panel/sucursal', icon: Building },
	{ titulo: 'Usuarios y accesos', texto: 'Qué locales ve cada persona.', href: '/panel/usuarios', icon: ShieldCheck }
];

/** Orden para empezar desde cero. */
export const PASOS: Acceso[] = [
	{ titulo: 'Revisa las variables de cálculo', texto: 'Con ellas se calcula lo que se paga.', href: '/panel/variables/ingresos' },
	{ titulo: 'Agrega a tus empleados', texto: 'Y a cada uno dale su contrato.', href: '/panel/empleados/list' },
	{ titulo: 'Gestiona la planilla', texto: 'Pagos, adelantos y boletas.', href: '/panel/planilla/list' }
];
