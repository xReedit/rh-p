// Logica de Centros de trabajo (tabla `sede`). Sin Svelte: se prueba sola.

export const CAMPOS = ['ruc', 'razon_social', 'nombre', 'ciudad', 'direccion', 'telefono'] as const;
type Campo = (typeof CAMPOS)[number];

export type FormSede = Record<Campo, string> & { principal: boolean };
type Sede = Partial<Record<Campo, string | null>> & { principal?: string | number | null };

/** principal es char(1) en la base: '1' = con esta razon social salen las boletas de pago. */
export const esPrincipal = (s: { principal?: string | number | null } | null | undefined) =>
	String(s?.principal ?? '') === '1';

/** Copia para editar. Antes el form estaba enlazado a la fila: cancelar dejaba la lista cambiada. */
export function formDeSede(s: Sede | null): FormSede {
	const f = { principal: esPrincipal(s) } as FormSede;
	for (const c of CAMPOS) f[c] = s?.[c] == null ? '' : String(s[c]);
	return f;
}

/**
 * Mismo payload que armaba el form viejo (FormData + convertValuesUpperCase):
 * los seis campos en mayusculas, principal '1'/'0' y el idsede_restobar del token.
 */
export function payloadSede(f: FormSede, idsedeRestobar: unknown) {
	const p: Record<string, unknown> = {};
	for (const c of CAMPOS) p[c] = (f[c] || '').trim().toUpperCase();
	p.principal = f.principal ? '1' : '0';
	p.idsede_restobar = idsedeRestobar;
	return p;
}

export function errorSede(f: FormSede): string {
	return f.nombre.trim() ? '' : 'Escribe el nombre del local.';
}
