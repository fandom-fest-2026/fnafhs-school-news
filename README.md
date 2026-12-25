# FNAFHS School News · Dónde está cada cosa

La web y la API viven en este mismo repositorio, ordenadas por dominio (Domain-Driven Design). Qué es cada dominio y qué palabras usa: [`DOMINIO.md`](DOMINIO.md).

| Parte | Hecho con | Carpeta |
|---|---|---|
| Frontend | HTML, CSS y JavaScript, sin compilación | raíz, `src/` e imágenes |
| Backend | PHP 8 sin librerías externas y MySQL/MariaDB | `api/` |

## Frontend
- Raíz: `index.html`, `admin.html`, `sw.js`, `manifest.webmanifest` e iconos (no moverlos).
- `src/principal/`: página principal, menú, logos, configuración y diseño para celular (`responsive.css`).
- `src/navidad/`: todo lo navideño (tema, árbol y diseños de sección).
- `src/departamentos/`: clubes. `src/juegos/`: arcade, roles y misiones.
- `src/comunidad/`: comunidad, campus y bandas. `src/colegio/`: equipo y roles escolares.
- `src/radio/`: radio escolar. `src/admin/`: panel privado.
- `banners/`, `equipo/`, `logos/`, `personajes/`: imágenes.
- `docs/`: notas.

Si cambias un archivo, sube su número `?v=` en el HTML y el nombre de la caché en `sw.js`.
Fabian no olvidar porfavor cuando lo toques :D

## Backend (`api/`)
```
api/
  index.php        entrada única: reparte cada /api/<ruta>
  compartido/      lo que usan todos: base de datos, permisos, eventos, fechas, errores
  contextos/       un dominio por carpeta
    <contexto>/
      contexto.php       ficha: propósito, tablas, casos de uso y reacciones
      publico.php        lo único que otros contextos pueden usar (si hace falta)
      dominio/           reglas del negocio, sin base de datos
      aplicacion/        casos de uso; <nombre>.php atiende /api/rpc/<nombre>
      infraestructura/   permisos de sus tablas y consultas
  sql/             tablas propias de la API
  tools/           scripts de mantenimiento (solo por SSH)
```
Cada contexto tiene solo las carpetas que necesita.

### Cómo agregar algo
- **Un caso de uso:** crea `contextos/<contexto>/aplicacion/<nombre>.php` y anótalo en `casos_de_uso` de su `contexto.php`. Si no está anotado, no existe para la web.
- **Una tabla:** anótala en `tablas` de un solo contexto y escribe sus permisos en `infraestructura/permisos.php`. Sin permisos, nadie la ve.
- **Una reacción** (hacer algo cuando cambia una tabla de otro contexto): anótala en `reacciones` del contexto que reacciona.
- **Un contexto nuevo:** crea su carpeta con `contexto.php`, agrégalo a `CONTEXTOS` en `compartido/contextos.php` y descríbelo en `DOMINIO.md`.

### Configuración
La clave de la base está en `fnafhs_config.php`, en el servidor y fuera de `public_html`; nunca va al repositorio. `api/compartido/configuracion.php` la busca según su propia ubicación, así que no lo muevas de carpeta. Para desarrollo sirve `api/config.local.php` (ignorado por git).

`api/.htaccess` impide abrir desde el navegador las carpetas internas. Si creas una carpeta nueva dentro de `api/`, agrégala ahí.

## Ramas
- `main`: producción. Lo que llega aquí se publica en la web.
- `develop`: ensayo. Aquí se junta y se prueba todo.
- `feature/...` y `fix/...`: salen de `develop` y vuelven a `develop`.
