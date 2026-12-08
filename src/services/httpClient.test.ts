import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./sede.store', () => ({ sedeParaPedido: () => 0 }));

import { getData, postData } from './httpClient.services';
// SvelteKit resuelve $env por su cuenta (vi.mock no lo alcanza): se compara contra el valor real
import { PUBLIC_URL_LOGIN_OUT_USER } from '$env/static/public';

// La sesion ya no se revisa en cada pagina: si el token vence a mitad del
// trabajo, la primera llamada a la API que responda 401 tiene que llevar al login.
const g: any = globalThis;

beforeEach(() => {
    g.window = { location: { href: '' } };
    g.localStorage = { getItem: () => 'tok' };
});

const responder = (status: number, json: any = {}) =>
    (g.fetch = vi.fn(async () => ({ status, json: async () => json })));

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

    it('200 no redirige y devuelve el JSON', async () => {
        responder(200, { success: true });
        expect(await getData('x', 'y')).toEqual({ success: true });
        expect(g.window.location.href).toBe('');
    });
});
