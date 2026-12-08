import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

// FontAwesome se cargaba como un JS de 1,5 MB que vigilaba el DOM. Ya no existe:
// cualquier `fa-…` que quede saldria como un hueco en blanco en pantalla.
const SRC = join(__dirname, '..');

function archivos(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
        const p = join(dir, n);
        if (statSync(p).isDirectory()) { return relative(SRC, p) === 'js' ? [] : archivos(p); }
        return /\.(svelte|ts|js)$/.test(n) && !p.endsWith('iconos.test.ts') ? [p] : [];
    });
}

describe('iconos', () => {
    it('no queda ningun icono de FontAwesome', () => {
        const restos = archivos(SRC).flatMap((f) =>
            readFileSync(f, 'utf-8').split('\n')
                .map((l, i) => (/\bfa-[a-z]/.test(l) ? `${relative(SRC, f)}:${i + 1}` : ''))
                .filter(Boolean)
        );
        expect(restos).toEqual([]);
    });
});
