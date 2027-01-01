import {
  MAX_BROADCAST_LISTS,
  MAX_BUTTONS,
  MAX_DAILY_REQUESTS_PER_CUSTOMER,
  MAX_LABELS,
  MAX_PINNED_CONVERSATIONS,
  MAX_QUICK_REPLIES,
  MAX_SCHEDULED_PER_CONVERSATION,
  MAX_UNVERIFIED_MESSAGES_PER_HOUR,
  MAX_WEBHOOKS_PER_ACCOUNT,
  MAX_WEBSITES,
} from "@messages/shared-types";
import { ApiError } from "./api";
import type { T, Text } from "./i18n";

/** API error codes (and the thrown messages of `lib/upload.ts`) in the reader's words. */
/** `{0}` in a text is its value: limits come from packages/shared-types, the same the API applies. */
const MESSAGES: [code: string, text: Text, value?: number][] = [
  ["rate_limit_exceeded", "Llegaste al límite de {0} mensajes por hora. Verifica la organización para quitarlo.", MAX_UNVERIFIED_MESSAGES_PER_HOUR],
  [
    "daily_messages_exceeded",
    "Se acabaron los mensajes de hoy de tu plan. Vuelves a tener cupo mañana, o puedes cambiar de plan.",
  ],
  [
    "monthly_contacts_exceeded",
    "Se acabaron los contactos nuevos de este mes de tu plan. Puedes seguir con quienes ya les escribiste, o cambiar de plan.",
  ],
  ["account_blocked_by_you", "Bloqueaste esta cuenta. Desbloquéala para escribirle."],
  ["blocked_by_customer", "Esta persona bloqueó la cuenta. No puedes escribirle."],
  [
    "request_pending",
    "Esta persona aún no acepta tus mensajes. Podrás escribirle de nuevo cuando responda o acepte la solicitud.",
  ],
  [
    "customer_requests_exceeded",
    "Esta persona ya recibió hoy solicitudes de {0} empresas. Podrás escribirle mañana.",
    MAX_DAILY_REQUESTS_PER_CUSTOMER,
  ],
  ["external_id_taken", "Ese identificador ya lo tiene otro contacto de esta cuenta."],
  ["https_required", "La dirección debe empezar por https://."],
  ["private_address", "Esa dirección no es pública. Usa la de un servidor accesible desde internet."],
  ["invalid_url", "Revisa la dirección: debe verse como https://miempresa.com/webhooks."],
  ["too_many_webhooks", "Esta cuenta ya tiene {0} webhooks. Elimina alguno para crear otro.", MAX_WEBHOOKS_PER_ACCOUNT],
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
  ["invalid_json", "No pudimos leer lo que enviaste. Recarga la página e inténtalo de nuevo."],
  ["reply_not_found", "El mensaje al que respondes ya no existe."],
  ["too_late", "Ya pasó el tiempo para cambiar este mensaje."],
  ["too_many_pinned", "Puedes fijar hasta {0} conversaciones. Quita una para fijar otra.", MAX_PINNED_CONVERSATIONS],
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
  ["captcha_unavailable", "La comprobación de que no eres un robot no responde. Inténtalo de nuevo en unos minutos."],
  ["login_expired", "El código ya venció. Pide uno nuevo."],
  ["phone_in_use", "Otra persona entra a Mensaju con ese número. Usa otro número."],
  ["login_taken", "Otro celular ya escaneó este código. Muestra uno nuevo."],
  ["login_not_ready", "Todavía no se ha escaneado el código."],
  ["invalid_code", "El código no es correcto o ya venció."],
  ["missing_country_code", "Escribe el número con el indicativo del país, por ejemplo +57 300 123 4567."],
  // These come from Clerk.
  ["form_identifier_exists", "Ese número ya lo usa otro usuario. Entra con ese usuario, o usa otro número."],
  ["form_code_incorrect", "El código no es correcto o ya venció."],
  ["verification_expired", "El código ya venció. Pide uno nuevo."],
  ["too_many_requests", "Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo."],
  // Clerk's own limit on new users, not the messages one.
  ["signup_rate_limit_exceeded", "Se crearon demasiadas cuentas nuevas en poco tiempo. Espera unos minutos e inténtalo de nuevo."],
  ["unsupported_country_code", "Todavía no podemos enviar códigos a números de ese país."],
  ["reverification_cancelled", "Para agregar tu teléfono tienes que confirmar que eres tú."],
  ["account_limit_reached", "Tu plan no permite más cuentas en esta organización. Cambia de plan para agregar otra."],
  ["invalid_website", "Revisa las direcciones web: deben verse como miempresa.com."],
  [
    "email_not_verified",
    "Ese nombre coincide con una marca conocida o una palabra ofensiva: para pedirlo necesitas un correo verificado en tu usuario.",
  ],
  ["name_needs_review", "Ese nombre necesita aprobación. Pídelo desde el panel de Mensaju."],
  ["no_name_review", "Ese nombre ya se decidió. Recarga la página."],
  ["link_name_taken", "Otra cuenta ya usa ese nombre. Prueba con otro."],
  ["link_name_requires_verification", "Para elegir el enlace, primero verifica la organización."],
  ["invalid_link_name", "Usa solo letras sin tilde, números y guiones, entre 3 y 30."],
  ["contact_not_sent", "No pudimos enviar tus datos. Inténtalo de nuevo en unos minutos."],
  ["invalid_email", "Revisa el correo: parece que está incompleto."],
  ["not_admin", "Tu usuario no tiene acceso a la revisión de organizaciones."],
  ["suspended", "Está suspendida. Escribe a soporte para reactivarla."],
  ["invalid_members", "Alguna de esas personas ya no tiene conversación con esta cuenta. Recarga la lista."],
  ["too_many_members", "Tu plan no permite tantas personas en una lista. Cambia de plan para agregar más."],
  ["broadcast_members_limit", "Tu plan no permite tantas personas en una lista. Cambia de plan para agregar más."],
  ["broadcast_list_limit_reached", "Esta cuenta ya tiene {0} listas. Elimina alguna para crear otra.", MAX_BROADCAST_LISTS],
  ["broadcast_list_empty", "La lista está vacía. Agrega personas antes de enviar."],
  ["broadcast_files_not_supported", "Por la API, a una lista solo se le envía texto o un sticker."],
  ["invalid_send_at", "Elige una hora entre un minuto y 90 días desde ahora."],
  ["too_many_scheduled", "Esta conversación ya tiene {0} mensajes programados. Cancela alguno.", MAX_SCHEDULED_PER_CONVERSATION],
  ["already_sent", "Ese mensaje ya salió."],
  ["not_in_team", "Alguna de las personas mencionadas no lee esta conversación."],
  ["not_your_note", "Solo quien escribió la nota puede borrarla."],
  ["already_viewed", "Ya la abriste: solo se puede ver una vez."],
  ["not_for_you", "Solo la persona que la recibe puede abrirla."],
  ["option_not_found", "Esa opción ya no existe."],
  ["only_one_option", "En esta encuesta solo puedes elegir una opción."],
  ["cannot_forward", "Las encuestas no se pueden reenviar."],
  ["label_name_taken", "Ya hay una etiqueta con ese nombre."],
  ["too_many_labels", "Una cuenta puede tener hasta {0} etiquetas. Elimina alguna para crear otra.", MAX_LABELS],
  ["label_not_found", "Esa etiqueta ya no existe. Recarga la página."],
  ["shortcut_taken", "Ya hay una respuesta rápida con ese atajo."],
  ["too_many_quick_replies", "Una cuenta puede tener hasta {0} respuestas rápidas. Elimina alguna para crear otra.", MAX_QUICK_REPLIES],
  ["too_many_websites", "Puedes agregar hasta {0} direcciones web.", MAX_WEBSITES],
  ["photo_too_large", "La foto debe pesar 5 MB o menos."],
  ["photo_type_not_allowed", "Usa una foto JPG, PNG, WebP o GIF."],
  ["otp_send_failed", "No pudimos enviar el código. Inténtalo de nuevo en unos minutos."],
  ["channel_not_available", "Ahora no podemos enviar el código por ese medio. Elige otro."],
  ["verify_the_organization", "Esta cuenta es de una organización: pide la verificación para la organización."],
  ["plan_of_the_organization", "Esta cuenta usa el plan de su organización. Míralo en la organización."],
  ["directory_of_the_organization", "Esta cuenta es de una organización: elige en el perfil de la organización si aparece en el directorio."],
  ["user_is_admin", "Esta persona administra la organización: ya tiene todos los permisos en todas sus cuentas."],
  ["contact_needs_phone_or_email", "El contacto necesita al menos un teléfono o un correo."],
  ["too_many_buttons", "Un mensaje puede tener hasta {0} botones. Usa una lista para ofrecer más opciones.", MAX_BUTTONS],
  ["invalid_time_zone", "Esa zona horaria no existe. Elige una de la lista."],
  ["invalid_hours", "Cada horario debe terminar después de empezar."],
  ["repeated_option", "Hay dos opciones iguales. Cambia una."],
  ["not_an_emoji", "Elige un solo emoji."],
  ["only_text_can_be_edited", "Solo se pueden editar los mensajes con texto."],
  ["sticker_goes_alone", "Un sticker se envía solo, sin texto ni archivos."],
  ["view_once_needs_one_photo_or_video", "Para que se vea una sola vez, envía solo una foto o un video."],
  ["too_many_searches", "Demasiadas búsquedas seguidas. Espera un minuto e inténtalo de nuevo."],
  ["token_revoked", "Esa clave ya estaba revocada."],
  ["scopes_required", "Elige al menos un permiso para la clave."],
  ["list_button_required", "Escribe el texto del botón que abre la lista."],
  ["text_required", "Escribe el mensaje antes de activarlo."],
  ["invalid_shortcut", "El atajo solo puede tener letras sin tilde, números, - y _, hasta 30."],
  ["invalid_time", "Revisa las horas: deben verse como 08:30."],
  ["no_user_record", "Tu usuario aún no está listo. Recarga la página en unos segundos."],
  ["Failed to fetch", "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo."],
  [" 429 ", "Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo."],
  [" 403 ", "No tienes permiso para hacer esto."],
  [" 404 ", "No lo encontramos, o no tienes acceso."],
];

/** Whether an API code has a text of its own (for the test that checks them all). */
export const hasText = (code: string) => MESSAGES.some(([known]) => known === code);

/** What a status means when its code has no text of its own. */
const BY_STATUS: Record<number, Text> = {
  429: "Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo.",
  403: "No tienes permiso para hacer esto.",
  404: "No lo encontramos, o no tienes acceso.",
};

const BY_CODE = new Map(MESSAGES.filter(([code]) => /^\w+$/.test(code)).map((entry) => [entry[0], entry]));
const say = (t: T, [, text, value]: (typeof MESSAGES)[number]) =>
  value === undefined ? t(text) : t(text, value);

export function friendlyError(
  t: T,
  err: unknown,
  fallback = t("Algo falló de nuestro lado. Inténtalo de nuevo."),
): string {
  // The API's code, the codes of a refused request's fields, and Clerk's, which carry theirs apart.
  if (err instanceof ApiError) {
    for (const code of [err.code, ...(err.issues ?? []).map((issue) => issue.message)]) {
      const entry = BY_CODE.get(code);
      if (entry) return say(t, entry);
    }
    const byStatus = BY_STATUS[err.status];
    if (byStatus) return t(byStatus);
  }
  const { errors, code } = (err ?? {}) as { errors?: { code: string }[]; code?: string };
  // Anything else (Clerk's errors, the thrown messages of lib/upload.ts, a message kept as text): by its words.
  const raw = [(err as Error)?.message ?? err, code, ...(errors ?? []).map((e) => e.code)].join(" ");
  const known = MESSAGES.find(([code]) => matches(raw, code));
  return known ? say(t, known) : fallback;
}

/**
 * A code such as `rate_limit_exceeded` only counts as a whole word: Clerk's `signup_rate_limit_exceeded`
 * is another limit. Phrases (" 429 ", "Failed to fetch") are looked for as they are.
 */
function matches(raw: string, code: string): boolean {
  if (!/^\w+$/.test(code)) return raw.includes(code);
  return new RegExp(`(?<!\\w)${code}(?!\\w)`).test(raw);
}
