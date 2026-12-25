# Spec: Modo oscuro

**Estado:** Aprobada el 2026-12-25.
**Alcance:** todas las pantallas de la app.

## Propósito
Poder usar la app con fondo oscuro y cambiar entre claro y oscuro con un interruptor. El modo claro se ve igual que hoy. No cambia ninguna regla de datos.

## Reglas

### Elegir el modo
- **OSC-1. Al inicio.** Si la persona no ha tocado el interruptor, la app usa el modo de su dispositivo y cambia junto con él.
- **OSC-2. Interruptor.** Al tocarlo, toda la app cambia al instante, sin recargar y sin perder lo escrito en un formulario.
- **OSC-3. Se recuerda.** La elección se guarda en ese navegador durante un año y se conserva al cerrar sesión. No se comparte con otros dispositivos ni con otras personas del libro.
- **OSC-4. Volver al dispositivo.** Si la persona regresa al modo que tiene su dispositivo en ese momento, la elección se borra y vuelve a aplicar OSC-1.
- **OSC-5. Sin destello.** Al abrir o recargar una página, nunca se ve primero el otro modo.

### El interruptor
- **OSC-6. Estilo.** Es una pastilla con relieve suave y una bola que se desliza. En claro, la bola es naranja, está a la izquierda y tiene un sol blanco; a la derecha queda una luna gris. En oscuro, la pastilla es oscura y la bola está a la derecha con la luna.
- **OSC-7. Lugar.** Está junto al selector de idioma: abajo en el menú lateral, y en la barra de arriba en el celular. Las pantallas de acceso no lo muestran, pero respetan el modo elegido.
- **OSC-8. Accesibilidad.** Se usa con teclado, y los lectores de pantalla lo anuncian como interruptor "Modo oscuro", encendido o apagado. Si el sistema pide reducir el movimiento, la bola cambia de lado sin deslizarse.

### Colores en oscuro
- **OSC-9. Legibilidad.** El texto llega a 4.5:1; el foco y las partes de las gráficas, a 3:1.
- **OSC-10. Mismo significado.** Verde azulado para lo principal, verde para bien y rojo para mal o eliminar, en tonos ajustados al fondo oscuro.
- **OSC-11. Todo cambia.** También las gráficas, etiquetas, modales, listas desplegables, calendarios y barras de desplazamiento. El logo, la "G" de Google y el panel de marca del acceso conservan sus colores.

## Casos límite
| Caso | Comportamiento |
|---|---|
| El navegador bloquea o borra las cookies | El interruptor funciona, pero la elección no se recuerda. |
| La elección guardada no es válida | Se ignora y aplica OSC-1. |
| Dos pestañas abiertas | La otra toma el modo nuevo al recargarse. |

## Fuera de alcance
- Guardar el modo en la cuenta para usarlo en todos los dispositivos.
- Los correos y el atajo de iPhone.
- Otros temas o colores a elegir.

## Efecto en otras specs
RED-6 y RED-7 (`specs/redesign/spec.md`) piden fondo blanco en el menú y las tablas, y texto blanco en la opción activa: con esta spec, eso describe solo el modo claro.
