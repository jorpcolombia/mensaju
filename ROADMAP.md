# Hoja de ruta de Mensaju

Revisión del alcance a diciembre de 2026 y funcionalidades propuestas, por prioridad. Lo que ya existe está en el [README](README.md#status).

## Dónde estamos

La web está completa como mensajería: organizaciones con varias cuentas y permisos, cuentas personales, clientes que entran con Clerk, código por SMS o WhatsApp, chat con adjuntos, notas de voz, stickers, respuestas, reacciones, edición, reenvío, estados de entrega, presencia, notificaciones web, búsqueda, enlaces públicos `/m/…`, verificación, planes con límites, API con tokens, servidor MCP y tres idiomas.

Lo que falta se agrupa en tres frentes:

1. **Confianza y cumplimiento.** Cualquier organización puede escribir a cualquier teléfono o correo, y el cliente no tiene cómo bloquearla ni reportarla. Tampoco puede descargar ni borrar sus datos.
2. **Integración.** Quien usa la API tiene que consultar una y otra vez para enterarse de los mensajes nuevos: no hay webhooks salientes.
3. **Trabajo en equipo.** Varias personas leen la misma bandeja sin asignación, notas internas, etiquetas ni respuestas guardadas.

## P0: antes de crecer

| # | Funcionalidad | Por qué |
|---|---|---|
| 1 | **Bloquear y reportar una cuenta** (lado del cliente). Una cuenta bloqueada no puede escribirle más; los reportes llegan a la cola del panel de administración junto con la conversación. | Es la principal defensa contra el spam. Hoy el único freno es el límite de 20/hora de las no verificadas, y los avisos por SMS o correo a quien nunca entró cuestan dinero y reputación del remitente. |
| 2 | **Webhooks salientes por cuenta**: `message.created`, `message.status`, `conversation.created`, firmados con HMAC, con reintentos en la cola de trabajos (`enqueue`) y un registro de entregas en el panel. | Sin esto, integrar un CRM o un bot exige sondear `GET /conversations`. Es lo primero que pide un cliente empresarial y desbloquea el plan Enterprise. |
| 3 | **Derechos sobre los datos** (Ley 1581 de 2012): el cliente descarga sus conversaciones y puede borrar su cuenta; el equipo puede borrar una conversación. | La política de datos (`/privacidad`) ya los promete; hoy no hay cómo ejercerlos sin intervención manual. |
| 4 | **Conversaciones por número de identificación**: o se da una forma de verificar la cédula, o la interfaz avisa que ese mensaje no le llegará a nadie hasta que la persona dé su teléfono o correo. | Hoy se puede escribir a una cédula, pero ese cliente no recibe aviso y no hay ruta para demostrar que es suyo: el mensaje queda en el aire sin que el equipo lo sepa. |
| 5 | **Operación**: seguimiento de errores (Sentry o similar), alertas sobre `/health` y la cola, copias de seguridad de Atlas verificadas, y separar desarrollo y producción en clústeres distintos. | Desarrollo y producción comparten clúster; un error en `mensaju_dev` puede afectar el rendimiento de producción, y hoy los fallos de trabajos solo quedan en los registros. |

## P1: productividad del equipo y ventas

| # | Funcionalidad | Notas |
|---|---|---|
| 6 | **Asignar conversaciones** a un miembro y marcarlas como abiertas o resueltas, con filtros "mías", "sin asignar" y "resueltas". | Encaja con `AccountAccess`: solo se puede asignar a quien tiene `messages:send`. El estado va en `Conversation` (es del equipo), no en `ConversationPreference` (es de cada persona). |
| 7 | **Respuestas rápidas** por cuenta (atajo `/`), con variables como `{nombre}`. | Muy barato y muy usado. También como herramienta MCP. |
| 8 | **Notas internas y etiquetas** en la conversación, invisibles para el cliente. | Siguen la regla de `customerName`: nunca salen en las respuestas al cliente. |
| 9 | **Horario de atención y respuesta automática** fuera de horario o cuando nadie responde en X minutos. | La cuenta ya tiene `timeZone`. La respuesta automática no debe contar en el plan, o debe contar aparte. |
| 10 | **Pago en línea de los planes** (Wompi o Mercado Pago para Colombia), con cambio de plan automático. | Hoy `/precios` solo manda un correo y un administrador asigna el plan a mano. |
| 11 | **Métricas por cuenta**: conversaciones nuevas, mensajes, tiempo de primera respuesta, uso del plan en el tiempo. | El uso ya se cuenta en Redis; falta guardar el histórico. |
| 12 | **Registro de actividad de la organización**: quién invitó, quitó, cambió permisos o creó tokens. | Hoy solo se audita la verificación y los planes (`ApprovalAuditLog`). |

## P2: alcance mayor

| # | Funcionalidad | Notas |
|---|---|---|
| 13 | **App Android** (antes que iOS: es la mayoría en Colombia). | El esqueleto en `apps/android` no compila. La web instalable cubre mientras tanto; valorar si una app envoltorio (TWA) basta para estar en Play Store. |
| 14 | **App iOS**. | Necesita Xcode, firma y APNs reales. |
| 15 | **Asistente de IA dentro de Mensaju**: sugerir respuestas o contestar solo las preguntas frecuentes, con traspaso a una persona. | El MCP ya da las piezas; esto lo pone al alcance de quien no tiene un cliente MCP. |
| 16 | **OAuth en el servidor MCP**, para clientes que no aceptan un encabezado fijo (ChatGPT). | |
| 17 | **Mensajes a varios clientes** (difusión) con consentimiento previo y límites del plan. | Solo después del punto 1: sin bloqueo ni reportes es un canal de spam. |
| 18 | **Doble factor obligatorio para el personal** (configuración de Clerk) y para los administradores de la plataforma. | Casi todo es configuración; falta exigirlo en `requireAdminSession`. |

## Deuda técnica

- Las pruebas de extremo a extremo (`packages/e2e`) no corren en CI: correrlas contra un entorno de staging en cada fusión a `develop`.
- Clerk, Ably, S3, Onurix, Atria y Resend solo se prueban con dobles; una prueba de humo diaria contra staging detectaría cambios de los proveedores.
- Onurix exige una IP de salida fija registrada: documentar cómo se obtiene en Railway y qué pasa si cambia.
- La documentación de la API (`/panel/organizations/:id/api`) se escribe a mano: generar al menos la lista de rutas desde los esquemas de `lib/schemas.ts` para que no se desactualice.
