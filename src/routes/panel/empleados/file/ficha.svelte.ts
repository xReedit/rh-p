// La persona abierta en la ficha. La carga el marco (+layout) una vez;
// Datos la usa para llenar el formulario y la actualiza al guardar.
export const ficha = $state<{ persona: Record<string, any> | null; cargando: boolean; error: string }>({
	persona: null,
	cargando: false,
	error: ''
});
