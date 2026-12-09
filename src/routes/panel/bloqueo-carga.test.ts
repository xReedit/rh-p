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

    it('Cerrar Planilla', () => {
        expect(botonCon(boleta, 'on:click={checkCerrarPeriodo}')).toContain('disabled={isPreloadShow}');
    });

    it('Abrir Planilla', () => {
        expect(botonCon(boleta, 'on:click={checkAbrirPeriodo}')).toContain('disabled={isPreloadShow}');
    });

    it('Guardar contrato', () => {
        expect(botonCon(leer('empleados/file/contratos/+page.svelte'), "{sel === -1 ? 'Crear contrato'")).toContain('disabled={cargando}');
    });

    it('Calcular (asistencia -> planilla)', () => {
        expect(botonCon(leer('asistencia/planilla/+page.svelte'), '>Calcular</button>')).toContain('disabled={isPreloadShow}');
    });
});
