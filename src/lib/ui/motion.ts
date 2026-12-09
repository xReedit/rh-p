// Las transiciones de Svelte usan la Web Animations API: la regla CSS de
// prefers-reduced-motion no las alcanza. Por eso pasan por aqui.
export const reducido = () =>
	typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const dur = (ms: number) => (reducido() ? 0 : ms);
