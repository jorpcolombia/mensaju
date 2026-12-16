import type { T, Text } from "./i18n";

/** API error codes (and the thrown messages of `lib/upload.ts`) in the reader's words. */
const MESSAGES: [code: string, text: Text][] = [
  ["rate_limit_exceeded", "Llegaste al límite de 20 mensajes por hora. Verifica la organización para quitarlo."],
  [
    "daily_messages_exceeded",
    "Se acabaron los mensajes de hoy de tu plan. Vuelves a tener cupo mañana, o puedes cambiar de plan.",
  ],
  [
    "monthly_contacts_exceeded",
    "Se acabaron los contactos nuevos de este mes de tu plan. Puedes seguir con quienes ya les escribiste, o cambiar de plan.",
  ],
  // Before account_blocked, which is inside it.
  ["account_blocked_by_you", "Bloqueaste esta cuenta. Desbloquéala para escribirle."],
  ["blocked_by_customer", "Esta persona bloqueó la cuenta. No puedes escribirle."],
  [
    "request_pending",
    "Esta persona aún no acepta tus mensajes. Podrás escribirle de nuevo cuando responda o acepte la solicitud.",
  ],
  ["https_required", "La dirección debe empezar por https://."],
  ["private_address", "Esa dirección no es pública. Usa la de un servidor accesible desde internet."],
  ["invalid_url", "Revisa la dirección: debe verse como https://miempresa.com/webhooks."],
  ["too_many_webhooks", "Esta cuenta ya tiene 5 webhooks. Elimina alguno para crear otro."],
  ["account_blocked", "Esta cuenta no puede enviar mensajes porque está suspendida o no fue aprobada."],
  ["attachment_too_large", "El archivo es demasiado grande."],
  ["attachment_type_mismatch", "Ese tipo de archivo no se puede enviar."],
  ["Unsupported file type", "Ese tipo de archivo no se puede enviar."],
  ["attachment_not_uploaded", "El archivo no terminó de subir. Adjúntalo de nuevo."],
  ["Upload failed", "El archivo no se pudo subir. Inténtalo de nuevo."],
  ["sticker_not_available", "Ese sticker ya no está disponible."],
  ["sticker_not_an_image", "Usa una imagen PNG, JPG, WebP o GIF."],
  ["sticker_too_heavy", "La imagen es demasiado pesada para un sticker. Prueba con una más corta o sencilla."],
  ["sticker_pack_full", "El paquete ya tiene 30 stickers. Crea otro para agregar más."],
  ["too_many_sticker_packs", "Ya tienes 20 paquetes. Elimina alguno para crear otro."],
  ["payload_too_large", "La imagen debe pesar 5 MB o menos."],
  ["reply_not_found", "El mensaje al que respondes ya no existe."],
  ["too_late", "Ya pasó el tiempo para cambiar este mensaje."],
  ["too_many_pinned", "Puedes fijar hasta 5 conversaciones. Quita una para fijar otra."],
  ["avatar_too_large", "La foto debe pesar 5 MB o menos."],
  ["avatar_not_uploaded", "La foto no terminó de subir. Inténtalo de nuevo."],
  ["photo must be an image", "La foto debe ser una imagen."],
  ["last_admin", "La organización necesita al menos una persona que la administre."],
  ["already_requested", "Ya hay una solicitud de verificación en revisión."],
  ["already_approved", "Ya está verificada."],
  ["individual_account_exists", "Ya tienes una cuenta personal."],
  ["too_many_tokens", "Esta cuenta tiene demasiadas claves activas. Revoca alguna primero."],
  ["expiry_in_past", "La fecha de vencimiento debe ser futura."],
  ["already_member", "Ya perteneces a esta organización."],
  ["invite_email_mismatch", "Esta invitación se envió a otro correo. Entra con ese correo para aceptarla."],
  ["invite_expired_or_invalid", "Esta invitación no es válida o ya venció. Pide que te envíen otra."],
  ["too_many_attempts", "Demasiados intentos. Espera unos minutos y pide un código nuevo."],
  ["captcha_required", "Confirma que no eres un robot antes de pedir el código."],
  ["captcha_failed", "No pudimos confirmar que no eres un robot. Inténtalo de nuevo."],
  ["captcha_unavailable", "No pudimos confirmar que no eres un robot. Inténtalo de nuevo."],
  ["login_expired", "El código ya venció. Pide uno nuevo."],
  ["invalid_code", "El código no es correcto o ya venció."],
  ["missing_country_code", "Escribe el número con el indicativo del país, por ejemplo +57 300 123 4567."],
  // These come from Clerk.
  ["form_identifier_exists", "Ese número ya lo usa otro usuario. Entra con ese usuario, o usa otro número."],
  ["form_code_incorrect", "El código no es correcto o ya venció."],
  ["verification_expired", "El código ya venció. Pide uno nuevo."],
  ["too_many_requests", "Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo."],
  ["unsupported_country_code", "Todavía no podemos enviar códigos a números de ese país."],
  ["reverification_cancelled", "Para agregar tu teléfono tienes que confirmar que eres tú."],
  ["account_limit_reached", "Tu plan no permite más cuentas en esta organización. Cambia de plan para agregar otra."],
  ["invalid_website", "Revisa las direcciones web: deben verse como miempresa.com."],
  ["link_name_taken", "Otra cuenta ya usa ese nombre. Prueba con otro."],
  ["invalid_link_name", "Usa solo letras sin tilde, números y guiones, entre 3 y 30."],
  ["contact_not_sent", "No pudimos enviar tus datos. Inténtalo de nuevo en unos minutos."],
  ["invalid_email", "Revisa el correo: parece que está incompleto."],
  ["not_admin", "Tu usuario no tiene acceso a la revisión de organizaciones."],
  ["suspended", "Está suspendida. Escribe a soporte para reactivarla."],
  ["invalid_members", "Alguna de esas personas ya no tiene conversación con esta cuenta. Recarga la lista."],
  ["too_many_members", "Tu plan no permite tantas personas en una lista. Cambia de plan para agregar más."],
  ["broadcast_members_limit", "Tu plan no permite tantas personas en una lista. Cambia de plan para agregar más."],
  ["broadcast_list_limit_reached", "Esta cuenta ya tiene 50 listas. Elimina alguna para crear otra."],
  ["broadcast_list_empty", "La lista está vacía. Agrega personas antes de enviar."],
  ["Failed to fetch", "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo."],
  [" 429 ", "Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo."],
  [" 403 ", "No tienes permiso para hacer esto."],
  [" 404 ", "No lo encontramos, o no tienes acceso."],
];

export function friendlyError(
  t: T,
  err: unknown,
  fallback = t("Algo falló de nuestro lado. Inténtalo de nuevo."),
): string {
  const { errors, code } = (err ?? {}) as { errors?: { code: string }[]; code?: string };
  // Clerk's errors carry their code apart from the message.
  const raw = [(err as Error)?.message ?? err, code, ...(errors ?? []).map((e) => e.code)].join(" ");
  const known = MESSAGES.find(([code]) => raw.includes(code));
  return known ? t(known[1]) : fallback;
}
