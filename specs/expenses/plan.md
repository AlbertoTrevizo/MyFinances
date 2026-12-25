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
