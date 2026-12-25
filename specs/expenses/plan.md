# Plan: Selector de periodo en una sola lista

**Estado:** Aprobado el 2026-12-24. Implementa GAS-20 y GAS-21 de `spec.md`.

## Decisiones
- **Un `<select>` nativo con `<optgroup>` por año**, con `selectField`, igual que el selector del inicio. Reemplaza el panel `<details>` y su código para cerrarlo: el navegador ya resuelve Escape, clic fuera y teclado.
- **Los periodos se calculan en `src/lib/date.ts`**, sin React. La página les pone texto con `formatMonth`, `periodYear` y `periodAll`.
- **La URL no cambia:** `month=AAAA-MM`, `month=AAAA` o `month=all` (GAS-19).

## Cambios
1. `src/lib/date.ts`: `expensePeriods(dates, currentMonth, selected)` devuelve los años con sus meses, ambos en orden descendente y sin repetir. Incluye el mes actual y el periodo elegido; un año elegido sin gastos aparece sin meses. Se quitan `expenseYears` y `monthNames`, que dejan de usarse.
2. `src/lib/date.check.ts`: casos de GAS-21 en lugar de los de las funciones retiradas.
3. `src/app/expenses/page.tsx`: arma las opciones y las pasa a `ExpenseFilters`.
4. `src/components/ExpenseFilters.tsx`: un solo `<select name="month">` con etiqueta visible. Conserva la búsqueda, el orden y el estado pendiente.
5. `src/i18n/dictionaries`: `periodLabel` reemplaza a `monthLabel`, `yearLabel`, `monthAll` y `yearAll` de los filtros.

## Verificación
- Lint, tipos y `npm test`, con pruebas de mutación de los casos nuevos.
- En Chrome: elegir mes, año y todas las fechas; teclado y Escape; conservar la búsqueda; ancho de teléfono.

---

# Plan: Sumar gastos seleccionados

**Estado:** Aprobado el 2026-12-24. Implementa GAS-35 a GAS-37 de `spec.md` e INI-3 de `specs/home/spec.md`.

## Decisiones
- **Casillas nativas en una columna propia.** Funcionan con teclado y lectores de pantalla, y no chocan con el doble clic para editar (GAS-26).
- **Solo se guardan los ids.** La suma se calcula con las filas actuales, así que editar o eliminar un gasto la corrige sin código extra.
- **La barra es `sticky bottom-0`, hermana de la tabla.** Dentro de la zona con desplazamiento se pegaría a la tabla y no a la pantalla.
- **La selección se quita al cambiar búsqueda o periodo**, comparando con el valor anterior como en `ExpenseFilters`. No se usa `key`: volver a montar la tabla perdería una edición abierta.

## Cambios
1. `src/lib/selection.ts` y `selection.check.ts`: `summarizeSelection(rows, selectedIds)` devuelve los ids seleccionables, la cantidad, el total en centavos y si están todos o algunos. Ignora las compras originales de MSI y los ids que ya no existen.
2. `src/components/RowSelection.tsx`: hook, casillas y barra, compartidos por las dos tablas.
3. `ExpensesTable.tsx` y `MonthExpensesTable.tsx`: columna de casillas y barra. La tabla del inicio pasa a ser componente de cliente y recibe solo los textos que usa.
4. `src/app/expenses/page.tsx`, `src/app/page.tsx` y `src/i18n`: textos nuevos en `expenses.selection`.

## Verificación
- Lint, tipos y `npm test`, con pruebas de mutación de los casos nuevos.
- En Chrome, en escritorio y celular: seleccionar, todos, estado intermedio, ordenar, buscar, cambiar de periodo, editar y eliminar; teclado; doble clic y listas de la tabla.

---

# Plan: Modal de gastos compacto

**Estado:** Aprobado el 2026-12-24. Implementa GAS-39 de `spec.md` y ajusta UI-2 de `specs/ui-modernization/spec.md`.

## Decisiones
- **Un solo formulario para crear y editar**, como hoy: los dos modales cambian igual.
- **La X va al final en el HTML y arriba en la pantalla.** Así `showModal()` sigue dando el foco inicial a la descripción y no a la X.
- **Los modales de usuarios y de eliminar no cambian:** ya tienen su propio botón "Cancelar" y conservan su ancho.

## Cambios
1. `src/components/Modal.tsx`: con `closeLabel`, muestra la X en lugar del botón de abajo y usa el ancho mayor.
2. `src/app/expenses/ExpenseForm.tsx`: cuadrícula de dos columnas, notas de dos renglones, MSI en un renglón y botón de ancho completo.
3. `src/components/icons.tsx`: icono de la X.

## Verificación
- Lint, tipos y `npm test`.
- En Chrome: sin desplazamiento en 1280×720, 1366×650, 390×844 y 375×667, con y sin MSI; foco inicial, X, Escape, clic fuera, error del servidor y guardado.

---

# Plan: Gastos de una cuenta o categoría

**Estado:** Aprobado el 2026-12-24. Implementa GAS-38 de `spec.md`, CUE-10 y CUE-16 de `specs/accounts/spec.md` y CAT-14 de `specs/categories/spec.md`.

## Decisiones
- **Se reutiliza `/expenses` con `account` y `category` en la URL**, no una página nueva: búsqueda, orden, periodo, edición y suma ya funcionan ahí.
- **El filtro se valida contra las cuentas y categorías del libro activo**, que la página ya carga. Un id ajeno o inexistente se ignora, y nunca revela datos de otro libro.
- **La barra de filtros depende de todos los gastos del libro** (GAS-24); los periodos, solo de los gastos filtrados (GAS-21).

## Cambios
1. `src/app/expenses/page.tsx`: lee y valida el filtro, limita la consulta y los periodos, y lo pasa a la barra y a la tabla.
2. `src/components/ExpenseFilters.tsx`: etiqueta con X para quitar el filtro; la búsqueda y el periodo lo conservan.
3. `src/components/ExpensesTable.tsx`: ordenar conserva el filtro y cambiarlo quita la selección.
4. `src/app/categories/page.tsx` y `src/components/AccountsTable.tsx`: el nombre es un enlace. En cuentas se quita la edición del nombre con doble clic, también en `src/app/accounts/actions.ts`.
5. `src/i18n`: texto para quitar el filtro.

## Verificación
- Lint, tipos y `npm test`, con `book-scope.check.ts` en verde.
- En Chrome: abrir desde cuentas y categorías, quitar el filtro, buscar, ordenar, cambiar de periodo, limpiar y un id inválido.
