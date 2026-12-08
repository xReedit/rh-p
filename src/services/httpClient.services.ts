import { PUBLIC_API_KEY, PUBLIC_URL_LOGIN_OUT_USER } from '$env/static/public'
import { sedeParaPedido } from './sede.store'

/**
 * Arma la URL agregando la sede elegida cuando corresponde.
 *
 * Solo para `asistencia-rrhh`: es el unico modulo que trabaja sobre varios
 * locales. El servidor igual verifica que la sede sea de la empresa del token,
 * asi que esto es comodidad, no permiso.
 */
const armarUrl = (controller: string, event: string) => {
    const base = `${PUBLIC_API_KEY}/${controller}/${event}`
    if (controller !== 'asistencia-rrhh') { return base }

    const idsede = sedeParaPedido()
    if (!idsede) { return base }

    return base + (base.includes('?') ? '&' : '?') + 'idsede=' + idsede
}



/**
 * La sesion se revisa una sola vez al entrar al panel. Si el token vence a mitad
 * del trabajo, la primera respuesta 401 de la API lleva al login.
 */
export const revisarSesion = (r: Response): Response => {
    // Solo la sesion vencida: el middleware `auth` responde 401 en TEXTO. Un 401
    // en JSON es "al token le falta empresa/sede" (asistencia-rrhh) y sacar al
    // usuario lo dejaria rebotando con el POS, que le daria el mismo token.
    const esSesionVencida = r.status === 401 &&
        !(r.headers?.get('content-type') || '').includes('application/json')
    // Fuera del panel (entrada SSO en /login) el token viejo todavia no se
    // reemplazo: SedeEnBarra corre antes y su 401 no debe abortar el ingreso.
    if (esSesionVencida && location.pathname.startsWith('/panel')) {
        localStorage.removeItem('token')
        window.location.href = PUBLIC_URL_LOGIN_OUT_USER
    }
    return r
}

// export function get apirest
export const getData = async (controller: string, event: string, payload: any = null) => {
    const url = armarUrl(controller, event)
    const token = localStorage.getItem('token')
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    }

    let response;    
    if (payload) {
        response = revisarSesion(await fetch(url, {
            method: 'GET',
            headers,
            body: JSON.stringify(payload)
        }))
    } else {
        response = revisarSesion(await fetch(url, {
            method: 'GET',
            headers
        }))
    }

    return response.json()
}

// export function post apirest
export const postData = async (controller: string, event: string, payload: any) => {
    const url = armarUrl(controller, event)
    const token = localStorage.getItem('token')
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    }
    
    return revisarSesion(await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
    }))    
}

export const postDataJSON = async (controller: string, event: string, payload: any) => {
    const url = armarUrl(controller, event)
    const token = localStorage.getItem('token')
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    }
    const _rpt = revisarSesion(await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
    }))

    return _rpt.json()
}

// export function put apirest
export const putData = async (controller: string, event: string, payload: any = null) => {
    const url = armarUrl(controller, event)
    const token = localStorage.getItem('token')
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    }
    return revisarSesion(await fetch(url, {
        method: 'PUT',
        headers,
        body: payload ? JSON.stringify(payload) : payload
    }))
}

// export function delete apirest
export const deleteData = async (controller: string, event: string) => {
    const url = armarUrl(controller, event)
    const token = localStorage.getItem('token')
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    }
    return revisarSesion(await fetch(url, {
        method: 'DELETE',
        headers
    }))
}
