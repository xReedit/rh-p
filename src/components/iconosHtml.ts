// Iconos como TEXTO HTML, para las celdas de gridjs (`html('…')`), que no
// aceptan componentes Svelte. Trazos copiados de lucide-svelte (pencil, trash-2)
// para que se vean igual que el resto.
// ponytail: solo los 2 que usan las tablas; el kit del Paso 3 reemplaza gridjs y este archivo se va.

const svg = (trazos: string) =>
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    trazos + '</svg>';

export const ICONO_HTML = {
    pencil: svg(
        '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>' +
        '<path d="m15 5 4 4"/>'
    ),
    trash: svg(
        '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>' +
        '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'
    )
};
