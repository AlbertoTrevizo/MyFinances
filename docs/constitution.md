# Constitución de Mis Finanzas

1. **Stack mínimo.** Next.js, TypeScript, Tailwind y Prisma, con Server Actions. Toda dependencia nueva de runtime se justifica en su spec.
2. **La spec es la fuente de verdad.** `specs/<feature>/spec.md` define el comportamiento: todo cambio se aprueba primero en la spec, y spec y código cambian en el mismo commit; si difieren, manda la spec.
3. **Lógica separada de la UI.** Las reglas y los cálculos de negocio viven en `src/lib`, sin React; `src/components` y los archivos `"use client"` no importan Prisma.
4. **Tests con lo mínimo.** Toda función pura con ramas en `src/lib` tiene al lado un `*.check.ts` sin framework, que corre con `npx tsx`. Las acciones se prueban sin framework contra un Postgres temporal (`*.db.test.ts`). Playwright se permite solo para las pruebas de navegador. Ninguna prueba usa la base real, y todas pasan antes de publicar.
5. **Persistencia.** PostgreSQL solo vía Prisma, sin SQL crudo en la app; el esquema cambia solo con migraciones versionadas; el dinero es `Int` en centavos; toda tabla nueva activa RLS en su migración.
6. **Idioma.** Código, comentarios, commits y nombres de archivos y carpetas en inglés; el contenido de `docs/` y `specs/` en español; todo texto visible al usuario sale de `src/i18n/dictionaries` (es y en), nunca literal.

El código existente se ajusta cuando se toca; una funcionalidad sin spec la recibe antes de su primer cambio.
