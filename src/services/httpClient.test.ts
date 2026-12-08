import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./sede.store', () => ({ sedeParaPedido: () => 0 }));

import { getData, postData } from './httpClient.services';
// SvelteKit resuelve $env por su cuenta (vi.mock no lo alcanza): se compara contra el valor real
import { PUBLIC_URL_LOGIN_OUT_USER } from '$env/static/public';

// La sesion ya no se revisa en cada pagina: si el token vence a mitad del
// trabajo, la primera llamada a la API que responda 401 tiene que llevar al login.
const g: any = globalThis;

let borrados: string[] = [];
beforeEach(() => {
    borrados = [];
    g.window = { location: { href: '' } };
    g.location = { pathname: '/panel/empleados/list' };
    g.localStorage = { getItem: () => 'tok', removeItem: (k: string) => borrados.push(k) };
});

// El middleware de sesion responde 401 en TEXTO; los 401 de "falta dato en el token" van en JSON
const responder = (status: number, json: any = {}, tipo = 'text/html; charset=utf-8') =>
    (g.fetch = vi.fn(async () => ({ status, headers: { get: () => tipo }, json: async () => json })));

describe('httpClient', () => {
    it('401 lleva al login', async () => {
        responder(401);
        await getData('x', 'y');
        expect(g.window.location.href).toBe(PUBLIC_URL_LOGIN_OUT_USER);
    });

    it('401 en un POST tambien', async () => {
        responder(401);
        await postData('x', 'y', {});
        expect(g.window.location.href).toBe(PUBLIC_URL_LOGIN_OUT_USER);
    });

    it('401 borra el token vencido antes de salir', async () => {
        responder(401);
        await getData('x', 'y');
        expect(borrados).toContain('token');
    });

    it('401 fuera del panel (entrada SSO en /login) no redirige', async () => {
        // SedeEnBarra corre antes que /login y alcanza a mandar el token de ayer
        g.location = { pathname: '/login' };
        responder(401);
        await getData('x', 'y');
        expect(g.window.location.href).toBe('');
    });

    it('401 en JSON (dato faltante, no sesion vencida) no redirige', async () => {
        responder(401, { success: false, error: 'El token no trae empresa o sede.' }, 'application/json; charset=utf-8');
        await getData('x', 'y');
        expect(g.window.location.href).toBe('');
    });

    it('200 no redirige y devuelve el JSON', async () => {
        responder(200, { success: true });
        expect(await getData('x', 'y')).toEqual({ success: true });
        expect(g.window.location.href).toBe('');
    });
});
