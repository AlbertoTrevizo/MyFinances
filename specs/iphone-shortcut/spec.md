# Spec: Agregar gastos desde el iPhone

**Estado:** Aprobada el 2026-12-24.
**Rutas:** `/shortcut` (pantalla) y `/api/quick-expense` (la usa el atajo)

## Contexto y objetivo
Registrar un gasto pequeño desde el celular exige abrir la app y llenar el formulario. El objetivo es hacerlo desde un widget de la pantalla de inicio en unos cuantos toques.

Una app web no puede tener un widget propio en iPhone. Por eso se usa un atajo de la app Atajos de Apple, que sí tiene widget y puede enviar datos a MyFinances con una clave personal.

## Reglas

### Clave personal
- **ATA-1. Quién.** Un usuario con sesión que sea Dueño o tenga permiso de Escritura en el libro activo puede crear su clave en `/shortcut`.
- **ATA-2. Un libro fijo.** La clave agrega gastos al libro que estaba activo al crearla, aunque después se cambie de libro. La pantalla muestra cuál es.
- **ATA-3. Una por persona.** Crear otra anula la anterior al instante, tras pedir confirmación.
- **ATA-4. Se ve una sola vez.** La clave completa se muestra solo al crearla, con un botón para copiarla. No se guarda de forma legible ni aparece en registros o enlaces.
- **ATA-5. Eliminar.** El usuario puede eliminarla cuando quiera y deja de servir al instante. La pantalla muestra cuándo se creó y cuándo se usó por última vez.
- **ATA-6. Alcance.** La clave solo permite agregar gastos normales y leer los nombres de las cuentas y categorías de ese libro, que el atajo necesita para mostrar las listas. No permite ver, editar ni eliminar gastos, ni entrar a la app.
- **ATA-7. Permisos vigentes.** Cada uso vuelve a comprobar que la persona existe, está confirmada y puede escribir en el libro. Si perdió el permiso o el libro ya no existe, se rechaza.

### Atajo
- **ATA-8. Qué pregunta.** En este orden: monto, descripción, cuenta, tipo y categoría. Cuenta y tipo se eligen cada vez; la categoría puede quedar en "Sin categoría".
- **ATA-9. Listas al día.** Las cuentas y categorías se leen de MyFinances en cada uso, en el orden que decida la app Atajos.
- **ATA-10. Fecha.** Es la de hoy en hora de México.
- **ATA-11. Validación.** Aplican GAS-2 a GAS-4 y GAS-6. No se puede crear una compra a MSI.
- **ATA-12. Respuesta.** El atajo muestra el resultado, como "Guardado: Café, $45.00 en BBVA", o el motivo del error. Los mensajes van en español.
- **ATA-13. Sin duplicados.** Si llega el mismo gasto dos veces seguidas en menos de un minuto, solo se guarda uno y se responde que ya estaba guardado.
- **ATA-14. Sin conexión.** No se guarda nada y el atajo lo indica; hay que repetirlo después.

### Pantalla
- **ATA-15.** `/shortcut` explica paso a paso cómo crear el atajo y ponerlo en el widget. Se llega desde el menú.
- **ATA-16.** Todo texto de la pantalla existe en español e inglés.

## Casos límite
| Caso | Comportamiento |
|---|---|
| Clave inválida, anulada o ausente | Se rechaza sin decir cuál fue el motivo. |
| Pierdes el teléfono | Eliminas la clave desde otro dispositivo (ATA-5). |
| La cuenta elegida se borra antes de guardar | Se rechaza y no se guarda nada. |
| Dos cafés iguales en menos de un minuto | Solo se guarda uno (ATA-13); el otro se agrega después o en la app. |
| El libro no tiene cuentas | El atajo indica que primero hay que crear una. |

## Fuera de alcance
- App nativa y widget que muestre totales.
- Guardar sin conexión, compras a MSI y registro automático desde Apple Pay.
- Android.

## Riesgo aceptado
Quien tenga la clave puede agregar gastos falsos y ver los nombres de tus cuentas y categorías hasta que la elimines. La clave queda guardada dentro del atajo, así que no se debe compartir el atajo.
