<script lang="ts">
	// Areas del negocio (cocina, salon...). La pantalla es la misma que Roles: ver Catalogo.svelte.
	import Catalogo from './Catalogo.svelte';
</script>

<Catalogo recurso="area" idCampo="idarea" titulo="Áreas" columna="Área" textoNuevo="Nueva área"
	bajada="Las partes del negocio donde trabaja tu personal, por ejemplo Cocina o Salón."
	ejemplo="Por ejemplo: COCINA"
	nota="Después, al hacer el contrato de cada empleado, eliges en qué área trabaja."
	maxlength={50} />
