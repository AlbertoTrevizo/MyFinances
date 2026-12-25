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
