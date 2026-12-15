import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

// El overlay oscuro de "Cargando..." bloqueaba los clics. Sin el, un boton que
// ESCRIBE no puede quedar activo con los datos a medio cargar: "Cerrar Planilla"
// mandaba total_pagado en 0 y duplicaba el cierre (idplanilla_perido aun null).
const leer = (ruta: string) => readFileSync(join(__dirname, ruta), 'utf-8');

const botonCon = (fuente: string, texto: string) => {
    const i = fuente.indexOf(texto);
    expect(i, `no se encontro "${texto}"`).toBeGreaterThan(-1);
    const inicio = Math.max(fuente.lastIndexOf('<button', i), fuente.lastIndexOf('<Button', i));
    return fuente.slice(inicio, i);
};

describe('botones que escriben se bloquean mientras carga', () => {
    const boleta = leer('planilla/boleta-pago/+page.svelte');

    // Diseño A: los botones del kit se bloquean con `cargando` (antes isPreloadShow),
    // y el "Si, cerrar/abrir" del panel lateral tambien.
    it('Cerrar Planilla', () => {
        expect(botonCon(boleta, 'onclick={pedirCierre}')).toContain('disabled={cargando || !!errorCarga}');
    });

    it('Abrir Planilla', () => {
        expect(botonCon(boleta, 'onclick={pedirApertura}')).toContain('disabled={cargando || !!errorCarga}');
    });

    it('Confirmar cierre o apertura', () => {
        const b = botonCon(boleta, 'onclick={guardarCierre}');
        expect(b).toContain('disabled={cargando}');
        expect(b).toContain('cargando={guardandoCierre}');
    });

    it('Guardar contrato', () => {
        expect(botonCon(leer('empleados/file/contratos/+page.svelte'), "{sel === -1 ? 'Crear contrato'")).toContain('disabled={cargando}');
    });

    // Diseño A: el boton del kit se bloquea mientras lee la configuracion
    // (disabled) y mientras calcula (cargando), igual que antes isPreloadShow.
    it('Calcular (asistencia -> planilla)', () => {
        const b = botonCon(leer('asistencia/planilla/+page.svelte'), '>Calcular</Button>');
        expect(b).toContain('disabled={cargandoCfg}');
        expect(b).toContain('cargando={calculando}');
    });
});
