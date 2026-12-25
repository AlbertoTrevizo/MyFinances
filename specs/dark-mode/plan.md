# Plan: Modo oscuro

Sin dependencias nuevas y sin cambios en la base de datos.

1. **Guardar la elección.** Cookie `theme` (`light` o `dark`), como la del idioma. `src/lib/theme.ts` valida el valor y decide qué guardar al cambiar (OSC-4), con su `theme.check.ts`.
2. **Aplicarla.** `src/app/layout.tsx` lee la cookie y pone `data-theme` en `<html>`. Como llega desde el servidor, no hay destello ni hace falta un script en línea. Sin cookie decide el CSS con `color-scheme: light dark`.
3. **Colores.** En `globals.css`, cada variable pasa a `light-dark(claro, oscuro)`; los valores claros no cambian. Se agregan variables para lo que hoy está fijo: texto sobre botones llenos, títulos de acceso, etiquetas de Deseos y Ahorro, y colores de gráficas de `src/app/page.tsx`. El panel de acceso usa colores fijos.
4. **Interruptor.** `src/components/ThemeSwitch.tsx`: un `<button role="switch">` con los iconos en `icons.tsx` y el relieve en CSS. La posición de la bola depende del CSS, para que sea correcta antes de que cargue React. Va en los dos lugares de `Sidebar.tsx`.
5. **Textos.** "Modo oscuro" / "Dark mode" en los diccionarios.
6. **Specs.** Nota en RED-6 y RED-7.

## Verificación
- Lint, tipos, `npm test`, `npm run test:db` y `npm run test:e2e`.
- Navegador, en computadora y celular: sigue al dispositivo, cambia y se conserva al recargar, vuelve al dispositivo, funciona con teclado, conserva lo escrito en un formulario y no desborda a 390 px.
- Pruebas de mutación de cada prueba nueva.
- Capturas de todas las pantallas en ambos modos, medición de contraste (OSC-9) y comparación del modo claro contra el actual.

## Reparto
Codex implementa los pasos 1 a 6 y las pruebas. Claude revisa, corre todo y toma las capturas.
