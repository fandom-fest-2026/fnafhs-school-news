# El dominio de FNAFHS School News

Periódico escolar y red social de la comunidad FNAFHS: noticias, rol escolar, bandas, clubes, juegos y eventos. Este documento explica el negocio sin código. Para instalar o programar, ve a [`README.md`](README.md).

## Quién la usa
- **Visitante:** lee lo público, sin cuenta.
- **Estudiante:** tiene cuenta y perfil; publica, comenta, juega y participa.
- **Cargos de departamento:** presidencia y vicepresidencia aprueban ingresos y contenido; el Equipo de Arte revisa las noticias.
- **Líder de banda:** maneja su banda.
- **Administración:** designa cargos, entrega insignias y ve el panel privado.

## Los contextos (áreas)
Cada área es dueña de sus datos y sus reglas. Las demás le preguntan o reaccionan a lo que le pasa, pero no cambian sus reglas.

| Contexto | Para qué existe | API | Pantallas |
|---|---|---|---|
| identidad | Cuentas y perfiles: quién es cada persona, cómo entra y qué rol tiene | `api/contextos/identidad` | `src/principal` |
| periodico | Noticias, revisión editorial y comentarios | `api/contextos/periodico` | `src/principal` |
| comunidad | Eventos, concursos de fanart, encuestas, avisos y buscador | `api/contextos/comunidad` | `src/comunidad` |
| logros | Insignias, misiones, asistencia diaria y tarjetas de personajes | `api/contextos/logros` | `src/colegio`, `src/comunidad`, `src/juegos` |
| bandas | Crear bandas, unirse, salir y liderarlas | `api/contextos/bandas` | `src/comunidad` |
| departamentos | Clubes: integrantes, cargos, elecciones, contenido y chat | `api/contextos/departamentos` | `src/departamentos` |
| juegos | Partidas, experiencia, récords y ranking de departamentos | `api/contextos/juegos` | `src/juegos` |
| colegio | Rol escolar, fichas, asistencia al rol y votaciones de equipo | `api/contextos/colegio` | `src/colegio` |
| campus | Ficha del estudiante, horario, agenda, test, objetos perdidos y artista del mes | `api/contextos/campus` | `src/comunidad` |
| navidad | Especial de Navidad con contenido sorpresa | `api/contextos/navidad` | `src/navidad` |
| radio | Canciones de la radio escolar | `api/contextos/radio` | `src/radio` |
| administracion | Estadísticas de visitas y reportes | `api/contextos/administracion` | `src/admin` |
| archivos | Imágenes, videos y audios que suben los usuarios | `api/contextos/archivos` | todas |

El corazón del proyecto es la vida de la comunidad: periódico, comunidad, colegio, bandas, departamentos y juegos. Identidad y archivos son de apoyo.

## Qué pasa entre áreas
| Cuando pasa esto | Reacciona | Qué hace |
|---|---|---|
| Se publica una noticia | logros | Entrega la insignia del primer artículo |
| Se aprueba un fanart | logros | Entrega la insignia de fanart |
| Se vota en 5 encuestas | logros | Entrega la insignia de voz de la comunidad |
| Responden o dan me gusta a un comentario | comunidad | Avisa a quien comentó |
| Se acepta una solicitud de banda o de departamento | comunidad | Avisa a la persona aceptada |
| Se crea o renombra un departamento | juegos | Actualiza el ranking |
| La persona elegida como representante deja su equipo | colegio | Cierra su votación y prepara otra |

## Reglas que nunca se rompen
- Nadie cambia su propio rol.
- Una noticia enviada por un estudiante queda pendiente hasta que la aprueban.
- Una persona está en una sola banda a la vez, y la banda no pasa de su máximo.
- Solo quien integra un equipo vota en él.
- Cada juego se juega hasta 2 veces al día, y la experiencia tiene un tope diario de 250.
- Una misión se reclama una sola vez.
- La sorpresa de Navidad no se ve antes de su fecha, salvo administración y la cuenta de pruebas.

## Glosario
| Término | Qué significa aquí |
|---|---|
| Equipo | Grupo de rol al que pertenece un perfil (contexto colegio) |
| Departamento o club | Grupo del colegio con cargos, contenido y chat |
| Banda | Grupo musical de estudiantes con un líder |
| Rol | Según dónde se use: el permiso de la cuenta (identidad), el cargo (departamentos), el instrumento (bandas) o el juego de rol (colegio) |
| Asistencia | El registro diario que da racha (logros) o la del rol escolar (colegio) |
| Misión | Reto que da experiencia (logros) o historia del rol escolar (colegio) |
| Insignia | Premio visible en el perfil |
| Sobre | Paquete que da una tarjeta de personaje al azar |

## Decisiones
- **2026-12-25** · La API se ordena en 13 contextos, con los nombres que ya usaba la web. No cambia ninguna ruta, regla ni tabla.
- **2026-12-25** · El frontend se queda igual, porque ya estaba agrupado por área y no debía cambiar.
- **2026-12-25** · `develop` pasa a ser la rama de ensayo; `main` sigue siendo la que se publica.
