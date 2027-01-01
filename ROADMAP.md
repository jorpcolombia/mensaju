# Hoja de ruta de Mensaju

Revisión del alcance a diciembre de 2026 y funcionalidades propuestas, por prioridad. Lo que ya existe está en [FUNCIONALIDADES.md](FUNCIONALIDADES.md).

## Dónde estamos

La web está completa como mensajería: organizaciones con varias cuentas y permisos, cuentas personales, clientes que entran con Clerk, código por SMS o WhatsApp, chat con adjuntos, notas de voz, stickers, respuestas, reacciones, edición, reenvío, estados de entrega, presencia, notificaciones web, búsqueda, enlaces públicos `/m/…`, listas de difusión, verificación, planes con límites, API con tokens, webhooks, servidor MCP y tres idiomas.

## Hecho en diciembre de 2026

- **Solicitudes de mensaje.** Lo que una cuenta escribe primero llega aparte, en la pestaña *Solicitudes*. Hasta que la persona responda o acepte, la cuenta puede enviar 3 mensajes y no ve si se leyeron.
- **Bloquear y reportar** (antes P0-1). Los reportes guardan los últimos mensajes tal como estaban, avisan por correo a los administradores y se revisan en `/admin/reports`.
- **Webhooks salientes por cuenta** (antes P0-2): mensajes nuevos y cambiados, lectura, solicitud aceptada, bloqueo y desbloqueo. Van firmados, con reintentos, registro de entregas y protección contra direcciones internas.
- **Derechos sobre los datos** (antes P0-3): el cliente descarga todo lo que guardamos de él y puede borrarlo desde `/account`.
- **Conversaciones por documento** (antes P0-4): el formulario, la documentación de la API y la herramienta MCP avisan que nadie verá ese mensaje.

- **Paridad con WhatsApp** en el chat: vista previa de enlaces, ubicación, contactos, mensajes destacados, galería de la conversación, marcar como no leído (la conversación o desde un mensaje), última vez y confirmaciones de lectura ocultables, encuestas, botones y listas, mensajes temporales y fotos para ver una vez.
- **App Android nativa** (antes P2-12): clientes y equipo, bandeja, conversaciones con todos los tipos de mensaje, envío de fotos, videos, documentos, notas de voz, stickers, ubicación y contactos, reacciones, respuestas, edición, tiempo real y notificaciones, en tres idiomas.
- **Herramientas del equipo** (antes P1-6, P1-7 y P1-8): respuestas rápidas con `/`, etiquetas, notas internas con menciones, mensajes de bienvenida y de ausencia con horario de atención, y mensajes programados. Todo con su ruta para tokens y, casi todo, con herramienta MCP.
- **Enlaces y campañas**: enlaces `/m/<organización>/<canal>` (aleatorios hasta la verificación), texto prellenado y UTM guardados como visitas (`GET /link-visits`, webhook `link.visited`).
- **Contactos y difusión**: identificador propio de cada contacto, envío a muchos desde Excel o CSV, listas de difusión por API y MCP, y como mucho 2 solicitudes nuevas al día por persona.
- **Entrada y apariencia**: una sola puerta para personas y equipos, cambio de teléfono, entrada con QR en Android, Turnstile solo en producción, temas claro y oscuro.
- **Otros**: GIFs y stickers de KLIPY (web y Android), búsqueda en el panel de administración, retiro de versiones viejas de Android, páginas de industrias y de comparación con otras apps.

## P0: lo que queda antes de crecer

| # | Funcionalidad | Por qué |
|---|---|---|
| 1 | **Operación**: crear el proyecto de Sentry y poner `SENTRY_DSN` en `prd` (el código ya está), alertas sobre `/health` y sobre los trabajos fallidos, copias de seguridad de Atlas verificadas, y separar desarrollo y producción en clústeres distintos. | Desarrollo y producción comparten clúster; un error en `mensaju_dev` puede afectar el rendimiento de producción. |
| 2 | **Verificar el documento de identidad**, o quitar esa opción. | Hoy solo se avisa: un mensaje por cédula no lo ve nadie. Verificarlo exige una fuente confiable (por ejemplo, un proveedor de validación de identidad). |
| 3 | **Que el equipo pueda borrar una conversación**, y un plazo de conservación de los mensajes. | Lo pide la política de datos para la información que la organización ya no necesita. Falta decidir si borrarla también la quita para el cliente. |
| 4 | **Cola de reportes con medidas automáticas**: suspender temporalmente una cuenta con varios reportes abiertos hasta que un administrador la revise. | Hoy un administrador tiene que verlos a tiempo. |

## P1: productividad del equipo y ventas

| # | Funcionalidad | Notas |
|---|---|---|
| 5 | **Asignar conversaciones** a un miembro y marcarlas como abiertas o resueltas, con filtros "mías", "sin asignar" y "resueltas". | Encaja con `AccountAccess`: solo se puede asignar a quien tiene `messages:send`. El estado va en `Conversation` (es del equipo), no en `ConversationPreference` (es de cada persona). |
| 6 | **Catálogo de productos** de la cuenta, para enviar un producto o una lista en la conversación. | Quedó fuera de la paridad con WhatsApp de diciembre. |
| 7 | **Respuesta automática cuando nadie contesta en X minutos**. | El horario de atención y el mensaje de ausencia ya existen; falta el disparador por tiempo sin respuesta. |
| 8 | **Llamadas de voz y video**, y **grupos**. | Necesitan WebRTC (y un servidor TURN) o un proveedor; los grupos cambian el modelo de una conversación por cliente. |
| 9 | **Pago en línea de los planes** (Wompi o Mercado Pago para Colombia), con cambio de plan automático. | Hoy `/pricing` solo manda un correo y un administrador asigna el plan a mano. |
| 10 | **Métricas por cuenta**: conversaciones nuevas, mensajes, tiempo de primera respuesta, uso del plan en el tiempo. | El uso ya se cuenta en Redis; falta guardar el histórico. |
| 11 | **Registro de actividad de la organización**: quién invitó, quitó, cambió permisos o creó tokens. | Hoy solo se audita la verificación y los planes (`ApprovalAuditLog`). |

## P2: alcance mayor

| # | Funcionalidad | Notas |
|---|---|---|
| 12 | **App Android: lo que falta.** Push con la app cerrada (proyecto de Firebase), clave de firma y publicación en Play Store; crear encuestas y reenviar; herramientas del equipo (difusión, etiquetas, respuestas rápidas, notas, programados). | La app ya funciona (ver *Hecho*); el detalle está en `apps/android/CLAUDE.md`. |
| 13 | **Publicar la app iOS**: firma y TestFlight, push (APNs), entrar con Apple, borrar la cuenta del equipo desde la app, y enviar stickers, GIFs, ubicación y contactos. | La app ya existe (`apps/ios`), pero falta la cuenta de Apple Developer (US$99 al año) y probarla en un iPhone. |
| 14 | **Asistente de IA dentro de Mensaju**: sugerir respuestas o contestar solo las preguntas frecuentes, con traspaso a una persona. | El MCP ya da las piezas; esto lo pone al alcance de quien no tiene un cliente MCP. |
| 15 | **OAuth en el servidor MCP**, para clientes que no aceptan un encabezado fijo (ChatGPT). | |
| 16 | **Doble factor obligatorio para el personal** (configuración de Clerk) y para los administradores de la plataforma. | Casi todo es configuración; falta exigirlo en `requireAdminSession`. |

## Deuda técnica

- Las pruebas de extremo a extremo (`packages/e2e`) no corren en CI: correrlas contra un entorno de staging en cada fusión a `develop`.
- Clerk, Ably, S3, Onurix, Atria y Resend solo se prueban con dobles; una prueba de humo diaria contra staging detectaría cambios de los proveedores.
- Onurix exige una IP de salida fija registrada: documentar cómo se obtiene en Railway y qué pasa si cambia.
- La documentación de la API (`/docs`, `components/ApiDocs.tsx`) se escribe a mano: generar al menos la lista de rutas desde los esquemas de `lib/schemas.ts` para que no se desactualice.

## Revisión del 18 de diciembre de 2026

Se revisó todo el código y se corrigió lo encontrado: el reenvío ya respeta el bloqueo y las solicitudes (y no duplica), el equipo bloqueado no edita ni reacciona, `enqueueOrThrow` para lo que no puede perderse, `CastError` → 404, búsqueda de la bandeja limitada y acotada, filtros SSRF de IPv6, paginación del panel de administración y del directorio, registros con pino y Sentry opcional, revisión de variables al arrancar, `/api/health` real, ruta OAuth sin uso eliminada; en la web, cabeceras de seguridad y CSP en modo informe, Ably con SRI, token nuevo en cada subida, `ApiError` tipado, textos para todos los códigos de error, pruebas unitarias (vitest), robots y sitemap, accesibilidad y rendimiento del hilo, documentación de la API en el servidor y diccionarios del servidor aparte; en Android, `versionCode` 2, cola de envíos de la app, sesión cifrada, R8, borrar los datos desde la app, intents seguros; en la infraestructura, dependencias sin vulnerabilidades conocidas (mongoose 9), Dockerfile de producción, CI con auditoría y Dependabot, y `pnpm dev` que construye y arranca solo el monolito.

**Queda, y necesita a alguien fuera del código**

| # | Qué | Por qué |
|---|---|---|
| R1 | **Activar Native API en la instancia de producción de Clerk.** | La versión release de Android recibe `native_api_disabled`: el equipo no puede entrar en la app publicada. |
| R2 | **Revisar en Doppler `prd` las variables obligatorias** (`MONGODB_URI`, `REDIS_URL`, `WEB_BASE_URL`, `CLERK_SECRET_KEY`, `CUSTOMER_JWT_SECRET`, `ABLY_API_KEY`, `S3_BUCKET`, `S3_REGION`) antes de desplegar. | Con `NODE_ENV=production` el servidor ya no arranca si falta una. Quitar también `GOOGLE_OAUTH_CLIENT_ID` y `APPLE_OAUTH_CLIENT_ID`, que ya no se leen. |
| R3 | **Pasar la CSP de `Report-Only` a obligatoria** tras revisar la consola en producción (pasos en `apps/web/CLAUDE.md`). | Una CSP equivocada rompería Clerk; por eso salió en modo informe. |
| R4 | **Probar la imagen de Docker** (`docker build -f services/api/Dockerfile .`) antes del próximo despliegue. | Se cambió por completo y no había Docker en la máquina donde se hizo. |
| R5 | **Android en la Play Store:** clave de firma real y AAB, proyecto de Firebase, probar la versión release con R8 en un teléfono (Clerk, Ably, Media3), y después `ANDROID_MIN_VERSION_CODE=2`. | R8 solo falla en tiempo de ejecución si falta una regla. |

**Pendiente en el código**

- Dividir el diccionario del navegador por área (bandeja, panel, administración); hoy solo se separaron los textos del servidor.
- Las pruebas de extremo a extremo siguen fuera de CI (ver *Deuda técnica*).
- Los límites de los packs de stickers (30 stickers, 20 packs) viven solo en `services/api`; pasarlos a `limits.ts` para que los textos de la web no los escriban a mano.
