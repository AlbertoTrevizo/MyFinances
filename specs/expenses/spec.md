# Spec: Gastos

**Estado:** Aprobada el 2026-11-04. Filtro por mes (GAS-18 a GAS-23, GAS-33, GAS-34, D-5 y D-10) aprobado el 2026-11-24. GAS-18 precisado el 2026-11-24 (orden inválido por partes). GAS-21, GAS-22 y GAS-23 ajustados el 2026-11-24 tras la revisión de código. Filtro por año y por todas las fechas (GAS-18 a GAS-23 y GAS-33) y mensualidades sin leyenda (GAS-29) aprobados el 2026-11-25. Selector de periodo en una sola lista (GAS-20 y GAS-21) aprobado el 2026-12-24. Suma de gastos seleccionados (GAS-16, GAS-29 y GAS-35 a GAS-37) aprobada el 2026-12-24. Modal compacto (GAS-39) aprobado el 2026-12-24. Filtro por cuenta o categoría (GAS-18, GAS-21 a GAS-23, GAS-37 y GAS-38) aprobado el 2026-12-24.
**Ruta:** `/expenses`

## Propósito
Registrar, consultar y corregir los gastos del hogar en pesos mexicanos, incluidas las compras a meses sin intereses (MSI).

## Datos

| Campo | Regla |
|---|---|
| `description` | Obligatoria. Se guarda sin espacios al inicio ni al final. |
| `notes` | Opcional. Vacía se guarda como `null`. |
| `amountCents` | Entero mayor que 0, en centavos. |
| `date` | Día sin hora, guardado a medianoche UTC. |
| `accountId` | Obligatoria. |
| `categoryId` | Opcional. `null` se muestra como "Sin categoría". |
| `type` | `needs` (Necesidades), `wants` (Deseo) o `savings` (Ahorro). Todo gasto nuevo o guardado desde el modal lo requiere. `null` solo existe en registros antiguos y se muestra como "Sin tipo". |
| `excludeFromTotals` | `true` solo en el registro original de una compra a MSI. |
| `msiGroupId` | Une el registro original con sus mensualidades. `null` en gastos normales. |

## Reglas

### Acceso
- **GAS-1.** El acceso se rige por LIB-3 de `specs/books/spec.md`: los datos pertenecen al libro activo; verlos requiere ser miembro confirmado y modificarlos requiere ser Dueño o tener permiso de Escritura.

### Montos
- **GAS-2.** Un monto válido tiene dígitos y hasta 2 decimales, y es mayor que 0.
- **GAS-3.** Las comas se ignoran sin validar su posición: `1,234.56` es $1,234.56 y `1,2,3` es $123.00.
- **GAS-4.** Se rechazan `0`, negativos, `.5`, `1.`, más de 2 decimales, texto y cualquier valor mayor que $21,474,836.47.

### Crear
- **GAS-5.** "Nuevo gasto" abre un modal. Si no hay cuentas, muestra un aviso y un enlace para crear una.
- **GAS-6.** Son obligatorios descripción, monto, fecha, cuenta y tipo. Notas y categoría son opcionales. La fecha no tiene valor inicial.
- **GAS-7.** Si hay varios errores, se muestra uno solo, en este orden: descripción, cuenta, monto, fecha, tipo, meses de MSI.
- **GAS-8.** Al guardar, el modal se cierra y la lista se actualiza. Si hay error, sigue abierto y muestra el mensaje.
- **GAS-9.** Escape o un clic fuera del modal lo cierran y descartan lo escrito, sin confirmar.
- **GAS-39.** El modal de crear y el de editar son compactos, para capturar un gasto sin desplazarse:
  - **En pantallas anchas** los campos van en dos columnas: descripción y monto, fecha y cuenta, tipo y categoría. Las notas ocupan todo el ancho, con dos renglones.
  - **En el celular** la descripción, el monto y las notas ocupan todo el ancho; fecha y cuenta comparten renglón, igual que tipo y categoría.
  - **MSI:** la casilla y el número de meses van en el mismo renglón.
  - **Para cerrar** hay una X arriba a la derecha. Abajo solo está el botón de guardar, que ocupa todo el ancho.
  - Al abrirse, el foco va a la descripción.
  - Si la pantalla es muy baja, por ejemplo con el teclado del celular abierto, el contenido se puede desplazar.

### Compras a MSI
- **GAS-10.** La opción solo aparece al crear y si la cuenta elegida tiene día de corte, sea cual sea su tipo. El servidor también rechaza MSI en una cuenta sin día de corte.
- **GAS-11.** El número de meses es un entero de 2 a 36. El valor inicial es 3.
- **GAS-12.** Se crean en una sola transacción un registro original y N mensualidades con el mismo `msiGroupId`. Todos copian notas, cuenta, categoría y tipo.
  - **Original:** lleva el total, la fecha de compra y la descripción escrita. Tiene `excludeFromTotals: true`, se ve atenuado y con la etiqueta "MSI".
  - **Mensualidades:** su descripción es `<descripción> i/N`. Tienen `excludeFromTotals: false` y no llevan etiqueta.
- **GAS-13.** Cada mensualidad vale `floor(total / N)`. Los centavos sobrantes se reparten de uno en uno desde la primera, así que la suma siempre es igual al total.
- **GAS-14.** Cada mensualidad se fecha en el día de corte de su mes. Empieza en el mes de la compra, o en el siguiente si el día de compra es posterior al corte. Si el mes no tiene ese día, se usa su último día.

| Compra | Corte | Total | Mensualidades |
|---|---|---|---|
| 2026-03-10 | 15 | $1,000.00 a 3 meses | $333.34 el 15 mar, $333.33 el 15 abr, $333.33 el 15 may |
| 2026-03-15 | 15 | $1,000.00 a 3 meses | Igual: el día de corte todavía entra en ese mes |
| 2026-03-16 | 15 | $1,000.00 a 3 meses | $333.34 el 15 abr, $333.33 el 15 may, $333.33 el 15 jun |
| 2026-01-20 | 31 | $1,000.00 a 3 meses | $333.34 el 31 ene, $333.33 el 28 feb, $333.33 el 31 mar |
| 2026-12-20 | 15 | $1,000.00 a 3 meses | $333.34 el 15 ene 2027, $333.33 el 15 feb, $333.33 el 15 mar |

### Qué cuenta en los totales
- **GAS-15.** Los totales ignoran los gastos con `excludeFromTotals: true`. Las mensualidades cuentan en el mes de su fecha, aunque sea futuro.

### Listado
- **GAS-16.** La tabla muestra una casilla para sumar (GAS-35), fecha, descripción, cuenta, categoría, tipo y monto. Muestra todos los resultados, sin paginación.
- **GAS-17.** Un gasto con notas muestra un botón con icono; al hacer clic, tocarlo o pulsar Enter aparece el texto, y Escape o un clic fuera lo cierran.
- **GAS-18.** El orden inicial es por fecha descendente. Se puede ordenar por cualquier columna: la primera vez ascendente y, al repetir el clic, se invierte. En la URL, una columna inválida usa la columna inicial y una dirección inválida usa la dirección inicial, cada una por separado: `?sort=x&dir=asc` ordena por fecha ascendente. Ordenar conserva la búsqueda, el periodo y el filtro de GAS-38.

### Sumar gastos seleccionados
- **GAS-35.** Cada fila de la tabla empieza con una casilla para sumar su monto. Seleccionar no cambia ningún dato, así que también está disponible con permiso de Lectura (LIB-3).
  - **Compra original de MSI:** no tiene casilla, porque no cuenta en los totales (GAS-15). Los lectores de pantalla oyen el motivo.
  - **Mensualidades:** sí se pueden seleccionar, también las futuras, aunque no se puedan editar (GAS-29).
  - **Casilla del encabezado:** selecciona o quita todas las filas de la lista que tienen casilla. Si solo hay algunas seleccionadas, se ve en estado intermedio. Si ninguna fila tiene casilla, está deshabilitada.
- **GAS-36.** Con al menos un gasto seleccionado aparece una barra con la cantidad, la suma y el botón "Quitar selección": "Seleccionados: 5 · Total: $1,234.56".
  - La barra queda fija en la parte baja de la pantalla mientras la tabla está a la vista, también en el celular, y no tapa la fila que tiene el foco del teclado.
  - Los lectores de pantalla oyen la cantidad y la suma cada vez que cambian.
- **GAS-37.** La suma solo incluye gastos de la lista que se está viendo.
  - Ordenar conserva la selección. Cambiar la búsqueda, el periodo o el filtro de GAS-38 la quita.
  - Al editar el monto de un gasto seleccionado, la suma se actualiza. Si el gasto se elimina o deja de aparecer en la lista, sale de la suma.
  - Editar una compra a MSI vuelve a crear sus mensualidades (GAS-30), así que las que estaban seleccionadas dejan de estarlo.
  - La selección no se guarda: se pierde al recargar o salir de la página.

### Filtros
- **GAS-19.** La lista muestra un periodo, que va en la URL en el parámetro `month`:
  - **Un mes:** `month=AAAA-MM`, igual que en el inicio.
  - **Un año completo:** `month=AAAA`.
  - **Todas las fechas:** `month=all`, incluidas las mensualidades futuras.
  - Sin `month`, o con un valor inválido, se muestra el mes actual según la hora de México (`America/Mexico_City`). No hay rango libre, y los parámetros antiguos `from` y `to` se ignoran.
- **GAS-20.** El selector de periodo es una sola lista desplegable que muestra el periodo elegido: "Noviembre 2026", "Todo 2026" o "Todas las fechas".
  - **Opciones:** empieza con "Todas las fechas" y sigue con los años, del más reciente al más antiguo. Cada año es un grupo con "Todo <año>" y sus meses de GAS-21, también del más reciente al más antiguo.
  - **Al elegir una opción:** el filtro se aplica al instante, sin botón.
  - **Para cerrarla sin cambiar nada:** Escape o un clic fuera. Se puede usar con teclado.
- **GAS-21.** La lista ofrece solo los meses que tienen al menos un gasto, incluidas las mensualidades futuras, más el mes actual y el periodo que se está viendo, aunque no tengan gastos. Un año aparece solo si tiene algún mes en la lista o si es el periodo que se está viendo. Un gasto con una fecha mal escrita agrega solo su mes y su año. Con el filtro de GAS-38, solo cuentan los gastos de esa cuenta o categoría.
- **GAS-22.** La búsqueda encuentra texto dentro de la descripción, la categoría o la cuenta del periodo elegido, sin distinguir mayúsculas ni acentos: `cafe` encuentra `Café`. La `ñ` cuenta como `n`. Se aplica sola a los 300 ms de dejar de escribir, o al instante con Enter, y funciona aunque la página no haya terminado de cargar. Cambiar de periodo conserva la búsqueda y el filtro de GAS-38. Con "Todas las fechas", la búsqueda revisa todo el historial.
- **GAS-23.** "Limpiar filtros" quita la búsqueda y el filtro de GAS-38, y vuelve al mes actual con el orden inicial; lo que se estaba escribiendo no se vuelve a aplicar. Solo aparece si hay búsqueda, filtro de GAS-38 o si el periodo elegido no es el mes actual.
- **GAS-33.** Un periodo sin gastos muestra "No hay gastos en <mes>", "No hay gastos en <año>" o "No hay gastos" si es todas las fechas. Una búsqueda sin resultados muestra el mensaje de búsqueda actual.
- **GAS-34.** El enlace del inicio a Gastos abre el mismo mes que se ve en el inicio.
- **GAS-38.** La lista se puede limitar a una cuenta o a una categoría, con `account=<id>` o `category=<id>` en la URL. Se llega desde Cuentas (CUE-16) y Categorías (CAT-14).
  - **Se ve** una etiqueta con el nombre, como "Cuenta: BBVA" o "Categoría: Comida", con un botón para quitar solo ese filtro. Quitarlo conserva la búsqueda, el periodo y el orden.
  - **Es la misma tabla:** se puede buscar, ordenar, cambiar de periodo, editar y sumar igual que sin el filtro.
  - **Si un gasto cambia** a otra cuenta o categoría, sale de la lista.
  - **Una cuenta o categoría inexistente o de otro libro** se ignora y la lista se muestra sin ese filtro. Si la URL trae las dos, se aplican ambas.
- **GAS-24.** La barra de filtros se oculta si no existe ningún gasto.

### Editar
- **GAS-25.** El lápiz abre un modal con las validaciones de GAS-6 y GAS-7. No ofrece convertir un gasto a MSI. Si el registro no tiene tipo, hay que elegir uno para guardar.
- **GAS-26.** Doble clic edita fecha, descripción, cuenta, categoría, tipo o monto en la tabla. Las notas solo se editan en el modal.
  - **Texto, fecha y monto:** guardan con Enter o al salir del campo. Escape cancela.
  - **Listas:** guardan al elegir una opción. Salir del campo o Escape cancela.
  - **Error:** se muestra debajo de la tabla y la celda sigue en edición.
- **GAS-27.** Editar un gasto normal solo cambia ese registro.

### Cambios en compras a MSI
- **GAS-29.** Las mensualidades no se editan ni se eliminan, pero sí se pueden seleccionar para sumarlas (GAS-35). Su fila no ofrece lápiz, doble clic ni botón de eliminar, y su descripción va en gris, más tenue que la de los gastos normales. Los lectores de pantalla oyen que se cambian desde la compra original; ese aviso no se ve. El servidor también rechaza esos cambios.
- **GAS-30.** Editar el registro original, desde el modal o en la tabla, regenera todas sus mensualidades en la misma transacción, también las de meses pasados:
  - **Copian del original:** descripción, notas, cuenta, categoría y tipo (GAS-12).
  - **Se recalculan:** montos (GAS-13) y fechas (GAS-14), con el día de corte vigente de la cuenta.
  - *(S10, auditoría de seguridad, aprobado el 2026-11-25).* Si el original se edita a la vez desde dos lugares, el resultado DEBERÁ ser el de una sola edición completa: el original y sus mensualidades siempre cuadran (GAS-13).
- **GAS-31.** El número de meses es la cantidad de mensualidades que tenga el grupo y no se puede cambiar. Para cambiarlo, se elimina la compra y se crea de nuevo.
- **GAS-32.** Si la cuenta del original no tiene día de corte, la edición se rechaza con el mismo error de GAS-10 y no se guarda nada.

### Eliminar
- **GAS-28.** Eliminar pide confirmación. Un gasto normal borra solo ese registro. El registro original de MSI borra todo su grupo. Una mensualidad no se puede eliminar (GAS-29).

## Por decidir
Así funciona hoy, pero podría no ser lo que quieres. Cada punto queda igual hasta que decidas; al cambiarlo, se actualiza la regla y el código.

- **D-5. Mensaje inicial confuso (baja).** Sin ningún gasto, se muestra "No hay gastos que coincidan con tu búsqueda" en vez de "Aún no tienes gastos registrados".
- **D-6. Conteo de registros (baja).** El contador del inicio suma filas: una compra a 3 meses cuenta como 4 registros.
- **D-7. Fechas imposibles fuera del navegador (baja).** El selector de fecha no las permite, pero el servidor convierte `2026-02-31` en 3 de marzo en vez de rechazarla.
- **D-8. Errores sin mensaje propio (baja).** Editar o borrar un registro que ya no existe, o usar una cuenta borrada desde otra pestaña, muestra un error genérico.
- **D-9. Mensualidades de $0.00 (baja).** Si el total tiene menos centavos que meses, como $0.02 a 3 meses, alguna mensualidad vale $0.00 aunque GAS-2 pide montos mayores que 0. Recomiendo rechazar esa compra.
- **D-10. El original puede quedar fuera del mes que ves (baja).** Si una mensualidad cae en un mes distinto al de la compra, el original no aparece en ese mes y hay que ir al mes de la compra para editarlo. Recomiendo un enlace de la mensualidad a su original.
