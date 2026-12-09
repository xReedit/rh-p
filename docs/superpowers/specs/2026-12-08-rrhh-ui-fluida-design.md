# RRHH (rrhh-1): interfaz fluida + Svelte 5

Fecha: 2026-12-08 · Tamaño: proyecto en 3 pasos, cada uno se despliega solo (Vercel al pushear `master`).

## Por qué
Los usuarios sienten el módulo pesado y poco fluido, y los componentes (botones, tablas,
paginación, formularios) se ven dispares. Quien lo usa es el dueño o administrador del
restaurante, no un técnico (ver criterio de UI para usuarios básicos del POS).

## Causas medidas en el código
1. `src/js/all.min.js` (FontAwesome JS, 1,5 MB) se importa en `+layout.svelte`. Además observa el DOM para reemplazar los `<i class="fa…">` (29 íconos distintos, 53 usos).
2. 8 páginas hacen `await isLogin()` (un viaje al servidor) antes de pedir sus datos. 12 páginas tapan la pantalla con `Preload` (fondo oscuro "Cargando...").
3. CSS por CDN que bloquea el render: animate.css en `app.html` (ya está en npm) y el tema de gridjs con `@import` en `micss.css`.
4. Tres estilos de UI mezclados: gridjs (8 pantallas), sweetalert2 (7) y botones hechos a mano.

## Enfoques considerados
- **A (elegido):** Paso 1 de velocidad en la versión actual → actualizar a Svelte 5 + SvelteKit 2 sin cambiar el diseño → kit de componentes en Svelte 5. Así nada se escribe dos veces y cada paso se aísla.
- B: actualizar primero. Descartado: retrasa la mejora visible y mezcla riesgos.
- C: kit en Svelte 3 y actualizar al final. Descartado: el kit se reescribiría.

## Paso 1: velocidad (sin cambiar el diseño)
- Quitar `all.min.js` y usar Lucide: `lucide-svelte` (compatible con Svelte 3) en este paso; en el Paso 2 se cambia la ruta del import a `@lucide/svelte` (solo Svelte 5).
- Revisar la sesión una sola vez al entrar al panel (layout), no en cada página. Las páginas piden sus datos de inmediato; si la API responde 401, se va al login.
- `Preload`: reemplazar el overlay oscuro por una barra fina arriba que no bloquea. Las 12 páginas lo siguen usando igual, solo cambia el componente.
- Sacar los CDN: animate.css desde npm (o quitarlo si solo lo usan 2 archivos) y el tema de gridjs desde `node_modules`.
- Éxito: la navegación entre pantallas no muestra el overlay oscuro y el bundle inicial baja ~1,5 MB.

## Paso 2: actualizar a Svelte 5 + SvelteKit 2
- Svelte 5 en modo compatible: las páginas existentes no se reescriben.
- Vite 5, `@sveltejs/adapter-vercel` actual con `runtime: 'nodejs22.x'` (no tocar: sin eso el deploy se cae), `eslint-plugin-svelte` en lugar de `svelte3`.
- `simple-svelte-autocomplete` (solo en contratos) → `<select>` nativo o buscador propio.
- `gridjs-svelte` se mantiene si funciona en modo compatible; si no, ese paso arrastra la tabla del Paso 3.
- Éxito: `npm run build` y `npm run check` limpios, y todas las pantallas abren igual que antes.

## Paso 3: kit de componentes (Svelte 5, runes)
- Piezas: Button (primario / secundario / peligro), IconButton con texto de ayuda, Table con orden + búsqueda + paginación simple ("1–5 de 5 ‹ ›"), Field (label + input + error), Card, Tabs, Dialog y aviso no bloqueante (reemplaza sweetalert2).
- Acciones de fila: un botón de ícono para editar y las acciones peligrosas ("Dar de baja") en menú o con confirmación, no como botón rojo en cada fila.
- Piloto: **Empleados** (lista + ficha). Después, pantalla por pantalla.
- **Diseño elegido (2026-12-09): alternativa A "Claro, con tabla"** del lienzo
  https://claude.ai/artifact/65cybyARQc3fLikaSrrA3M (artboard Main). Menú lateral blanco agrupado
  (Personas / Pagos / Ajustes) con el local arriba, 4 tarjetas de resumen, tabla con buscador +
  área + selector Activos/De baja + paginación, edición en panel lateral (no modal).
- **Movimiento (pedido explícito: "que no se sienta tosco"):** 120–340 ms, `cubic-bezier(.22,1,.36,1)`,
  sin rebotes; filas entran con fade + 6 px escalonadas (35 ms, tope 210 ms); esqueleto al cambiar de
  página; selector Activos/De baja con indicador que se desliza; panel lateral que entra desde la derecha
  (cerrar más rápido que abrir); fila editada se ilumina al guardar; aviso "Cambios guardados" abajo a la
  derecha; botones se hunden al presionar. Todo se apaga con `prefers-reduced-motion`.
- Sin emojis; íconos Lucide.

## No objetivos
- No cambiar lógica de negocio, API ni cálculos de planilla.
- No rediseñar el flujo de pantallas en este proyecto (solo su apariencia y su velocidad).

## Decisiones que quedan al implementador
- Animación de la barra de carga; tokens de color y espaciado del kit (partir de lo actual: sky-600, gray).
