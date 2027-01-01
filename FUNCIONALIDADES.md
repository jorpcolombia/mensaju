# Funcionalidades de Mensaju

Documentación interna de todo lo que la aplicación hace hoy, por área. Cada funcionalidad dice qué hace, sus reglas y límites, dónde está en la web, qué rutas de la API, herramientas MCP y eventos de webhook tiene, y en qué archivos vive.

Se actualiza en el mismo commit que agrega, cambia o quita una funcionalidad (regla en [CLAUDE.md](CLAUDE.md)). Lo que falta y su prioridad están en [ROADMAP.md](ROADMAP.md). El detalle de autenticación, permisos y modelo de datos está en [services/api/CLAUDE.md](services/api/CLAUDE.md) y [apps/web/CLAUDE.md](apps/web/CLAUDE.md).

Última actualización: 1 de enero de 2027.

**Convenciones de este documento**

- Las rutas son relativas a `/api`.
- *Token* es un token de API `snd_…` de una cuenta, con sus permisos (`messages:read`, `messages:send`, `profile:write`).
- Los límites vienen de `packages/shared-types/src/limits.ts` y `plans.ts`, salvo que se diga otro archivo.
- Los archivos de la API están bajo `services/api/src`, los de la web bajo `apps/web` y los modelos bajo `packages/db/src/models`.

---

## 1. Plataformas e idiomas

### Web instalable
- **Qué hace:** una sola aplicación Next.js sirve la consola del equipo, la bandeja del cliente, el panel de la organización, el panel de administración y el sitio público. Se instala en el teléfono como app, con un manifiesto para clientes y otro para el equipo.
- **Código:** `services/api/src/server.ts` (monolito Express + Next.js), `apps/web`.

### App Android
- **Qué hace:** app nativa (Kotlin, Jetpack Compose) para clientes y para el equipo, sobre la misma API que la web. Una sola pantalla para entrar: con WhatsApp o un código por WhatsApp o SMS (con Turnstile cuando el servidor lo pide), con el QR que muestra la web, o con Clerk (código por correo o Google); el teléfono también abre sesión de Clerk, y con Clerk la bandeja es una sola, como en la web: las conversaciones de sus cuentas y las que le escriben las organizaciones (ver "El equipo como cliente"). Cambiar de teléfono en Ajustes, o confirmar el primero a quien entró sin él. Bandeja con pestañas Chats, Solicitudes y Archivadas, filtro por cuenta y búsqueda para el equipo, fijar, silenciar, archivar, marcar como no leída, aceptar o bloquear solicitudes. Conversación con todos los tipos de mensaje (adjuntos, stickers, ubicación, contactos, encuestas con voto, botones, ver una vez, respuestas, reacciones, editado, borrado, temporales), estados de entrega, "escribiendo…" y "en línea". Envía texto, fotos y videos (galería, cámara o compartidos desde otra app, hasta 10, con opción de ver una vez), documentos (selector de archivos del sistema), notas de voz (botón de micrófono cuando no hay nada escrito, con su onda), stickers (los de la organización de la cuenta, favoritos y recientes), GIFs y stickers de KLIPY, la ubicación actual (con nombre y dirección opcionales) y contactos (escritos o elegidos de la agenda del teléfono), responde, reacciona, edita y borra. Escribir a una cuenta del directorio (cliente) o empezar una conversación por teléfono o correo (equipo). Notificaciones de mensajes nuevos que abren la conversación. En Ajustes, el cliente borra sus datos desde la app (como en `/account`) y abre la política de datos. Español, inglés y portugués según el teléfono.
- **Reglas:** las fotos se reducen a 2048 px como en la web; los límites de tamaño son los de `limits.ts`. Cada envío lleva su `clientId` y un reintento no duplica; lo que se está enviando sigue aunque se salga de la conversación (la cola es de la app, no de la pantalla). La sesión se guarda cifrada con una clave del Keystore y no entra en copias de seguridad. Solo se aceptan archivos compartidos por `content://`. La versión release pasa por R8 y no permite `http`. Con la app abierta o en segundo plano las notificaciones llegan por Ably; con la app cerrada solo por push (FCM), que necesita un proyecto de Firebase (`google-services.json` y `FCM_SERVICE_ACCOUNT_JSON`). Los documentos solo de los tipos de `DOCUMENT_TYPES`, por la extensión del nombre; las notas de voz van como `audio/mp4` con `waveform`, y las de menos de medio segundo se descartan. Micrófono y ubicación se piden la primera vez que se usan; la agenda no necesita permiso (el selector presta solo el contacto elegido). Aún no crea encuestas ni reenvía, ni tiene las herramientas del equipo; el panel y "mis datos" se abren en la web.
- **API:** las mismas rutas que la web (`/auth/otp/*`, `/auth/whatsapp/*`, `/conversations`, `/messages`, `/attachments/presign`, `/stickers`, `/stickers/klipy`, `/ably/token`, `/devices/register` con plataforma `android`).
- **Código:** `apps/android` (guía en `apps/android/CLAUDE.md`); `services/api/scripts/android-dev-session.mjs` inicia sesión en el emulador sin códigos.

### Versiones de las apps que el servidor atiende
- **Qué hace:** el servidor puede retirar versiones viejas de la app. Por debajo de la mínima, la app muestra una pantalla que solo deja actualizar (con o sin sesión); por debajo de la más reciente, un aviso que se puede cerrar en la bandeja con un botón para actualizar.
- **Reglas:** la app manda su `versionCode` en el `User-Agent` (`Mensaju-Android/<versionName> (<versionCode>)`). `ANDROID_MIN_VERSION_CODE` y `ANDROID_LATEST_VERSION_CODE` (sin definir = 0, nadie debe actualizar) y `ANDROID_UPDATE_URL` (sin definir = la página de Play Store). Las llamadas de una versión por debajo de la mínima responden `426 app_outdated` con `minVersionCode` y `updateUrl`; la web y los servidores con clave de API no se ven afectados. La app de iPhone funciona igual, con su número de compilación (`Mensaju-iOS/<versión> (<compilación>)`), `IOS_MIN_BUILD`, `IOS_LATEST_BUILD` y `IOS_UPDATE_URL` (sin definir = mensaju.com, hasta que tenga página en la App Store); su `426` trae `minBuild`. La app pregunta al abrirse y cada vez que vuelve al frente.
- **API:** `GET /app-config` (pública, responde también a versiones retiradas) → `{ android: { minVersionCode, latestVersionCode, updateUrl }, ios: { minBuild, latestBuild, updateUrl } }`; error `426 app_outdated`.
- **Código:** `services/api/src/lib/appVersion.ts`, `routes/appConfig.ts`; `apps/android/.../data/AppVersion.kt`, `ui/Update.kt`; `apps/ios/Mensaju/Data/AppVersion.swift`, `UI/Update.swift`.

### App iOS (sin publicar)
- **Qué hace:** app nativa (Swift, SwiftUI, iOS 17 o posterior) para clientes y para el equipo, que sigue a la de Android. Entrar con WhatsApp, un código por WhatsApp o SMS, el QR de la web, un código por correo o Google. Bandeja con Chats, Solicitudes y Archivadas, filtro por cuenta y búsqueda para el equipo, fijar, silenciar, archivar y marcar como no leída. Conversación con todos los tipos de mensaje, estados de entrega, "escribiendo…" y "en línea". Envía texto, fotos y videos (galería o cámara, hasta 10, con ver una vez), documentos y notas de voz; responde, reacciona, edita y borra. Escribir a una cuenta del directorio o empezar una conversación. En Ajustes, cambiar de teléfono, borrar los datos y cerrar sesión. Modo claro y oscuro según el teléfono. Español, inglés y portugués.
- **Reglas:** las mismas de Android en tamaños, `clientId`, cola de envíos y notas de voz. Los videos se convierten a MP4 (H.264) y, como las fotos, pierden la ubicación. La sesión del cliente se guarda en el Llavero, solo en ese teléfono. Las notificaciones llegan con la app abierta; con la app cerrada necesitan push (APNs) y la cuenta de Apple Developer. Aún no envía stickers, GIFs, ubicación ni contactos (sí los muestra).
- **Estado:** compila y sus pantallas de cliente se prueban en un simulador en GitHub Actions, contra una API de mentira. Falta probarla en un iPhone y con los servicios reales, y lo que pide la App Store (lista en `apps/ios/CLAUDE.md`).
- **API:** las mismas rutas que Android (`/devices/register` con plataforma `ios`).
- **Código:** `apps/ios` (guía en `apps/ios/CLAUDE.md`), `.github/workflows/ios.yml`.

### Modo claro y modo oscuro
- **Qué hace:** la web se ve en claro u oscuro. Se elige en las opciones de la cuenta: el equipo en el menú de su usuario, «Administrar cuenta» → «Apariencia» (una página dentro de la ventana de Clerk); el cliente en «Tu cuenta» (`/account`) → «Apariencia». Opciones: Claro, Oscuro o Como el dispositivo. Hasta que la persona elige, la web se ve en claro, también en las páginas públicas. El cambio se aplica al instante sin recargar, y las pantallas de Clerk siguen el mismo tema.
- **Reglas:**
  - La elección se guarda en la cookie `theme` (`light`, `dark` o `system`), solo en ese navegador; sin ella, claro. El servidor pinta la página ya en el tema elegido y, con «Como el dispositivo», un script en `<head>` lo decide antes de dibujarla, así no parpadea.
  - Los colores salen solo de los tokens de `app/globals.css` (`:root` y `:root[data-theme="dark"]`). El amarillo mango solo resalta (contadores, foco, sello, una barra lateral en lo que necesita atención); nunca es fondo.
  - No pasa por la API: es una preferencia del navegador, no viaja entre dispositivos. La app Android sigue el tema del sistema.
- **Código:** `apps/web/lib/theme.ts`, `apps/web/components/ThemeOptions.tsx`, `apps/web/components/StaffUserButton.tsx`, `apps/web/app/account/page.tsx`, `apps/web/app/layout.tsx`, `apps/web/app/globals.css`.

### Idiomas
- **Qué hace:** la web, los correos, los SMS y las notificaciones salen en español, inglés o portugués.
- **Reglas:**
  - La web se escribe en español con `t("…")` y se traduce en `lib/texts/en.ts` y `pt.ts`.
  - El idioma se guarda en la cookie `lang`. El equipo ve la app en el idioma de la organización o cuenta en uso. Quien abre el enlace de una cuenta sin haber elegido idioma recibe el de la cuenta.
  - Correos y notificaciones van en el último idioma que usó el destinatario.
  - Los correos salen en HTML con la marca de Mensaju (título, botón con la acción principal, notas destacadas y datos en tabla) y en texto plano para los programas que no muestran HTML. Lo que escriben las personas se escapa, y solo se enlazan direcciones http(s) (`lib/emailLayout.ts`).
  - Las vistas previas de mensajes se guardan en español y se traducen al mostrarlas.
- **Código:** `lib/language.ts`, `lib/email.ts` (`TEXTS`), `apps/web/lib/texts/*`.

---

## 2. Organizaciones, cuentas y equipo

### Organizaciones
- **Qué hace:** una empresa con nombre, foto, sitios web (hasta 5) e idioma. Al crearla se crea también su primera cuenta, con el mismo nombre.
- **Web:** `/panel/organizations/:id` (perfil, equipo, stickers, plan, verificación); la documentación de la API está en `/docs` (`/panel/organizations/:id/api` redirige allí).
- **API:** `POST /organizations`, `GET|PATCH /organizations/:id`, `POST /organizations/:id/avatar/presign`, `GET|POST /organizations/:id/accounts`.
- **Límites:** cuentas por organización según el plan (Free 1, Premium 5, Enterprise sin límite). Las que ya existen nunca se quitan.
- **Código:** `routes/organizations.ts`, `lib/avatars.ts`, modelo `organization`.

### Cuentas
- **Qué hace:** el perfil con el que hablan los clientes, como el perfil de un negocio en WhatsApp. Tiene nombre, foto, descripción, país, zona horaria, sitios web e idioma. Una cuenta de organización sin foto muestra la de su organización.
- **Web:** `/panel/accounts/:id` y sus secciones (perfil, enlace, acceso, tokens, webhooks, MCP, respuestas automáticas, respuestas rápidas, etiquetas, plan, verificación).
- **API:**
  - Personal: `GET|PATCH /accounts/:id`, `POST /accounts/:id/avatar/presign`.
  - Con token: `GET|PATCH /account`, `GET|PUT|DELETE /account/photo` (requiere `profile:write`).
- **Código:** `routes/accounts.ts`, `routes/account.ts`, modelo `account`. Países y zonas horarias en `packages/shared-types/src/countries.ts`.

### Cuentas personales
- **Qué hace:** un usuario sin organización tiene una sola cuenta propia, que nadie más puede usar. Su foto es la de su perfil de Clerk.
- **API:** `POST /accounts/individual`.
- **Reglas:** una por usuario; se suspende si se borra el usuario en Clerk.

### Miembros, administradores e invitaciones
- **Qué hace:** una organización tiene uno o más administradores y miembros. Los administradores invitan por correo. La invitación solo la acepta quien tenga ese correo verificado en Clerk.
- **Reglas:** el último administrador no puede dejar de serlo ni salir. Al borrar un usuario se elige otro administrador si hace falta.
- **Web:** `/panel/organizations/:id/team`; para aceptar, `/invites`.
- **API:** `GET /organizations/:id/members`, `PATCH|DELETE /organizations/:id/members/:userId`, `POST /organizations/:id/members/invite`, `POST /organizations/invites/accept`.
- **Código:** `routes/organizations.ts`, `lib/clerkUsers.ts`, modelo `organizationMember`.

### Permisos por cuenta
- **Qué hace:** a cada miembro se le da `messages:read` y, opcionalmente, `messages:send` en cada cuenta. Los administradores tienen todo en todas las cuentas de su organización. Una cuenta a la que no se tiene acceso responde 404.
- **Web:** `/panel/accounts/:id/access`.
- **API:** `GET /accounts/:id/access`, `PUT /accounts/:id/access/:userId`.
- **Código:** `lib/accessControl.ts`, el único lugar donde se calculan permisos. Modelo `accountAccess`.

### Enlace público de la cuenta
- **Qué hace:** `/m/<nombre o id>`, como `wa.me`. Muestra la cuenta y si está verificada, pide entrar si hace falta y abre la conversación. `?text=` deja un mensaje escrito, sin enviarlo.
- **Reglas:**
  - En una cuenta de organización verificada el enlace es `/m/<organización>/<canal>`: la primera parte sale del nombre de la organización (con `-2`, `-3`… si otra verificada ya la tiene) y el canal lo eligen sus administradores (al principio, el nombre de la cuenta).
  - Mientras la organización no está verificada, sus cuentas tienen un enlace aleatorio de 12 caracteres que no se puede elegir, para que nadie reparta un enlace que parezca de otro. Al verificarla los enlaces pasan al formato nuevo; si cambia de nombre, pasan al nombre nuevo cuando la vuelven a aprobar.
  - Al elegir el nombre, el formulario dice si está libre y sugiere uno que lo esté, a partir de lo escrito o del nombre de la cuenta, bajo la parte de la organización (`-2`, `-3`… si hace falta). Un nombre que otra cuenta tuvo antes cuenta como ocupado, porque todavía la abre.
  - Un enlace que cambia sigue abriendo la cuenta y lleva al actual. El del id funciona siempre.
  - Las cuentas personales eligen su nombre completo, `/m/<nombre>`.
  - Abre también para cuentas sin verificar (con aviso), nunca para cuentas bloqueadas. Al abrirlo con un idioma de cuenta, la página usa ese idioma.
- **Web:** `app/m/[name]` y `app/m/[name]/[channel]`; el nombre o el canal se elige en `/panel/accounts/:id/link`.
- **API:** `GET /accounts/link/:name`, `GET /accounts/link/:organization/:channel`, `GET /accounts/:id/link-name?wanted=` (disponibilidad y sugerencia, para el panel); `linkName` en `PATCH /accounts/:id` y `PATCH /account` (`409 link_name_requires_verification` antes de verificar).
- **Código:** `lib/accountLinks.ts`, `accountLinkPath`. Para dar enlace a las cuentas de antes: `src/scripts/relinkAccounts.ts`.

### Mensaje prellenado y UTM en el enlace
- **Qué hace:** el enlace de la cuenta lleva `?text=` (mensaje ya escrito) y las UTM de una campaña (`utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`), por ejemplo `/m/dolarhoy-co?text=Hola&utm_source=instagram&utm_campaign=navidad`. Cuando el cliente abre la conversación desde él, se guarda una llegada con el enlace, el mensaje y las UTM.
- **Reglas:**
  - El enlace viejo o por id redirige al actual conservando el mensaje y las UTM.
  - Cada UTM se recorta a 200 caracteres; el mensaje, a 4096. Abrir el mismo enlace otra vez en media hora cuenta como una sola llegada.
  - Solo las ve el equipo de la cuenta (con `messages:read`) y sus tokens; el cliente las recibe en la descarga de sus datos y se borran con la conversación.
- **Web:** en `/panel/accounts/:id/link` se arma el enlace con el mensaje y las UTM de origen, medio y campaña. El equipo ve las llegadas de cada cliente en la pestaña Origen de «Info del chat».
- **API:** `visit` en `POST /conversations`; `GET /link-visits` (filtros `accountId`, `conversationId`, `utm_*`, `since`, `until`, `before`); evento de webhook `link.visited`; herramienta MCP `list_link_visits`.
- **Código:** `lib/linkVisits.ts`, `routes/linkVisits.ts`, modelo `linkVisit`, `packages/shared-types/src/linkVisits.ts`.

### Stickers de la organización
- **Qué hace:** los administradores suben packs de stickers propios. Se convierten a WebP de 512×512 y los pueden enviar los dos lados de las conversaciones de sus cuentas.
- **Reglas:**
  - Quitar un sticker solo lo oculta para envíos nuevos; los mensajes viejos lo siguen mostrando.
  - Un administrador de la plataforma puede retirarlo, y entonces desaparece en todas partes.
- **Web:** `/panel/organizations/:id/stickers`.
- **API:** `GET|POST /organizations/:id/sticker-packs`, `DELETE /organizations/:id/sticker-packs/:packId`, `POST /organizations/:id/sticker-packs/:packId/stickers`, `DELETE /organizations/:id/sticker-packs/:packId/stickers/:stickerId`. Las imágenes son públicas en `GET /stickers/:id/image`.
- **Código:** `routes/stickerPacks.ts`, `routes/stickers.ts`, modelos en `sticker.ts`.

### Verificación
- **Qué hace:** el administrador de la organización, o el dueño de una cuenta personal, pide la verificación con una nota opcional. Se avisa por correo a los administradores de la plataforma; ellos aprueban, rechazan, suspenden o restablecen, y la decisión llega por correo a los dueños.
- **Reglas:**
  - Sin verificar, el límite es de 20 mensajes por hora por organización (o por cuenta personal).
  - Una organización rechazada puede volver a pedirla; una suspendida tiene que ser restablecida primero.
  - Las cuentas de una organización se verifican a través de ella.
  - Si una organización verificada cambia de nombre, vuelve a pendiente y se abre sola una solicitud: los administradores de la plataforma reciben el nombre anterior y el nuevo. El formulario del perfil lo advierte antes de guardar.
- **Web:** `/panel/organizations/:id/verification`, `/panel/accounts/:id/verification`; para decidir, `/admin`.
- **API:** `POST /organizations/:id/verification`, `POST /accounts/:id/verification`.
- **Código:** `lib/verification.ts`, modelo `approvalAuditLog`.

### Nombres con marcas o insultos
- **Qué hace:** un nombre de organización o de cuenta, o el nombre del enlace de una cuenta (el canal, en las de una organización), que coincide con una marca conocida de Latinoamérica o del mundo o con un insulto, no se usa hasta que lo aprueba un administrador de la plataforma. Mientras tanto la organización o la cuenta sigue con el nombre y el enlace que tenía; una nueva se llama «Organización nueva» o «Cuenta nueva».
- **Reglas:**
  - Para pedir uno de esos nombres hace falta un correo verificado en el usuario (`403 email_not_verified`); una clave de API no puede pedirlo (`403 name_needs_review`).
  - La comparación ignora tildes, mayúsculas, separadores, letras repetidas y números en lugar de letras (`B4nc0l0mb1a`). Los insultos y las marcas cortas cuentan solo como palabra completa.
  - Se avisa por correo a los administradores de la plataforma, y la decisión llega por correo a los dueños, con su nota. Un nombre rechazado se ve en el perfil hasta que se pide otro.
  - Una marca aprobada queda aprobada para esa organización y sus cuentas; al aprobar el nombre de una organización también se aplica el de las cuentas que esperaban la misma marca.
  - La lista está en `config/restrictedNames.ts` (unas 400 marcas y 150 insultos en español, portugués e inglés).
- **Web:** el aviso sale en el perfil de la organización, en el de la cuenta y en su enlace; se decide en `/admin/names`.
- **API:** `GET /admin/name-reviews?status=pending|rejected`, `POST /admin/name-reviews/{organizations,accounts}/:id/{approve,reject}`. `nameReview` en `Organization` y `Account`.
- **Código:** `lib/nameReview.ts`, `lib/restrictedNames.ts`, `config/restrictedNames.ts`.

### Planes
- **Qué hace:** cada organización, o cada cuenta personal, tiene un plan que limita lo que envía el equipo.

  | Plan | Contactos por mes | Mensajes por día | Cuentas | Miembros por lista de difusión |
  |---|---|---|---|---|
  | Free | 500 | 100 | 1 | 50 |
  | Premium | 5.000 | 1.000 | 5 | 500 |
  | Enterprise | Lo acordado | Lo acordado | Sin límite | Lo acordado, hasta 1.000 |

- **Reglas:**
  - Cuentan los mensajes del equipo, también los de tokens y MCP. Lo que escriben los clientes nunca cuenta.
  - Los mensajes automáticos de bienvenida y ausencia no cuentan.
  - Al agotar los contactos del mes, el equipo puede seguir escribiendo a quienes ya contactó ese mes.
  - Los días y meses se cuentan en hora de Colombia.
- **Web:** `/pricing` (público, con formulario de contacto), sección Plan de la organización o de la cuenta.
- **API:** `GET /organizations/:id/plan`, `GET /accounts/:id/plan`, `POST /contact/sales`; para cambiarlo, la API de administración.
- **Código:** `packages/shared-types/src/plans.ts`, `lib/plans.ts` (`reserveSend`, `release`), uso contado en Redis.

---

## 3. Clientes

### Identidad del cliente
- **Qué hace:** un cliente se identifica por teléfono, correo o número de documento, y todos llevan al mismo perfil.
- **Reglas:**
  - Un teléfono o correo se liga a la persona solo cuando lo verifica.
  - El documento no se puede verificar todavía: un mensaje enviado solo por documento no lo ve nadie, y el formulario, la API y la herramienta MCP lo advierten.
- **Código:** modelos `customer` y `customerIdentifier`.

### Entrar (personas y organizaciones)
- **Qué hace:** una sola puerta, `/login`, igual para personas y para quienes trabajan en una organización, con varias formas de entrar:
  - Clerk (Google o código por correo) más un teléfono confirmado la primera vez.
  - Código por SMS (Onurix) o por WhatsApp (Atria), donde estén configurados.
  - Escribir al WhatsApp de Mensaju el código `MJ-…` que muestra la página.
  - En la app Android, escanear el código QR que muestra la web (ver "Entrar en el celular con QR").
- **Reglas:**
  - Quien entra con un código a su teléfono también queda con sesión de Clerk (`signInTicket` en `POST /auth/otp/verify`): se busca el usuario de Clerk que tiene ese teléfono verificado o se crea uno, así que después puede crear una organización sin otra cuenta. Si Clerk no lo permite, o ese usuario ya es otro cliente, sigue solo con la sesión de cliente, como antes.
  - Un teléfono que otro usuario de Clerk todavía tiene no se le quita a quien entra con él.
  - En la web, al pegar un número con su indicativo (`+1 212 555 0147`) en el campo de teléfono, se elige ese país y el indicativo se quita del número. Igual al cambiar de teléfono. Si el país no está en la lista, el número queda completo.
  - Antes de enviar un código por SMS o WhatsApp se pide Cloudflare Turnstile, si está configurado y solo en producción (`NODE_ENV=production`); en desarrollo no se pide.
  - Los códigos por WhatsApp duran 10 minutos.
  - La sesión del cliente es un JWT firmado por nosotros.
- **API:** `GET /auth/methods`, `POST /auth/clerk`, `POST /auth/otp/request`, `POST /auth/otp/verify`, `POST /auth/whatsapp/start`, `POST /auth/whatsapp/status`, y el webhook de entrada `POST /webhooks/atria`.
- **Android:** una sola pantalla, sin pestañas: teléfono primero, luego QR, correo o Google. Al entrar con Clerk, la app abre la bandeja del equipo, con sus propios mensajes en ella, tenga cuentas o no.
- **Código:** `lib/customerSession.ts`, `lib/customerClerk.ts`, `lib/clerkUsers.ts`, `lib/otp/*`, `lib/onurix.ts`, `lib/whatsappLogin.ts`, `lib/captcha.ts`, `components/CustomerLogin.tsx`, `lib/clerkTicket.ts` (web), `auth/LoginViewModel.kt` y `AppContainer.enterWithClerk` (Android).

### Acceso para los revisores de las tiendas
- **Qué hace:** quien revisa las apps en Google Play y la App Store, que no puede recibir nuestros códigos, entra con un número ficticio y un código fijo de 6 dígitos.
- **Reglas:** apagado mientras falte `REVIEW_PHONE` o `REVIEW_CODE` (en Doppler, nunca en el repositorio). Solo admite números reservados para ficción (`+1 xxx 555 01xx`), así que no puede abrir la cuenta de una persona real. No se envía ningún mensaje a ese número. Entra como cliente, sin usuario de Clerk, y por eso no puede crear organizaciones ni entrar a un equipo. El código no sirve para cambiar de teléfono ni para vincularlo a un usuario, y tiene el mismo límite de intentos que los demás. Si el revisor borra sus datos, hay que volver a escribirle desde la cuenta de demostración.
- **API:** las mismas `POST /auth/otp/request` y `POST /auth/otp/verify`, sin cambios para las apps instaladas.
- **Código:** `services/api/src/lib/reviewAccess.ts`.

### Cambiar de teléfono
- **Qué hace:** cada persona tiene un teléfono con el que entra y la encuentran las cuentas; lo puede cambiar por otro desde `/account` (web) o Ajustes (Android). Se envía un código al número nuevo y, al confirmarlo, reemplaza al anterior.
- **Reglas:** el número viejo deja de llevar a la persona (quien lo tenga después no ve sus conversaciones, que se quedan con ella) y se quita también de Clerk. Lo que las cuentas le escribieron al número nuevo antes de que alguien entrara con él pasa a la persona. Un número con el que otra persona ya entra se rechaza (`409 phone_in_use`).
- **API:** `GET /customers/me/phone`, `POST /customers/me/phone` (con `phone` + `code` o `whatsappLoginId`).
- **Código:** `changeCustomerPhone` en `lib/customerClerk.ts`, `replaceClerkPhone` en `lib/clerkUsers.ts`, `components/ChangePhone.tsx`, `settings/ChangePhoneDialog.kt`.

### Entrar en el celular con QR
- **Qué hace:** en `/account`, quien tiene sesión en la web toca "Mostrar código QR"; en la app Android, "Entrar con código QR" abre la cámara (de Google Play services, sin pedir permiso). Cuando la app lo escanea, la web pregunta "¿Dejar entrar a <celular> como tú?" y solo con el sí la app recibe la sesión.
- **Reglas:** el código vence a los 3 minutos, se escanea una sola vez (`409 login_taken`) y la sesión se entrega una sola vez. Una foto del código no basta: hace falta aprobarlo en la web. El QR es un enlace a `/qr#<secreto>`; abierto con otra cámara, la página explica que se escanea desde la app, y el secreto nunca llega al servidor por esa vía.
- **API:** `POST /auth/qr` y `GET /auth/qr/:id`, `POST /auth/qr/:id/approve|reject` (sesión de Clerk); `POST /auth/qr/scan` y `POST /auth/qr/status` (la app, con el secreto).
- **Código:** `lib/qrLogin.ts`, `components/PhoneQr.tsx`, `app/qr/page.tsx`, `LoginViewModel.scanQr` (Android).

### Aviso a clientes nuevos
- **Qué hace:** cuando un equipo escribe a alguien que nunca ha entrado, le llega un correo o SMS en el idioma de la cuenta.
- **Código:** `lib/customerNotify.ts`, enviado por la cola de trabajos.

### Directorio de cuentas
- **Qué hace:** página pública con las cuentas verificadas que eligieron aparecer, que se busca por nombre o descripción (sin importar tildes ni mayúsculas). Cada una abre su enlace público, donde se le escribe. La bandeja, la del cliente y la del equipo, termina en un enlace al directorio; ya no sugiere organizaciones.
- **Quién aparece:** cada organización decide en su perfil, para todas sus cuentas, si sale en el directorio; una cuenta personal, en el suyo. Nadie sale hasta que lo activa. Quien no sale conserva el sello y su enlace.
- **Reglas:** la visita que llega desde el directorio queda en las visitas del enlace con `utm_source=mensaju` y `utm_medium=directory`.
- **Web:** `/directory` (`?q=` lleva la búsqueda); `/panel/organizations/[id]/profile`, `/panel/accounts/[id]`.
- **API:** `GET /accounts/directory`, pública, por páginas (`q`, `cursor`, `limit` hasta 500); `inDirectory` en `PATCH /organizations/:id` y `PATCH /accounts/:id` (en una cuenta de organización responde `400 directory_of_the_organization`). Cada conversación dice si la cuenta está verificada (`accountVerified`).
- **Apps:** Android y iOS usan la misma lista, así que quien no lo activa tampoco sale ahí.
- **Código:** `components/Directory.tsx`, `components/DirectoryLink.tsx`, `routes/accounts.ts`; `src/scripts/hideFromDirectory.ts` quita cuentas por su id.

### El equipo como cliente
- **Qué hace:** quien trabaja en una organización también ve en su bandeja las conversaciones donde es cliente de otras cuentas, una vez verificado su teléfono.
- **Web:** `/conversations` (`StaffInbox` + `lib/ownCustomer.ts`); para confirmar el teléfono, `/conversations/phone`.
- **Android:** la misma bandeja mezcla las dos listas por fecha (con "Te escribe a ti" si también tiene cuentas); sus conversaciones se abren, se leen y se escriben con su sesión de cliente (`POST /auth/clerk`), y las solicitudes de mensaje son solo las suyas. Sin teléfono, la bandeja invita a confirmarlo (`POST /auth/clerk` con el código). Quien no puede escribir desde una cuenta le escribe a una del directorio como cliente.
- **Push:** lo que se le escribe como cliente también le llega a los dispositivos registrados con su usuario de Clerk (su celular con la app, el navegador), con el enlace `/conversations/received/<id>`.
- **Código:** `lib/push.ts` (`pushToCustomer`); Android `AppContainer.loadOwnCustomer`, `inbox/InboxViewModel.kt`, `inbox/InboxRows.kt`.

### Solicitudes de mensaje
- **Qué hace:** una conversación que empieza una cuenta llega aparte, en la pestaña *Solicitudes*. La persona la acepta respondiendo o con *Aceptar*.
- **Reglas:** la cuenta puede enviar 3 mensajes hasta que se acepte (`MAX_REQUEST_MESSAGES`, contando los borrados), y mientras tanto no ve si se leyeron. Cada persona (teléfono o correo) recibe solicitudes nuevas de hasta 2 cuentas distintas al día, hora de Colombia (`MAX_DAILY_REQUESTS_PER_CUSTOMER`, contado en Redis); la tercera responde `429 customer_requests_exceeded`. Los mensajes en conversaciones que ya existen no cuentan.
- **API:** `POST /conversations/:id/accept`; `GET /conversations?requests=true`.
- **Webhook:** `conversation.accepted`.
- **Código:** `lib/messageRequests.ts`, `InboxTabs`, `RequestBanner`.

### Bloquear una cuenta
- **Qué hace:** el cliente bloquea una cuenta y deja de recibir sus mensajes; los envíos de esa cuenta responden `403 blocked_by_customer`, y también sus ediciones, reacciones, votos y reenvíos; borrar sus propios mensajes sí puede. Se desbloquea desde `/account`.
- **API:** `POST|DELETE /conversations/:id/block`; `GET /conversations?blocked=true`.
- **Webhook:** `conversation.blocked`, `conversation.unblocked`.

### Reportar una cuenta
- **Qué hace:** el cliente reporta una cuenta con un motivo y una nota, y puede bloquearla a la vez. Se guardan los últimos 10 mensajes tal como estaban y se avisa por correo a los administradores de la plataforma, una vez por reporte abierto.
- **Web:** se revisan en `/admin/reports`.
- **API:** `POST /conversations/:id/report`.
- **Código:** `lib/reports.ts`, modelo `accountReport`.

### Privacidad: última vez y confirmaciones de lectura
- **Qué hace:** el cliente puede ocultar su última vez y sus confirmaciones de lectura. Con las confirmaciones ocultas, el equipo ve sus mensajes como entregados.
- **Web:** `/account`.
- **API:** `GET|PUT /customers/me/privacy`.
- **Código:** `toMessageDto(doc, { revealReceipt })`, `Customer.hideReadReceipts`.

### Datos del cliente: descargar y borrar
- **Qué hace:** desde `/account` (y, para borrar, también desde los Ajustes de la app Android), el cliente descarga en JSON todo lo que guardamos de él, o lo borra: teléfonos, correos, dispositivos, preferencias y sus conversaciones con todas las cuentas, archivos incluidos.
- **Reglas:**
  - Sus sesiones terminan en el acto.
  - Las conversaciones se borran por la cola de trabajos; si la cola no responde, el borrado falla sin haber borrado nada, y se puede reintentar.
  - Los reportes que hizo quedan, sin sus datos.
  - El usuario de Clerk, si tiene uno, no se borra: se elimina aparte en la ventana de su cuenta. Los pasos públicos están en `/delete-account`.
  - Las notas internas del equipo no se exportan, pero se borran con la conversación.
- **API:** `GET /customers/me/export`, `DELETE /customers/me`.
- **Código:** `lib/customerData.ts`. Toda colección nueva con datos de un cliente debe entrar en la exportación y en el borrado.

---

## 4. Conversaciones y mensajes

### Conversaciones
- **Qué hace:** hay una conversación por cada par cuenta–cliente, y cualquiera de los dos puede empezarla. El equipo escribe a un teléfono, correo o documento; el cliente, desde el directorio o el enlace de la cuenta.
- **Web:** `/conversations` (bandeja y conversación abierta), `/conversations/received/:id` (conversaciones donde se es cliente).
- **API:** `GET /conversations`, `GET|PATCH /conversations/:id`, `POST /conversations`, `POST /messages` (empieza la conversación si hace falta).
- **MCP:** `list_conversations`, `start_conversation`.
- **Código:** `lib/conversations.ts`, `routes/conversations.ts`, modelo `conversation`.

### Nombre del cliente para el equipo
- **Qué hace:** el equipo le pone al cliente un nombre propio, que el cliente nunca ve, y lo puede buscar por él. Si no le ha puesto uno, la bandeja (web y Android) muestra el nombre que el cliente tiene en su perfil de Clerk; si tampoco hay, el teléfono al que el equipo le escribió en esa conversación, y si no, "Cliente" y 4 caracteres de su id. El equipo también busca por el nombre del perfil.
- **Reglas:** el nombre del perfil es solo nombre y apellido de Clerk, nunca el usuario ni el correo; se toma cada vez que el cliente entra con Clerk y con el webhook `user.updated`. Quien entra solo con código por teléfono no tiene nombre de perfil. El teléfono solo se muestra si el equipo escribió a ese número (`POST /messages` con `customer.type: "phone"`, guardado desde el 17 de diciembre de 2026); el de un cliente que escribió primero nunca se le muestra, y se borra en cuanto el cliente borra sus datos.
- **API:** `PATCH /conversations/:id` (`customerName`), o `customer.name` en `POST /messages`. `customerProfileName` y `customerPhone` vienen en las conversaciones del equipo (REST y la herramienta MCP de conversaciones), nunca en las del cliente.

### Identificador del contacto
- **Qué hace:** la organización le guarda a cada contacto de una cuenta (canal) su propio identificador: código de cliente, número de afiliado… (no es la cédula). Se pone al escribirle por primera vez, desde "Editar contacto" en la conversación o desde una columna «Identificador» / «Código de cliente» del Excel o CSV de envío a varios, y luego se busca con él: en la bandeja (completo, sin distinguir mayúsculas), en "Escribir" eligiendo "Identificador del contacto" y por la API. El cliente nunca lo ve.
- **Reglas:** único dentro de la cuenta (otra cuenta puede usar el mismo); hasta 64 caracteres, guardado tal como se escribe. Darle a un contacto uno que ya tiene otro responde `409 external_id_taken` y no envía nada.
- **API:** `externalId` en `PATCH /conversations/:id`, en `customer.externalId` de `POST /messages` y en las conversaciones del equipo; `GET /conversations?externalId=` trae el contacto que lo tiene, y `q` también lo encuentra.
- **MCP:** `list_conversations` (`externalId`) y `start_conversation` (`externalId`).
- **Código:** modelo `conversation` (índice único `accountId` + `externalId`), `assertExternalIdFree` en `lib/conversations.ts`.

### Escribir a uno o a varios contactos
- **Qué hace:** en la bandeja, "Escribir" envía un mensaje desde la cuenta elegida en el menú (solo pregunta la cuenta si ese filtro deja varias), a un contacto por teléfono, correo, documento o su identificador, o a varios a la vez desde un Excel (.xlsx) o CSV, o filas pegadas de Excel, como en las listas de difusión: columnas en cualquier orden, con o sin títulos, país para los celulares sin indicativo. Si el archivo trae nombre o identificador, se guardan en cada contacto; una fila con solo el identificador le escribe al contacto que ya lo tiene. Se envían uno por uno (hasta 500 de una vez), se muestra el avance, a quiénes no les llegó y por qué, y se detiene si se acaba el cupo del plan.
- **Reglas:** a quien se le escribe por primera vez le llega como solicitud, con los mismos límites que un mensaje suelto.
- **Web:** `components/NewMessage.tsx`, `components/BulkMessage.tsx`, `lib/peopleImport.ts`.
- **API:** no hay ruta de envío masivo: el servidor de la cuenta llama `POST /messages` por cada persona, o usa las listas de difusión.

### Mensajes en tiempo real
- **Qué hace:** los mensajes aparecen al instante en los dos lados.
- **Reglas:**
  - Cada lado se suscribe al canal `conversation:<id>` y a su canal de notificaciones. Solo la API publica.
  - Los eventos de la bandeja traen lo que muestra la fila, así que la lista nunca se recarga por cada mensaje.
- **API:** `POST /ably/token`; los tokens de API reciben 404 aquí.
- **Código:** `lib/ably.ts`, `lib/messageDelivery.ts` (`storeMessage`), `apps/web/lib/messageList.ts`, `lib/conversationList.ts`, `lib/inboxEvents.ts`.

### Envío inmediato y sin duplicados
- **Qué hace:** el mensaje se muestra apenas se envía. Sale uno por conversación a la vez, y el que falla espera un reintento.
- **Reglas:** cada envío lleva un `clientId` único por remitente; un reintento devuelve el mensaje ya guardado.
- **API:** `GET /conversations/:id/messages`, `POST /messages`.
- **MCP:** `get_messages`, `reply`.
- **Código:** `apps/web/lib/outbox.ts`, `lib/messages.ts` (`sendMessage`).

### Adjuntos
- **Qué hace:** fotos, videos, audios y documentos, varios en un mismo mensaje.
- **Límites:** imágenes 15 MB, video 100 MB, audio 25 MB, documentos 100 MB.
- **Reglas:**
  - Las fotos se achican y pierden su ubicación antes de enviarse.
  - Los documentos se aceptan por extensión (nunca programas ni páginas web) y siempre se descargan.
  - Los adjuntos solo se envían a una conversación que ya existe. Se valida la carpeta en S3, el tipo y el tamaño guardado.
- **API:**
  - Personal y clientes: `POST /attachments/presign`, `GET /attachments/url`.
  - Tokens: `POST /conversations/:id/files`, `GET /conversations/:id/files/:fileId`, y `attachments: [{ fileId }]` al enviar.
- **Código:** `lib/s3.ts`, `lib/files.ts`, `apps/web/lib/upload.ts`, `AttachmentView`.

### Notas de voz
- **Qué hace:** se graban en el chat y se envían como audio con su forma de onda. Mientras se graba, el otro lado ve "grabando".
- **Transcripción:** unos segundos después del envío aparece debajo lo que se dice, en el idioma en que se habla, para los dos lados (en la web; la app Android aún no la muestra). La hace Whisper en Cloudflare Workers AI: unos 214 minutos gratis al día y después US$0,03 por hora (con el plan pago de Workers; sin él, el resto del día quedan solo en audio). Solo notas de voz de hasta 10 MB (cerca de media hora), no otros audios. Un reenvío o una difusión no se vuelve a pagar. Se activa con `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_AI_TOKEN`.
- **API:** `transcript` en el adjunto, con un webhook `message.updated`; también en `get_messages` del MCP y en los datos que descarga el cliente.

### Stickers
- **Qué hace:** se pueden enviar el pack de Mensaju, los packs de la organización de la cuenta y los favoritos de cada persona. Un sticker va siempre solo, sin texto ni adjuntos.
- **API:** `GET /stickers`, `PUT|DELETE /stickers/favorites/:stickerId`.
- **Código:** `lib/stickers.ts` (pack propio, ids `mensaju:<slug>`), `apps/web/public/stickers/mensaju`.

### GIFs y stickers de KLIPY
- **Qué hace:** en la pestaña GIFs del panel de emojis se buscan GIFs y stickers de KLIPY (o se ven los más usados) y se envían con un toque, solos como un sticker. El navegador busca y carga los archivos directo en KLIPY, sin pasar por el servidor y sin guardar copia, como piden sus condiciones; el buscador dice "Search KLIPY". Filtro de contenido medio (G y PG). Se pueden enviar también a listas de difusión. No se pueden marcar como favoritos. Sin la llave (`KLIP_API_KEY`) la pestaña avisa que no están disponibles.
- **API:** `GET /stickers/klipy` (la llave y un `customer_id` estable por persona, sin su id real; solo personas, no tokens) y el campo `klipy` de `POST /messages` y `POST /broadcast-lists/:id/messages`. El mensaje lo guarda en `sticker` con `provider: "klipy"` y `gif`, así las apps Android ya instaladas lo muestran como sticker.
- **Android:** la hoja de stickers tiene la pestaña GIFs, con GIFs | Stickers, el buscador "Search KLIPY" y más resultados al bajar; la app busca y carga en KLIPY ella misma, igual que la web, y los GIFs y stickers animados se mueven (Android 9+; en versiones anteriores solo los GIF).
- **Código:** `lib/klipy.ts` (servidor y web), `components/KlipyPicker.tsx`; Android `thread/Klipy.kt`.

### Responder, emojis y reacciones
- **Qué hace:** se puede citar un mensaje de la misma conversación, elegir emojis por nombre y reaccionar con un emoji por lado.
- **API:** `replyTo` al enviar; `PUT /messages/:id/reaction`.

### Editar, borrar y reenviar
- **Qué hace:** el lado que escribió un mensaje puede editar su texto durante 15 minutos y borrarlo para todos durante 48 horas. Se puede reenviar a hasta 5 conversaciones, con copia propia de los archivos.
- **Reglas:**
  - Un mensaje borrado conserva su lugar con `deletedAt` y nada más.
  - No se reenvían mensajes de ver una vez.
  - Reenviar responde lo mismo que enviar a cada conversación (bloqueo, solicitud pendiente, plan) y llega a todas o a ninguna. Con un `clientId` opcional, un reintento devuelve las copias ya hechas.
  - No se puede responder citando un mensaje borrado.
- **API:** `PATCH /messages/:id`, `DELETE /messages/:id`, `POST /messages/:id/forward`.
- **MCP:** `edit_message`.
- **Webhook:** `message.updated`.

### Estados de entrega
- **Qué hace:** cada mensaje se marca enviado, entregado o leído, siempre hacia adelante y solo por quien lo recibe.
- **Reglas:**
  - La web marca leído solo con la pestaña visible.
  - Las bandejas reportan como entregadas las conversaciones no leídas cada vez que cargan.
- **API:** `POST /messages/:id/status`, `POST /conversations/:id/read`, `POST /conversations/delivered`.
- **MCP:** `mark_as_read`.
- **Webhook:** `conversation.read`.
- **Código:** `apps/web/lib/delivered.ts`.

### Presencia, escribiendo y última vez
- **Qué hace:** cada lado ve si el otro está en línea, escribiendo o grabando, y cuándo se conectó por última vez (salvo que el cliente lo oculte).
- **API:** `POST /conversations/:id/typing`; "en línea" es la presencia de Ably en la conversación abierta.

### Vista previa de enlaces
- **Qué hace:** los enlaces de un mensaje muestran una tarjeta con título, descripción e imagen.
- **Reglas:** la página se lee desde el servidor, solo de direcciones públicas, y en un trabajo de la cola.

### Ubicación y contactos
- **Qué hace:** cualquiera de los dos lados comparte un lugar en el mapa o una tarjeta de contacto (vCard).

### Encuestas
- **Qué hace:** cualquiera de los dos lados envía una encuesta de 2 a 12 opciones, de una o varias respuestas.
- **Reglas:** las opciones repetidas en un voto cuentan una vez.
- **API:** `PUT /messages/:id/vote`.
- **MCP:** `send_poll`.
- **Webhook:** `poll.voted`.

### Botones y listas
- **Qué hace:** el equipo envía hasta 3 botones o una lista de hasta 10 opciones (títulos de hasta 24 caracteres), y el cliente responde con un toque.
- **API:** campo `interactive` (`type: buttons | list`) en `POST /messages`.

### Mensajes temporales
- **Qué hace:** cualquiera de los dos lados hace que los mensajes nuevos de la conversación desaparezcan después de 24 horas, 7 días o 90 días.
- **Reglas:** el trabajo `expireMessage` borra el mensaje y sus archivos; un índice TTL en Mongo, una hora después, sirve de respaldo.
- **Web:** menú de la conversación y barra sobre el campo de texto.
- **API:** `PUT /conversations/:id/disappearing`.
- **Webhook:** `conversation.disappearing`.
- **Código:** `lib/ephemeral.ts`, `components/Ephemeral.tsx`.

### Ver una vez
- **Qué hace:** se envía una sola foto o un solo video para abrir una vez. Solo el destinatario lo abre, por 5 minutos, y después el archivo se borra.
- **Reglas:**
  - El archivo nunca va en `attachments` de un mensaje.
  - Ninguna ruta que entrega archivos lo incluye: galería, `/attachments/url`, archivos de la API ni exportación.
  - Los tokens no lo pueden abrir (`open_in_app`).
- **API:** `POST /messages/:id/open`.
- **Código:** `lib/ephemeral.ts` (`openViewOnce`, `purgeViewOnce`).

### Mensajes destacados
- **Qué hace:** cada persona destaca mensajes y los vuelve a encontrar en una lista.
- **API:** `PUT|DELETE /messages/:id/star`, `GET /conversations/:id/starred`.
- **Código:** modelo `starredMessage`.

### Galería de la conversación
- **Qué hace:** junta en un solo lugar las fotos, videos, documentos y enlaces de una conversación.
- **API:** `GET /conversations/:id/media`.

### Organizar la bandeja
- **Qué hace:** cada persona fija (hasta 5), silencia, archiva y marca como no leídas sus conversaciones, enteras o desde un mensaje de la otra parte (en el menú del mensaje: sale de la conversación, la lista cuenta como no leído lo que llegó desde ese mensaje y, al volver a abrirla, el aviso de mensajes sin leer aparece allí). Es de cada persona, no de la cuenta.
- **API:** `PUT /conversations/:id/preferences` (`unread`, `unreadFromMessageId`); la conversación devuelve `markedUnread` y `unreadFromMessageId`.
- **Código:** modelo `conversationPreference`.

### Buscar
- **Qué hace:** en la bandeja, el equipo busca por nombre del cliente, identificador del contacto (completo), texto de los mensajes o teléfono (7 dígitos o más). Dentro de una conversación, por texto.
- **Reglas:** hasta 30 búsquedas de toda la bandeja por minuto por persona o token (`429 too_many_searches`); el teléfono solo se busca entre los clientes de las conversaciones de sus cuentas.
- **API:** `GET /conversations?q=`, `GET /conversations/:id/messages/search`.
- **MCP:** `search_messages`.
- **Código:** `lib/conversationSearch.ts`.

### Notificaciones
- **Qué hace:** push web, sonido y contador de no leídos en el título de la pestaña y en el ícono de la app instalada. Para las apps nativas hay transporte FCM y APNs.
- **Reglas:**
  - No se avisa a quien silenció o archivó la conversación, salvo una mención en una nota.
  - Los tokens que el proveedor rechaza se borran.
- **API:** `GET /devices/web-push-key`, `POST /devices/register`, `POST /devices/unregister`.
- **Código:** `lib/push.ts`, `lib/pushTransports.ts`, `lib/webPush.ts`, `apps/web/public/sw.js`.

---

## 5. Herramientas del equipo

### Respuestas rápidas
- **Qué hace:** al escribir `/` en el campo de texto aparecen las respuestas guardadas de la cuenta. `{nombre}` se reemplaza por el nombre del cliente.
- **Límites:** 100 por cuenta; atajo de 1 a 30 caracteres `a-z 0-9 _ -`.
- **Web:** `/panel/accounts/:id/quick-replies`.
- **API:** `GET|POST /quick-replies`, `PATCH|DELETE /quick-replies/:id`. Las lee quien puede leer la cuenta y las cambia quien la administra; un token necesita `profile:write`.
- **MCP:** `list_quick_replies`.

### Etiquetas
- **Qué hace:** etiquetas de colores en las conversaciones, para filtrar la bandeja.
- **Límites:** 20 por cuenta, en 8 colores.
- **Web:** `/panel/accounts/:id/labels`; botón Etiquetar en la conversación.
- **API:** `GET|POST /labels`, `PATCH|DELETE /labels/:id`, `PUT /conversations/:id/labels`.
- **MCP:** `list_labels`, `set_conversation_labels`.
- **Webhook:** `conversation.labeled`.
- **Código:** `lib/teamTools.ts`, modelo `label`.

### Mensajes de bienvenida y de ausencia
- **Qué hace:** se envían solos. La bienvenida va a un cliente nuevo, o a uno que vuelve después de 14 días sin hablar. La ausencia va fuera del horario de atención, como máximo cada 12 horas por conversación.
- **Reglas:**
  - El horario se define por día (hasta 21 tramos), en la zona horaria de la cuenta.
  - Se envían como mensajes automáticos y no cuentan para el plan.
  - Un envío que falla se reintenta sin duplicarse.
- **Web:** `/panel/accounts/:id/auto-replies`.
- **API:** `GET|PUT /accounts/:id/auto-replies`; con token, `GET|PUT /account/auto-replies`.
- **Código:** `lib/autoReplies.ts`.

### Mensajes programados
- **Qué hace:** un texto que sale más tarde, desde 1 minuto hasta 90 días después.
- **Reglas:**
  - Hasta 20 pendientes por conversación.
  - Sale como quien lo escribió, y en ese momento se vuelven a revisar su acceso y el plan.
  - Los que no salieron quedan marcados.
- **Web:** "Programar mensaje" en el menú de adjuntar y una barra sobre el campo de texto.
- **API:** `POST|GET /conversations/:id/scheduled`, `DELETE /scheduled/:id`.
- **MCP:** `schedule_message`, `list_scheduled_messages`, `cancel_scheduled_message`.
- **Código:** `lib/scheduled.ts`, `components/ScheduledMessages.tsx`, modelo `scheduledMessage`.

### Notas internas con menciones
- **Qué hace:** notas entre los mensajes que solo ve el equipo. Se puede mencionar a miembros, que reciben una notificación aunque tengan la conversación silenciada.
- **Reglas:**
  - Viajan por `conversation:<id>:team`, un canal que solo recibe el equipo.
  - Ninguna ruta de notas acepta clientes.
  - Solo el autor borra su nota.
- **Web:** "Nota interna" en el menú de adjuntar; se ven en amarillo.
- **API:** `GET|POST /conversations/:id/notes`, `DELETE /notes/:id`, `GET /conversations/:id/team`.
- **MCP:** `list_notes`, `add_note`.
- **Webhook:** `note.created`.
- **Código:** `lib/notes.ts`, `components/Notes.tsx`, modelo `conversationNote`.

### Listas de difusión
- **Qué hace:** el mismo texto, archivos o sticker a varias conversaciones de la cuenta. Cada cliente lo recibe en su propia conversación.
- **Límites:** 50 listas por cuenta; miembros según el plan (ver Planes).
- **Reglas:**
  - Cuenta para el plan una vez por miembro y se detiene en el primer límite alcanzado (429).
  - Un reintento no le escribe dos veces a nadie.
  - Se salta a quien bloqueó la cuenta o no ha aceptado la solicitud.
- **Web:** `/conversations/broadcasts`. Las personas se eligen buscando entre las conversaciones (con "marcar a todos los que aparecen" y "quitar a todos") o se cargan de una vez desde un archivo de Excel (.xlsx) o CSV, o pegando filas copiadas de Excel: cada fila es una persona con su celular, correo o documento, las columnas en cualquier orden, con o sin títulos (si los números no tienen título se pregunta si son celulares o documentos, y a los celulares sin indicativo se les pone el del país elegido, por defecto el de la cuenta). Se muestra cuántas se encontraron, cuántas no cupieron en el plan y la lista de quienes aún no tienen conversación con la cuenta.
- **API:** `GET|POST /broadcast-lists`, `POST /broadcast-lists/match` (quiénes de unas personas por teléfono, correo o documento ya tienen conversación con la cuenta, sin cambiar listas), `GET|PATCH|DELETE /broadcast-lists/:id`, `POST /broadcast-lists/:id/members` (agregar), `POST /broadcast-lists/:id/members/remove` y `DELETE /broadcast-lists/:id/members/:conversationId` (quitar); las personas se dan por conversación (`conversationIds`) o por teléfono, correo o documento (`customers`), y quien aún no tiene conversación con la cuenta vuelve en `notFound` sin crearse, `POST /broadcast-lists/:id/messages`, `POST /broadcast-lists/:id/attachments/presign`. Personal y tokens de API con `messages:send`; un token solo ve y crea listas de su cuenta, y no envía archivos a una lista (solo texto o sticker) ni pide subidas.
- **MCP:** `list_broadcast_lists`, `get_broadcast_list`, `create_broadcast_list`, `rename_broadcast_list`, `delete_broadcast_list`, `add_to_broadcast_list`, `remove_from_broadcast_list`, `send_to_broadcast_list`; crear, agregar y quitar aceptan también teléfono, correo o documento.
- **Código:** `lib/broadcasts.ts`, modelo `broadcastList`.

---

## 6. Integraciones

### Tokens de API
- **Qué hace:** cada cuenta tiene tokens `snd_…` para uso de servidor a servidor. Cada token tiene sus permisos, puede vencer (al crearlo se elige 1 hora, 1 día, 1 mes, 6 meses, 1 año, sin vencimiento u otra fecha) y se puede revocar; el secreto se muestra una sola vez.
- **Web:** `/panel/accounts/:id/tokens`.
- **API:** `GET|POST /accounts/:id/tokens`, `PATCH|DELETE /accounts/:id/tokens/:tokenId`.
- **Reglas:** la API pública nunca muestra S3 ni Ably. Los mensajes van por `toApiMessage`, con `fileId` y enlaces de descarga propios.
- **Código:** `lib/apiTokens.ts`, `middleware/requester.ts` (`resolveRequester`).

### Documentación de la API
- **Qué hace:** documentación escrita a mano de las rutas, errores y eventos de webhook. Es pública en `/docs`, su única copia, enlazada desde el pie de página, la configuración de cada organización y las páginas de claves de API y webhooks.
- **Código:** `components/ApiDocs.tsx`.

### Servidor MCP
- **Qué hace:** en `/api/mcp`, conecta un asistente de IA a una cuenta con uno de sus tokens. Cada token ve solo las herramientas que sus permisos permiten.
- **Herramientas:**
  - Cuenta: `get_account`.
  - Conversaciones y mensajes: `list_conversations`, `get_messages`, `search_messages`, `mark_as_read`, `reply`, `start_conversation`, `edit_message`, `send_poll`.
  - Etiquetas y respuestas rápidas: `list_labels`, `set_conversation_labels`, `list_quick_replies`.
  - Programados: `schedule_message`, `list_scheduled_messages`, `cancel_scheduled_message`.
  - Notas: `list_notes`, `add_note`.
  - Enlace: `list_link_visits`.
  - Listas de difusión: `list_broadcast_lists`, `get_broadcast_list`, `create_broadcast_list`, `rename_broadcast_list`, `delete_broadcast_list`, `add_to_broadcast_list`, `remove_from_broadcast_list`, `send_to_broadcast_list`.
- **Límites:** 300 llamadas por minuto por token y 10 búsquedas en toda la bandeja por minuto.
- **Reglas:** lo que escriben los clientes se devuelve marcado como dato (`fromCustomers()`).
- **Web:** guía en `/panel/accounts/:id/mcp` (`components/settings/McpGuide.tsx`).
- **Código:** `routes/mcp.ts`, `lib/mcp.ts`.

### Webhooks
- **Qué hace:** Mensaju hace un POST a una dirección https de la cuenta cuando pasa algo en una conversación. Va firmado con HMAC-SHA256 en `Mensaju-Signature`.
- **Eventos:**
  - Mensajes: `message.created`, `message.updated`.
  - Conversación: `conversation.read`, `conversation.accepted`, `conversation.blocked`, `conversation.unblocked`, `conversation.labeled`, `conversation.disappearing`.
  - Otros: `poll.voted`, `note.created`, `link.visited`.
- **Límites:** 5 por cuenta.
- **Reglas:**
  - Los envíos fallidos se reintentan.
  - Cada intento queda registrado una semana.
  - Tras 50 fallos seguidos, el webhook se apaga.
  - Solo se alcanzan direcciones públicas (revisadas después del DNS) y nunca se siguen redirecciones.
- **Web:** `/panel/accounts/:id/webhooks`, con un botón de prueba y el historial de entregas.
- **API:** `GET|POST /accounts/:id/webhooks`, `PATCH|DELETE /accounts/:id/webhooks/:webhookId`, `POST …/test`, `GET …/deliveries`.
- **Código:** `lib/webhooks.ts`, `lib/webhookTransport.ts`, modelos en `webhook.ts`.

### Webhooks de entrada
- **Clerk:** `POST /webhooks/clerk` aplica la creación, el cambio y el borrado de usuarios (`lib/clerkEvents.ts`).
- **Atria:** `POST /webhooks/atria` recibe los mensajes al WhatsApp de Mensaju, para entrar con código.

---

## 7. Panel de administración (`/admin`)

- **Quién entra:** los usuarios de Clerk listados en `config/admins.ts` (más `ADMIN_CLERK_USER_IDS`).
- **Qué hace:**
  - Revisa organizaciones y cuentas personales que pidieron verificación, primero las solicitudes más antiguas, por páginas de 100 ("Cargar más").
  - Aprueba, rechaza (con una nota que llega por correo), suspende y restablece.
  - Asigna planes, con límites propios para Enterprise.
  - Retira stickers que incumplen las reglas.
  - Revisa las cuentas reportadas, y descarta el reporte o actúa.
  - Aprueba o rechaza los nombres y enlaces que coinciden con una marca o un insulto (`/admin/names`).
  - Muestra el registro de auditoría de solicitudes, decisiones y cambios de plan.
  - Busca en un solo cuadro (`/admin/search`) organizaciones, cuentas personales y de organizaciones, y reportes: por nombre, enlace, sitio web, nombre del dueño, nota del reporte o id.
- **API:** `GET /admin/organizations`, `GET /admin/organizations/:id` (y sus cuentas, packs de stickers y registro), `GET /admin/accounts`, `GET /admin/accounts/:id` (y su registro), `DELETE /admin/stickers/:id`, `GET /admin/reports`, `PUT /admin/reports/:id`, `GET /admin/search?q=`, `GET /admin/name-reviews`, `POST /admin/name-reviews/{organizations,accounts}/:id/{approve,reject}`, `POST /admin/{organizations,accounts}/:id/{approve,reject,suspend,reinstate}` y `PUT /admin/{organizations,accounts}/:id/plan`.
- **Código:** `routes/admin.ts`, `lib/verification.ts`, `lib/reports.ts`.

---

## 8. Sitio público

- `/`: inicio, con una lista de industrias y sus casos de uso (`#industries`; `INDUSTRIES` en `apps/web/app/page.tsx`).
- `/compare/<app>`: Mensaju frente a WhatsApp, Telegram, Slack, Microsoft Teams, Signal, Messenger y SMS, enlazadas desde el pie de página: una tabla por aspecto (para qué está hecho, cómo entra el cliente, quién atiende, verificación, escribir primero, integraciones, precio), cuándo conviene cada una y una nota de que lo dicho de las otras sale de su información pública (`apps/web/lib/comparisons.ts`, `apps/web/app/compare/[app]/page.tsx`). Una dirección que no está en la lista da 404.
- `/pricing`: planes, con un formulario de contacto que avisa por correo a los administradores (también para ONG y organizaciones de impacto social).
- `/terms` y `/privacy`: términos y política de datos. La política dice lo mismo que la ficha de seguridad de los datos de Google Play (ubicación, contactos, identificadores, búsquedas…).
- `/delete-account`: cómo eliminar la cuenta, qué se borra y qué se conserva, sin iniciar sesión; es la dirección que pide Google Play. Enlazada desde `/privacy` y el pie de página. Describe lo que hacen `deleteCustomer` y `removeUser`: si cambian, cambia también (`DELETE_ACCOUNT` en `apps/web/lib/legal.ts`).
- `/docs`: documentación de la API.
- `/robots.txt` deja fuera de los buscadores lo que pide sesión y `/api`; `/sitemap.xml` lista las páginas públicas, comparaciones incluidas (`app/robots.ts`, `app/sitemap.ts`). Las páginas con sesión dicen `noindex`.
- **Cabeceras de seguridad** en todas las páginas: no se pueden incrustar en otro sitio (`frame-ancestors 'none'`), HSTS, `nosniff`, `Referrer-Policy` y `Permissions-Policy` (solo cámara, micrófono y ubicación para el propio sitio). La CSP completa va por ahora como `Report-Only` (`apps/web/middleware.ts`, `lib/contentSecurityPolicy.ts`). El SDK de Ably se carga en una versión fija con su hash (SRI).
- `/m/<nombre>`: enlace público de cada cuenta.

---

## 9. Operación

- **Servidor sin estado:** varias copias pueden correr a la vez; el estado está en MongoDB y Redis.
- **Cola de trabajos (BullMQ en Redis):**
  - Mueve notificaciones, correos, webhooks, avisos a clientes, mensajes programados, respuestas automáticas, expiración de mensajes y borrado de datos.
  - Cada trabajo se reintenta hasta 5 veces; las entregas de webhooks, 10 veces en unas 8 h y media.
  - Código: `lib/jobs.ts`, `lib/jobHandlers.ts`.
- **Salud y apagado:**
  - `/health` y `/api/health` hacen la misma prueba: 503 si MongoDB o Redis no responden. La imagen de Docker trae su `HEALTHCHECK`.
  - En producción el servidor no arranca si falta una variable obligatoria (`REQUIRED_IN_PRODUCTION`), y dice cuál.
  - Al recibir `SIGTERM`, el servidor termina sus peticiones y trabajos antes de salir (25 s). Código: `lib/lifecycle.ts`.
- **Límites HTTP:**
  - 600 por minuto por usuario, cliente o token; `/auth`, 20 cada 15 minutos por IP; `/contact/sales`, 5 por hora; el servidor MCP, 300 por minuto por token.
  - Las peticiones sin autenticar cuentan por IP.
  - Código: `lib/httpRateLimit.ts`.
- **Despliegue:**
  - Un servicio en Railway, con MongoDB Atlas, Redis de Railway y S3 o R2.
  - Secretos en Doppler.
  - La imagen (`services/api/Dockerfile`) lleva solo dependencias de producción y corre con el usuario `node`.
- **Errores y registros:** todo se registra con pino (`lib/logger.ts`); los errores 500, el último intento fallido de un trabajo (salvo webhooks) y los errores no atrapados van a Sentry cuando `SENTRY_DSN` está puesto (`lib/errorTracking.ts`).
- **Dependencias:** CI corre `pnpm audit --prod --audit-level=high`, y Dependabot propone actualizaciones de npm, Gradle y GitHub Actions cada semana.
