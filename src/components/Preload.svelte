<script lang="ts">
    // Barra fina arriba en vez del fondo oscuro que tapaba toda la pantalla:
    // cargar ya no "congela" la pagina. Solo aparece si la carga pasa de 150 ms,
    // asi las cargas rapidas no parpadean. Las paginas la usan igual que antes.
    import { onDestroy } from 'svelte';
    export let isLoading: boolean = false;

    const RETARDO_MS = 150;
    let visible = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    $: if (isLoading) {
        if (!visible && !timer) { timer = setTimeout(() => { visible = true; timer = null; }, RETARDO_MS); }
    } else {
        if (timer) { clearTimeout(timer); timer = null; }
        visible = false;
    }

    onDestroy(() => { if (timer) { clearTimeout(timer); } });
</script>

{#if visible}
    <div class="barra" role="progressbar" aria-label="Cargando" aria-busy="true">
        <div class="avance"></div>
    </div>
{/if}

<style>
    .barra {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 3px;
        z-index: 50;
        overflow: hidden;
        background: rgb(2 132 199 / 0.15);
        pointer-events: none;
    }
    .avance {
        width: 40%;
        height: 100%;
        background: #0284c7; /* sky-600 */
        animation: avanzar 1s ease-in-out infinite;
    }
    @keyframes avanzar {
        from { transform: translateX(-100%); }
        to { transform: translateX(250%); }
    }
    @media (prefers-reduced-motion: reduce) {
        .avance { animation: none; width: 100%; opacity: .6; }
    }
</style>
