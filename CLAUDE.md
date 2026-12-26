# Reglas para trabajar en este repositorio

- Antes de cambiar algo, lee `DOMINIO.md` y respeta sus contextos y su glosario. El mapa de carpetas está en `README.md`.
- No trabajes directo en `main` ni en `develop`: crea la rama desde `develop`. Unir a `main` publica la web, así que necesita el sí del responsable del proyecto.
- No muevas `index.html`, `admin.html`, `sw.js`, `manifest.webmanifest`, los iconos ni `api/compartido/configuracion.php`.
- Al cambiar un archivo del frontend, sube su `?v=` en el HTML y el nombre de la caché en `sw.js`.
- Un contexto no usa archivos internos de otro: solo su `publico.php`, o reacciona a sus cambios.
- Las reglas del negocio van en `dominio/`, sin consultas a la base.
- Los nombres de `/api/rpc/<nombre>` son un contrato con el frontend: no los cambies.
- Nunca subas claves ni datos de usuarios.

## Deuda técnica
| Fecha | Qué falta | Ejemplo | Por qué puede esperar | Si no se arregla | Contexto |
|---|---|---|---|---|---|
| 2026-12-25 | `src/principal/app.js` mezcla varias áreas | Para cambiar el perfil hay que abrir el mismo archivo que las noticias | Funciona bien hoy | Cada cambio cuesta más | identidad, periodico |
| 2026-12-25 | Algunas consultas leen tablas de otro contexto | El ranking del rol lee el equipo desde los perfiles | Solo leen, no cambian nada | Si cambia una tabla, hay que buscar quién más la usa | varios |
| 2026-12-25 | Los puntajes del juego de rol están repetidos en la web y en la API | Si cambias uno y olvidas el otro, la pantalla dice 10 y se guarda 8 | Hoy coinciden | Puntajes que no cuadran | juegos |
| 2026-12-25 | **Error, conviene arreglarlo pronto:** `src/comunidad/fnafhs-comunidad.js:235` usa una variable `error` que no existe y corta el envío | Alguien llena «Publicar fanart», pulsa enviar y el fanart no se guarda | Ya estaba en `main`; se dejó igual porque este cambio no toca el frontend | Nadie puede publicar fanarts | comunidad |
| 2026-12-25 | Quedan scripts SQL de Supabase en `docs/` y `src/radio/radio.sql` | Alguien podría correrlos en la base nueva y fallarían | Nadie los usa | Confusión | radio, logros, navidad |
