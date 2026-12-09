// Avisos que no bloquean ("Cambios guardados"). Reemplazan a sweetalert2.
type Aviso = { id: number; texto: string; tono: 'exito' | 'error' };

export const avisos: Aviso[] = $state([]);
let siguiente = 0;

export function avisar(texto: string, tono: Aviso['tono'] = 'exito') {
	const id = ++siguiente;
	avisos.push({ id, texto, tono });
	// Un error se lee con mas calma que una confirmacion
	setTimeout(() => {
		const i = avisos.findIndex((a) => a.id === id);
		if (i >= 0) avisos.splice(i, 1);
	}, tono === 'error' ? 5000 : 2600);
}
