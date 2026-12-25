# Plan: Agregar gastos desde el iPhone

**Estado:** Aprobado el 2026-12-24. La migración se aplica solo con confirmación aparte.

## Decisiones
- **Una dirección HTTP y no una Server Action:** Atajos solo puede llamar a direcciones normales. Es la única excepción y no usa cookies.
- **Tabla nueva `QuickAddKey`:** `userId` único, `bookId`, hash SHA-256 de la clave, fechas de creación y último uso, y huella del último gasto para ATA-13. Se borra junto con el usuario o el libro. Lleva RLS.
- **La clave viaja en el encabezado `Authorization`**, nunca en la URL.
- **Se reutilizan** `validate`, `pesosToCents` y `canWrite`: las reglas no se duplican.
- **Sin dependencias nuevas.**

## Pasos
1. Migración que solo agrega la tabla, según `docs/migrations.md`: se prueba en una base local desechable, se respalda producción y se aplica **con confirmación del dueño**, antes que el código.
2. `/api/quick-expense`: `GET` devuelve cuentas, tipos y categorías; `POST` guarda el gasto. Se agrega esa ruta exacta a las públicas en `src/proxy.ts` y a la regla de acceso de `AGENTS.md`.
3. Pantalla `/shortcut` y su enlace en el menú.
4. Crear el atajo en el iPhone con los pasos de la pantalla.

## Verificación
- Lint, tipos y `npm test`, con pruebas de mutación de la clave, los permisos y los duplicados.
- Petición sin clave, con clave anulada, de Lectura y con una cuenta de otro libro: todas se rechazan.
- Prueba final en el iPhone, contra producción y con la cuenta `dev@myfinances.test`, porque Dev está detrás del login de Vercel.
