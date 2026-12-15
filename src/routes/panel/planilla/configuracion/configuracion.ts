// Logica de la configuracion de planilla, sin pantalla para poder probarla.

type Cfg = Record<string, any>;

/**
 * Lo que se manda al guardar. Los interruptores solo van si el regimen NO cambio:
 * si cambio, manda el regimen y el servidor los acomoda segun la Ley MYPE
 * (mandarlos tambien pisaria lo que acomodo).
 */
export function cuerpoGuardar(cfg: Cfg, regimenGuardado: string): Record<string, any> {
	const cuerpo: Record<string, any> = {
		regimen_laboral: cfg.regimen_laboral,
		rmv: cfg.rmv,
		frecuencia_pago: cfg.frecuencia_pago,
		semana_empieza: cfg.semana_empieza
	};
	if (cfg.regimen_laboral === regimenGuardado) {
		for (const i of cfg.interruptores ?? []) cuerpo[i.campo] = i.activo;
	}
	cuerpo.sobretiempo_min_umbral = cfg.sobretiempo_min_umbral;
	return cuerpo;
}

/** Si el regimen cambio, el servidor acomodo los interruptores: se avisa para que no parezca que la pantalla se movio sola. */
export const avisoGuardado = (antes: string, despues: string): string =>
	antes && antes !== despues
		? 'Configuración guardada. Se ajustaron CTS, gratificaciones y EsSalud a lo que corresponde al régimen elegido.'
		: 'Configuración guardada';

export const nivel = (interruptores: { activo: boolean }[]): string => {
	const n = interruptores.filter((i) => i.activo).length;
	return n === 0 ? 'Nivel básico: control de personal y boleta simple.' : `${n} de ${interruptores.length} activados.`;
};
