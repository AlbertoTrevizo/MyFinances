# Plan: pruebas automáticas de toda la app

**Estado:** Aprobado el 2026-12-25.

Objetivo: después de cada cambio, correr las pruebas y saber si algo se rompió antes de publicar.

## Reglas que cambian
- `docs/constitution.md`, regla 4: las reglas de `src/lib` siguen probándose sin framework (`*.check.ts`); se permite Playwright solo para las pruebas de navegador.
- `AGENTS.md`: agregar los comandos nuevos y permitir `prisma migrate deploy` solo contra la base temporal de pruebas.
- Playwright (`@playwright/test`) entra como dependencia de desarrollo; no llega a producción.

## Seguridad de tus datos
- Las pruebas usan un Postgres temporal en Docker, con datos inventados, que se borra al terminar.
- Si la base no es la local de pruebas (`127.0.0.1` y su puerto), se detienen antes de conectarse. Nunca usan Supabase.
- Las claves de correo y Google van vacías: no se envía ningún correo ni se llama a Google.

## Etapa 1: acciones contra una base real (`npm run test:db`)
- Preparación: levantar la base, aplicar todas las migraciones y limpiar los datos entre pruebas.
- Gastos: crear, editar, editar en la tabla y borrar; en MSI, crear, regenerar mensualidades y borrar el grupo completo.
- Cuentas, categorías y presupuesto: guardar, nombres repetidos y borrar cuando tienen gastos.
- Permisos: en cada acción, un usuario de Lectura o de otro libro no puede cambiar nada.
- Acceso: registro, confirmar correo, login con bloqueo por intentos y restablecer contraseña. En Google, solo nuestra parte, con respuestas simuladas.
- Atajo: 12 envíos idénticos al mismo tiempo guardan un solo gasto.

## Etapa 2: navegador (`npm run test:e2e`)
- Playwright abre la app compilada con la misma base temporal, en tamaño de computadora y de celular.
- Unas 10 pruebas: entrar y salir; crear un gasto; compra a MSI; editar cuenta y categoría en la tabla; borrar; filtrar por periodo, cuenta y categoría; sumar filas; presupuesto; usuario de Lectura; crear y eliminar la clave del atajo.

## Automatización
- `npm test` sigue siendo rápido y sin base; `npm run test:all` corre todo.
- GitHub corre las tres en cada subida a `dev` y `main`. Yo no subo a `main` si algo falla en `dev`.
- Desde entonces, cada funcionalidad nueva incluye sus pruebas.

## Cómo lo hacemos
- Codex programa una etapa a la vez y yo reviso; cada prueba importante se comprueba rompiendo el código a propósito.
- Si una prueba descubre un error de la app, te aviso antes de corregirlo.
- Cada etapa va en su propio commit y la subo a `dev` y `main` solo con tu permiso.

## Fuera de alcance
- El atajo dentro del iPhone, el envío real de correos, la pantalla de Google, Safari y Firefox.
- El error de invitar por correo y ATA-17, que siguen en tus pendientes.
