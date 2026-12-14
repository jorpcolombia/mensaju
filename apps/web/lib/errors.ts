/** API error codes (and the thrown messages of `lib/upload.ts`) in the reader's words. */
const MESSAGES: [code: string, text: string][] = [
  ["rate_limit_exceeded", "Llegaste al límite de 20 mensajes por hora. Verifica la organización para quitarlo."],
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
  ["invalid_code", "El código no es correcto o ya venció."],
  ["not_admin", "Tu usuario no tiene acceso a la revisión de organizaciones."],
  ["suspended", "Está suspendida. Escribe a soporte para reactivarla."],
  ["Failed to fetch", "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo."],
  [" 429 ", "Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo."],
  [" 403 ", "No tienes permiso para hacer esto."],
  [" 404 ", "No lo encontramos, o no tienes acceso."],
];

export function friendlyError(err: unknown, fallback = "Algo falló de nuestro lado. Inténtalo de nuevo."): string {
  const raw = String((err as Error)?.message ?? err);
  return MESSAGES.find(([code]) => raw.includes(code))?.[1] ?? fallback;
}
