<script lang="ts">
	// Roles o cargos (cocinero, mozo...). Misma pantalla que Areas: ver ../area/Catalogo.svelte.
	import Catalogo from '../area/Catalogo.svelte';
</script>

<Catalogo recurso="rol" idCampo="idrrhh_rol" titulo="Roles" columna="Rol" textoNuevo="Nuevo rol"
	bajada="El puesto que ocupa cada persona, por ejemplo Cocinero o Mozo."
	ejemplo="Por ejemplo: COCINERO"
	nota="Después, al hacer el contrato de cada empleado, eliges qué rol cumple." />
