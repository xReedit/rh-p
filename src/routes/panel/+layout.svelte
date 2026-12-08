<script lang="ts">
    // La sesion se revisa UNA vez al entrar al panel, sin frenar la pantalla.
    // Antes cada pagina esperaba esta llamada antes de pedir sus datos. Si el
    // token vence a mitad del trabajo, httpClient (revisarSesion) lleva al login.
    import { onMount } from 'svelte';
    import { isLogin } from '$root/services/login.services';

    onMount(() => { isLogin(); });
</script>

<slot />
