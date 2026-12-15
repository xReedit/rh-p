import { redirect } from '@sveltejs/kit';

// El menu ya apunta a Ingresos; esta ruta vieja queda solo por si alguien la tiene guardada.
export function load() {
	redirect(307, '/panel/variables/ingresos');
}
