# RRHH Paso 3: kit de componentes + Empleados (diseño A con movimiento) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El panel pasa al marco de la alternativa A (menú lateral claro) y Empleados queda como en el lienzo aprobado, con movimiento suave, usando un kit de componentes en Svelte 5 (runes).

**Architecture:** Kit en `src/lib/ui/` (runes, props `onclick`, sin `on:`). Lógica pura (filtro, paginado, resumen) en `.ts` con tests. El marco vive en `src/routes/panel/+layout.svelte`; las pantallas todavía no migradas se ven dentro de una tarjeta blanca como hoy, así nada se rompe mientras se migran una por una. La barra oscura actual queda solo fuera de `/panel` (login y elección de local).

**Tech Stack:** Svelte 5 runes, SvelteKit 2, Tailwind 3, @lucide/svelte, vitest 3.

**Spec:** `docs/superpowers/specs/2026-12-08-rrhh-ui-fluida-design.md` (Paso 3 + "Diseño elegido" + "Movimiento"). Referencia visual: artboard Main de https://claude.ai/artifact/65cybyARQc3fLikaSrrA3M

## Global Constraints

- Movimiento: 120–340 ms, `cubic-bezier(.22,1,.36,1)`, sin rebote; cerrar más rápido que abrir; solo `transform`/`opacity`/colores; todo apagado con `prefers-reduced-motion`.
- Filas: fade + 6 px, escalonado 35 ms, tope 210 ms. Esqueleto mientras carga (no overlay).
- Sin emojis (el `✎` actual sale). Íconos `@lucide/svelte`.
- Acentos: `#2563EB` (azul, color primario del diseño A); neutros grises de Tailwind; texto secundario mínimo `gray-600`.
- Objetivos táctiles ≥ 40 px; `<button>`/`<a>` reales; `aria-label` en botones de solo ícono.
- No cambiar API ni lógica de negocio. Baja/recuperar usan los mismos endpoints que hoy.
- No `git push` sin OK.

## Review Focus

1. Pantallas no migradas (Asistencia, Planilla, Variables, etc.) deben verse completas dentro del marco nuevo, sin doble barra ni doble contenedor.
2. Teléfono (≤ 1023 px): el menú lateral se oculta y abre como panel con botón; no tapa contenido al cerrarse.
3. Cambiar de local desde el menú lateral sigue recargando la página (misma regla de SedeEnBarra).
4. Empleados con 0 personas, con búsqueda sin resultados y con la API caída: mensaje claro, nunca tabla vacía muda.
5. Guardar en el panel de edición con la API fallando: el panel no se cierra, muestra el error y no aparece "Cambios guardados".

---

### Task 1: Lógica de tabla y de Empleados (tests primero)

**Files:** Create `src/lib/ui/tabla.ts`, `src/lib/ui/tabla.test.ts`, `src/routes/panel/empleados/list/empleados.ts`, `src/routes/panel/empleados/list/empleados.test.ts`

**Produces:**
- `filtrar<T>(filas: T[], q: string, campos: (f: T) => string[]): T[]` — sin tildes ni mayúsculas, `q` vacío devuelve todo.
- `paginar<T>(filas: T[], pagina: number, por: number): { filas: T[]; pagina: number; paginas: number; desde: number; hasta: number; total: number }` — página fuera de rango se ajusta; total 0 da `desde = hasta = 0`, `paginas = 1`.
- `resumen(colabs, hoy: string): { activos: number; deBaja: number; ingresosMes: number; bajasMes: number }` — activo = `estado === 0`; mes = mismo `YYYY-MM` que `hoy`.
- `iniciales(nombre: string): string` — dos letras, mayúsculas.

- [ ] Tests: `filtrar` encuentra "Maria" con "maría" y DNI parcial; `paginar` 16 filas por 7 → pág. 3 tiene 2, `desde 15 hasta 16`; pág. 9 se ajusta a 3; vacío → `{desde:0,hasta:0,paginas:1}`; `resumen` cuenta bien con fechas `2026-12-03` y `2026-11-30` para `hoy=2026-12-09`; `iniciales('MARIA QUISPE')='MQ'`, `iniciales('')='?'`.
- [ ] RED → implementar → GREEN. Commit.

### Task 2: Movimiento y kit base

**Files:** Create `src/lib/ui/motion.css` (variables `--ease`, `--t-rapido 120ms`, `--t-medio 200ms`, `--t-lento 340ms`; keyframes `entra-fila`, `brillo`, `brillo2`, `esqueleto`, `gira`; reduced-motion), `Button.svelte` (variant `primario|secundario|peligro|fantasma`, `icon`, `cargando`, `href` → `<a>`), `IconButton.svelte` (`label` obligatorio → `aria-label` + `title`), `Field.svelte` (label + input/select por `children`, `error`), `Segmented.svelte` (opciones, valor `$bindable`, indicador que se desliza), `Badge.svelte` (tono `exito|info|aviso|neutro`), `Avatar.svelte`, `StatCard.svelte`, `Drawer.svelte` (`abierto` `$bindable`, título, Escape y clic afuera cierran, foco al primer campo, entra 340 ms / sale 240 ms), `toast.svelte.ts` + `Toaster.svelte` (`avisar(texto, tono)`; 2,6 s), `DataTable.svelte` (columnas por snippet de fila, `cargando` → 7 filas esqueleto, filas con `animation-delay`, `vacio` snippet, paginador con "Mostrando a–b de n").
- Modify `src/routes/+layout.svelte`: importar `motion.css`.
- Test: `src/lib/ui/kit.test.ts` (escaneo de fuente): todo `IconButton` usado lleva `label=`; `motion.css` contiene `prefers-reduced-motion`; ningún archivo de `src/lib/ui` usa `on:` (runes).
- [ ] RED → kit → GREEN; `npm run check` sin errores nuevos. Commit.

### Task 3: Marco del panel (menú lateral)

**Files:** Create `src/lib/shell/menu.ts` (grupos Personas: Empleados `/panel/empleados/list`, Asistencia `/panel/asistencia`; Pagos: Planilla `/panel/planilla/list`, Costo laboral `/panel/planilla/costo`, Variables `/panel/variables/ingresos`; Ajustes: Áreas `/panel/area`, Centros de trabajo `/panel/sucursal`, Roles `/panel/roles`, Usuarios `/panel/usuarios`), `src/lib/shell/menu.test.ts` (cada `href` existe como carpeta en `src/routes` con `+page.svelte`; `activo(path, href)` marca `/panel/variables/descuentos` bajo Variables y `/panel/empleados/file/datos` bajo Empleados), `src/lib/shell/Sidebar.svelte`.
- Modify `src/routes/panel/+layout.svelte`: menú lateral fijo ≥ 1024 px; en menos, barra superior con botón Menú que abre el lateral como panel; contenido con fade 200 ms al cambiar de ruta (`{#key}` por pathname); pantallas no migradas dentro de tarjeta blanca (`RUTAS_KIT = ['/panel/empleados/list']`).
- Modify `src/routes/+layout.svelte`: `Toolbar` y contenedor blanco solo fuera de `/panel`.
- Modify `SedeEnBarra.svelte`, `MenuSesion.svelte`: prop `claro` (colores para fondo blanco).
- [ ] RED (menu.test) → GREEN. Navegador: todas las rutas del panel se ven completas (Review Focus 1–3). Commit.

### Task 4: Empleados con el diseño A

**Files:** Modify `src/routes/panel/empleados/list/+page.svelte` (runes, sin gridjs).
- Encabezado: "Personas / Empleados", h1, botón primario "Nuevo empleado" (`./file/datos`).
- 4 `StatCard`: Activos, De baja, Ingresaron este mes, Bajas este mes (de `resumen`).
- Barra: buscador (nombre o DNI), `Segmented` Activos / De baja (cambiar = filas vuelven a entrar).
- Tabla: Empleado (Avatar + nombre + DNI), Lugar de trabajo, Ingreso, Estado (Badge), acciones: `IconButton` Editar (abre Drawer) y, en Activos, `IconButton` "Dar de baja" (abre Drawer de baja); en De baja, botón "Recuperar".
- Drawer edición: nombres, apellidos, DNI, teléfono, correo → `putData('colaborador', 'update/{id}', payload en mayúsculas)`; enlace "Ficha completa y contratos" a `./file/datos?id=`. Al guardar: botón "Guardando" con giro → cierra → fila brilla → toast "Cambios guardados". Error: queda abierto con el mensaje.
- Drawer baja: fecha + motivo (mismas reglas y endpoint `asistencia-rrhh/personal/baja`).
- Estados: cargando (esqueleto), error de API (mensaje + Reintentar), sin personas, búsqueda sin resultados.
- Test: `empleados/list/pagina.test.ts` (escaneo): no usa `gridjs`, no contiene `✎`, usa `Drawer`, `DataTable`, `Segmented`.
- [ ] RED → página → GREEN. Navegador: flujo completo sin guardar datos ajenos (editar solo para abrir/cerrar; guardar se prueba con API simulada en el navegador o con un colaborador creado por la prueba). Commit.

### Task 5: Verificación

- [ ] `npx vitest run` todo verde; `npm run build` compila; `npm run check` sin errores nuevos.
- [ ] Navegador 1280 px y 390 px: Empleados y 3 pantallas no migradas; capturas.
