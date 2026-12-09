/** Dos letras para el circulo de una persona: "MARIA QUISPE" -> "MQ". */
export function iniciales(nombre: string): string {
	const partes = (nombre || '').trim().split(/\s+/).filter(Boolean);
	if (!partes.length) return '?';
	return partes.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}
