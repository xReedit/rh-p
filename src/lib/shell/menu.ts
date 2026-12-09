import {
	Users,
	CalendarCheck,
	Banknote,
	ChartLine,
	SlidersHorizontal,
	Layers,
	Building,
	BriefcaseBusiness,
	ShieldCheck
} from '@lucide/svelte';

// Menu lateral del panel (diseño A). `seccion` es el prefijo de las rutas que
// pertenecen a cada opcion; gana el mas largo, asi /panel/planilla/costo
// marca "Costo laboral" y no "Planilla".
export type ItemMenu = { texto: string; href: string; seccion: string; icon: any };
export type GrupoMenu = { titulo: string; items: ItemMenu[] };

export const MENU: GrupoMenu[] = [
	{
		titulo: 'Personas',
		items: [
			{ texto: 'Empleados', href: '/panel/empleados/list', seccion: '/panel/empleados', icon: Users },
			{ texto: 'Asistencia', href: '/panel/asistencia', seccion: '/panel/asistencia', icon: CalendarCheck }
		]
	},
	{
		titulo: 'Pagos',
		items: [
			{ texto: 'Planilla', href: '/panel/planilla/list', seccion: '/panel/planilla', icon: Banknote },
			{ texto: 'Costo laboral', href: '/panel/planilla/costo', seccion: '/panel/planilla/costo', icon: ChartLine },
			{ texto: 'Variables', href: '/panel/variables/ingresos', seccion: '/panel/variables', icon: SlidersHorizontal }
		]
	},
	{
		titulo: 'Ajustes',
		items: [
			{ texto: 'Áreas', href: '/panel/area', seccion: '/panel/area', icon: Layers },
			{ texto: 'Centros de trabajo', href: '/panel/sucursal', seccion: '/panel/sucursal', icon: Building },
			{ texto: 'Roles', href: '/panel/roles', seccion: '/panel/roles', icon: BriefcaseBusiness },
			{ texto: 'Usuarios', href: '/panel/usuarios', seccion: '/panel/usuarios', icon: ShieldCheck }
		]
	}
];

const dentro = (path: string, seccion: string) => path === seccion || path.startsWith(seccion + '/');

export function activo(path: string, item: ItemMenu): boolean {
	if (!dentro(path, item.seccion)) return false;
	const todos = MENU.flatMap((g) => g.items);
	return !todos.some((o) => o.seccion.length > item.seccion.length && dentro(path, o.seccion));
}

/**
 * Clave para la animacion de entrada del contenido: la SECCION (/panel/variables),
 * no la ruta completa. Con la ruta completa, cambiar de pestaña dentro de una
 * seccion volvia a montar su layout y perdia su estado (Variables guardaba un
 * Descuento como Ingreso).
 */
export const claveSeccion = (path: string) => path.split('/').slice(0, 3).join('/');
