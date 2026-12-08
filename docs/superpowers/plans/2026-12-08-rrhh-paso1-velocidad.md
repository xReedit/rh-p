# RRHH Paso 1: velocidad, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que rrhh-1 se sienta fluido sin cambiar su diseño: sin el JS de íconos de 1,5 MB, sin esperar a `isLogin()` en cada página, sin overlay oscuro y sin CSS por CDN.

**Architecture:** Íconos con `lucide-svelte`, importados por nombre en cada archivo. La sesión se verifica una vez en un nuevo `routes/panel/+layout.svelte` (sin bloquear), y cualquier 401 de la API redirige al login desde `httpClient.services.ts`. `Preload.svelte` mantiene su prop y pasa a ser una barra fina arriba.

**Tech Stack:** SvelteKit 1 / Svelte 3, Tailwind 3, Vite 4, vitest 0.25 (`npx vitest run`).

**Spec:** `docs/superpowers/specs/2026-12-08-rrhh-ui-fluida-design.md` (sección "Paso 1").

## Global Constraints

- No cambiar la lógica de negocio, la API ni los cálculos.
- Única dependencia nueva: `lucide-svelte` (Paso 2 la cambia por `@lucide/svelte`).
- Sin emojis; íconos SVG estilo Lucide (viewBox 24, `stroke="currentColor"`, `fill="none"`, stroke-width 2, línea redondeada).
- `svelte.config.js` no se toca (`runtime: 'nodejs22.x'` debe quedar).
- En `routes/+layout.svelte`, `micss.css` sigue importándose ANTES que `app.css` (ver el comentario del archivo).
- Rama `master`; **no hacer push** hasta que el usuario lo apruebe (el push despliega en Vercel).

## Review Focus

1. Token vencido en una página que nunca llamó a `isLogin()` (empleados, roles, área…): la primera llamada a la API con 401 debe llevar al login. Test en Task 2.
2. Íconos armados de forma dinámica (`fa-${x}`) o fuera de `.svelte`: no puede quedar ninguno. El test de Task 1 escanea `.svelte`, `.ts` y `.js` de `src/` (excepto `src/js/`).
3. La página de login (`/`) no debe quedar dentro del layout que verifica la sesión, porque eso crearía un bucle de redirección. El layout nuevo vive solo en `routes/panel/`.
4. Cargas rápidas (<150 ms) no deben hacer parpadear la barra. Se comprueba a mano en Task 3.
5. El layout del panel no debe esperar a `isLogin()` para mostrar el contenido. Se comprueba en el código de Task 2.

---

### Task 1: Íconos Lucide en lugar de FontAwesome JS

**Files:**
- Modify: `package.json` (agregar `lucide-svelte`), todos los `.svelte` con `<i class="fa…">` (53 usos), `src/routes/+layout.svelte:16` (quitar `import '$root/js/all.min.js'`)
- Create: `src/components/iconos.test.ts`
- Delete: `src/js/all.min.js`

**Interfaces:**
- Produces: cada archivo importa sus íconos por nombre (`import { ArrowLeft } from 'lucide-svelte'`) y los usa como `<ArrowLeft size={16} class="…" />`. En el Paso 2 (Svelte 5) solo cambia la ruta del import a `@lucide/svelte`.

Mapeo FontAwesome → componente Lucide:

| FA | Lucide | FA | Lucide |
|---|---|---|---|
| arrow-left | ArrowLeft | user-shield | ShieldUser |
| trash | Trash2 | user-group | Users |
| save | Save | scissors | Scissors |
| plus | Plus | sack-dollar | Banknote |
| pencil | Pencil | right-from-bracket | LogOut |
| triangle-exclamation | TriangleAlert | print | Printer |
| table | Table | mobile-screen-button | Smartphone |
| unlock | LockOpen | house, home | House |
| lock | Lock | guitar | Guitar |
| list-alt | List | gear | Settings |
| clock | Clock | file-excel | FileSpreadsheet |
| angle-down | ChevronDown | circle-check | CircleCheck |
| angle-right | ChevronRight | check | Check |
| whatsapp | MessageCircle | | |

Tamaño: `size={16}` por defecto. Las tarjetas del panel de inicio usan el tamaño que tenía el `<i>` (comparar en pantalla).

- [ ] **Step 1: Escribir el test que falla** en `src/components/iconos.test.ts`. `it('no queda ningun icono de FontAwesome')` recorre `src/**/*.{svelte,ts,js}` excepto `src/js/` y este test, y espera 0 coincidencias de `/\bfa-[a-z]/`.
- [ ] **Step 2: Correr y ver que falla** con `npx vitest run src/components/iconos.test.ts`. Esperado: FAIL (hay 53 usos).
- [ ] **Step 3: Instalar** con `npm i lucide-svelte@^1.0.1`. Su peer es `svelte ^3 || ^4 || ^5`; avisa que está obsoleto, y es lo esperado.
- [ ] **Step 4: Reemplazar cada `<i class="fa-solid fa-X …">` (y `fa fa-check` en `Button.svelte`)** por su componente Lucide, manteniendo las clases de margen y color del `<i>` (`mr-1`, `text-green`, `ses-flecha`, etc.). Quitar el import de `all.min.js` y borrar el archivo.
- [ ] **Step 5: Correr los tests** con `npx vitest run`. Esperado: PASS.
- [ ] **Step 6: Verificar el build** con `npm run build`. Esperado: sin errores; un ícono inexistente en la versión instalada falla aquí y se corrige con el nombre equivalente.
- [ ] **Step 7: Commit** de `package.json`, `package-lock.json` y `src` con el mensaje `perf: iconos Lucide en lugar de FontAwesome JS (1,5 MB)`.

### Task 2: Sesión verificada una sola vez + 401 en la API

**Files:**
- Create: `src/routes/panel/+layout.svelte`, `src/services/httpClient.test.ts`
- Modify: `src/services/httpClient.services.ts` (las 5 funciones exportadas); quitar `await isLogin()` y su import de las 8 páginas: `routes/panel/+page.svelte`, `panel/asistencia/+page.svelte`, `panel/asistencia/ausencias/+page.svelte`, `panel/asistencia/calendario/+page.svelte`, `panel/asistencia/horarios/+page.svelte`, `panel/asistencia/planilla/+page.svelte`, `panel/planilla/configuracion/+page.svelte`, `panel/usuarios/+page.svelte`

**Interfaces:**
- Consumes: `isLogin()` y `PUBLIC_URL_LOGIN_OUT_USER` (ya existen en `login.services.ts` / `$env/static/public`).
- Produces: `revisarSesion(r: Response): Response` en `httpClient.services.ts`. Si `r.status === 401`, hace `window.location.href = PUBLIC_URL_LOGIN_OUT_USER`; siempre devuelve `r`. Las 5 funciones pasan su `fetch` por ella. Los tipos de retorno públicos no cambian: `getData` sigue devolviendo `.json()` y las demás lo que devolvían.

- [ ] **Step 1: Escribir el test que falla** en `src/services/httpClient.test.ts`. Usar `vi.mock('$env/static/public', () => ({ PUBLIC_API_KEY: 'http://api', PUBLIC_URL_LOGIN_OUT_USER: 'http://login' }))` y `vi.mock('./sede.store', () => ({ sedeParaPedido: () => 0 }))`, más `globalThis.window = { location: { href: '' } }` y un `localStorage` falso.
  - `it('401 lleva al login')`: `fetch` devuelve `{ status: 401, json: async () => ({}) }`; tras `await getData('x','y')`, `window.location.href === 'http://login'`.
  - `it('200 no redirige')`: `fetch` con status 200; `href` sigue en `''` y `getData` devuelve el JSON.
- [ ] **Step 2: Correr y ver que falla** con `npx vitest run src/services/httpClient.test.ts`. Esperado: FAIL en "401 lleva al login".
- [ ] **Step 3: Implementar `revisarSesion`** y envolver las 5 llamadas `fetch`.
- [ ] **Step 4: Crear `routes/panel/+layout.svelte`**: `onMount(() => { isLogin(); })` sin `await` ni bloqueo, y `<slot />` siempre visible.
- [ ] **Step 5: Quitar `await isLogin();` y su import** en las 8 páginas. Cada `onMount` sigue cargando sus datos igual.
- [ ] **Step 6: Correr tests y build** con `npx vitest run && npm run build`. Esperado: PASS y build limpio.
- [ ] **Step 7: Commit:** `git commit -am "perf: sesion verificada una vez en el panel; 401 de la API lleva al login"` (agregar antes los archivos nuevos con `git add`).

### Task 3: Preload como barra fina + CSS sin CDN

**Files:**
- Modify: `src/components/Preload.svelte`, `src/app.html` (quitar el `<link>` de animate.css), `src/styles/micss.css:1`, `src/routes/+layout.svelte`

**Interfaces:**
- Consumes/Produces: `Preload` conserva `export let isLoading: boolean`. Las 12 páginas no se tocan.

- [ ] **Step 1: Reescribir `Preload.svelte`**: barra `fixed top-0 inset-x-0 h-1 z-50`, color `bg-sky-600`, con animación indeterminada en CSS (`@keyframes` en el `<style>` del componente). Sin fondo ni bloqueo de clics. Se muestra solo si `isLoading` sigue en `true` después de **150 ms** (timer que se limpia al volver a `false` y en `onDestroy`).
- [ ] **Step 2: CSS local**: en `micss.css:1`, `@import "gridjs/dist/theme/mermaid.min.css";`. Quitar el `<link>` de animate.css en `app.html` y agregar `import 'animate.css/animate.min.css';` en `routes/+layout.svelte`, después de `app.css`.
- [ ] **Step 3: Verificar** con `npm run build` (sin errores) y `grep -rn "cdn\.\|cdnjs" src` (sin resultados).
- [ ] **Step 4: Prueba a mano** con `npm run dev`. Entrar por SSO y abrir Empleados, Asistencia y Planilla:
  - Sin overlay oscuro; la barra aparece solo en cargas lentas (probar con la red en "Fast 3G" de DevTools).
  - Las tablas gridjs mantienen su estilo.
  - Los íconos se ven en el mismo lugar que antes.
  - El diálogo de sweetalert sigue animando.
- [ ] **Step 5: Commit:** `git commit -am "perf: carga no bloqueante y CSS sin CDN"`
- [ ] **Step 6: Avisar al usuario** con la lista de commits y pedir su OK para `git push` (Vercel despliega al pushear).
