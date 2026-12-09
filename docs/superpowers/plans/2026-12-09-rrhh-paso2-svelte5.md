# RRHH Paso 2: Svelte 5 + SvelteKit 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Subir rrhh-1 a Svelte 5 + SvelteKit 2 sin cambiar cómo se ve ni cómo funciona ninguna pantalla.

**Architecture:** Svelte 5 en modo compatible (las páginas siguen con `export let`, `$:` y `on:click`; nada se reescribe a runes). Solo se cambia lo que Svelte 5 / Kit 2 ya no aceptan: `svelte/internal`, el import de Lucide y el autocompletado de terceros de Contratos.

**Tech Stack:** Svelte 5, SvelteKit 2, Vite 6, @sveltejs/vite-plugin-svelte 5, adapter-vercel 5, vitest 3, svelte-check 4, TypeScript 5, @lucide/svelte.

**Spec:** `docs/superpowers/specs/2026-12-08-rrhh-ui-fluida-design.md` (sección "Paso 2").

## Global Constraints

- `adapter({ runtime: 'nodejs22.x' })` se queda tal cual (sin eso el deploy en Vercel se cae).
- Alias `$root: 'src'` se queda.
- No cambiar lógica de negocio, API ni cálculos.
- `npm run check`: ningún error nuevo respecto a la línea base de Svelte 3 (15 errores + 1 aviso, todos de tipos, listados en el ledger). Arreglarlos no es parte de este paso.
- No hacer `git push` (Vercel despliega al pushear `master`): se pide OK al usuario.
- UI sin emojis.

## Review Focus

1. Contratos: escribir un Cargo o Equipo que NO existe debe seguir creándolo al guardar (`getSeletecDataValue(..., 'create')` lee `#comboRol` / `#comboEquipo` por id).
2. Contratos: al abrir un contrato existente, Cargo y Equipo deben mostrar el valor guardado.
3. Tablas gridjs (`gridjs-svelte`) en Empleados, Planilla, Roles, Áreas: deben pintar y sus botones `html()` deben seguir funcionando.
4. Componentes con `createEventDispatcher` (Modal, Add-variable, List-Variable) deben seguir avisando al padre.
5. `goto` con rutas relativas (`'./'`, `'../asistencia'`) debe seguir llevando al mismo lugar.

---

### Task 1: Guardas de la migración (RED)

**Files:**
- Create: `src/migracion.test.ts`

**Interfaces:** Produces: test que falla mientras quede algo de Svelte 3 / Kit 1.

- [ ] **Step 1: Escribir el test**

Escanea `src/` (sin `src/js/`) y `package.json`:
- `it('nada importa de svelte/internal')`: ningún archivo contiene `'svelte/internal'` ni `"svelte/internal"`.
- `it('Lucide viene de @lucide/svelte')`: ningún archivo contiene `'lucide-svelte'` / `"lucide-svelte"`.
- `it('sin simple-svelte-autocomplete')`: ni en `src/` ni en `package.json`.
- `it('Svelte 5 y Kit 2')`: `package.json` tiene `svelte` con mayor `5` y `@sveltejs/kit` con mayor `2`.
- `it('Contratos: Cargo y Equipo con datalist nativo')`: `contratos/+page.svelte` contiene `id="comboRol"` y `id="comboEquipo"` en `<input` con atributo `list=`, y dos `<datalist`.

- [ ] **Step 2: Correr y ver que falla**

Run: `npx vitest run src/migracion.test.ts`
Expected: FAIL en los 5.

### Task 2: Subir dependencias y configuración

**Files:**
- Modify: `package.json`, `svelte.config.js`, `vite.config.ts`, `.eslintrc.cjs`, `.prettierrc`
- Modify: `src/routes/panel/empleados/file/+layout.svelte:4` (`svelte/internal` → `svelte`)
- Modify: los 25 archivos con `from 'lucide-svelte'` → `from '@lucide/svelte'`

- [ ] **Step 1:** `npm i -D svelte@^5 @sveltejs/kit@^2 @sveltejs/vite-plugin-svelte@^5 vite@^6 @sveltejs/adapter-vercel@^5 vitest@^3 svelte-check@^4 typescript@^5 eslint-plugin-svelte@^2 prettier@^3 prettier-plugin-svelte@^3`; `npm rm eslint-plugin-svelte3 @sveltejs/adapter-auto lucide-svelte`; `npm i @lucide/svelte`.
- [ ] **Step 2:** `svelte.config.js`: `vitePreprocess` desde `@sveltejs/vite-plugin-svelte`; quitar el import sin uso de `svelte-preprocess`; quitar `compilerOptions.enableSourcemap` (no existe en Svelte 5).
- [ ] **Step 3:** `.eslintrc.cjs` a `plugin:svelte/recommended` con `parser: 'svelte-eslint-parser'` para `*.svelte`; `.prettierrc` sin `pluginSearchDirs`; scripts `lint`/`format` sin `--plugin-search-dir`.
- [ ] **Step 4:** Cambiar imports (`svelte/internal`, `lucide-svelte`).
- [ ] **Step 5:** `npx vitest run` → Expected: pasan todos salvo `sin simple-svelte-autocomplete` y `datalist`.
- [ ] **Step 6:** `npm run build` → Expected: build OK. Commit `chore: Svelte 5 + SvelteKit 2 (modo compatible) y @lucide/svelte`.

### Task 3: Contratos sin autocompletado de terceros

**Files:**
- Modify: `src/routes/panel/empleados/file/contratos/+page.svelte:12,326-362`

- [ ] **Step 1:** Reemplazar cada `<AutoComplete>` por `<input id="comboRol" list="lista-roles" value={selectedRol?.descripcion || ''} required class=...>` + `<datalist id="lista-roles">{#each listRol as rol}<option value={rol.descripcion}></option>{/each}</datalist>` (igual para Equipo con `listAra`, `idarea`). `onSubmit` ya lee `.value` por id y resuelve/crea con `getSeletecDataValue`: no se toca.
- [ ] **Step 2:** `npm rm simple-svelte-autocomplete`.
- [ ] **Step 3:** `npx vitest run` → Expected: todo PASS. Commit `refactor: Cargo y Equipo de contratos con datalist nativo`.

### Task 4: Verificación completa

- [ ] **Step 1:** `npm run build` → OK. `npm run check` → sin errores nuevos vs línea base (comparar lista).
- [ ] **Step 2:** Con la API local, abrir cada ruta de `src/routes/panel/**` en el navegador: debe pintar sin errores en consola. Probar Review Focus 1–5 en Contratos y una tabla gridjs.
- [ ] **Step 3:** Commit de cualquier ajuste con su test.
