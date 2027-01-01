import type { Text } from "./i18n";

export { LEGAL_EMAIL } from "./legalEmail";
/** When the terms and the data policy last changed. Update it with every change to their text. */
export const LEGAL_UPDATED = new Date(2027, 0, 1);

/**
 * One section of a legal page, shown in the order of its fields. In its texts these are links: `{0}` the
 * contact email, `{1}` the data policy, `{2}` how to delete an account, `{3}` the person's own account page and
 * `{4}` the sign-in page.
 */
export interface LegalSection {
  title: Text;
  paragraphs: Text[];
  list?: Text[];
  /** A numbered list. */
  steps?: Text[];
  /** Paragraphs under the lists. */
  after?: Text[];
}

/** Política de tratamiento de datos personales, written for Colombia's Ley 1581 de 2012. */
export const PRIVACY: LegalSection[] = [
  {
    title: "Quién es el responsable",
    paragraphs: [
      "Mensaju es el responsable de los datos personales que se tratan en mensaju.com y en sus aplicaciones. Para cualquier pregunta, consulta o reclamo sobre tus datos escríbenos a {0}.",
    ],
  },
  {
    title: "Qué datos tratamos",
    paragraphs: ["Solo pedimos lo necesario para que puedas conversar:"],
    list: [
      "De quienes atienden en una organización o tienen una cuenta personal: nombre, correo, teléfono si lo confirman, foto de perfil, las organizaciones y cuentas a las que pertenecen y sus permisos.",
      "De las personas que escriben o reciben mensajes: número de teléfono, correo si lo usas para entrar, el nombre que des, el idioma que prefieres y cuándo usaste Mensaju por última vez. Una organización también puede registrar tu correo, tu número de documento y el nombre con el que te conoce.",
      "Lo que se envía en las conversaciones: textos, fotos, videos, notas de voz y su transcripción, documentos, stickers, GIFs, encuestas, reacciones y si cada mensaje fue entregado y leído.",
      "Tu ubicación, precisa o aproximada según el permiso que des, solo cuando eliges enviarla en una conversación. La aplicación mira dónde estás al abrir esa opción y solo nos llega si la envías. No te seguimos ni consultamos tu ubicación en segundo plano.",
      "Los contactos que eliges enviar en una conversación: nombre, teléfono y correo de esa persona. De la agenda de tu teléfono la aplicación solo recibe el contacto que escoges; no lee ni copia los demás.",
      "Identificadores: los de tu usuario y tus cuentas en Mensaju, y el que el servicio de notificaciones le da a tu teléfono o navegador, para avisarte de los mensajes nuevos. Ese lo quitamos cuando cierras sesión.",
      "Lo que buscas en la aplicación: usamos el texto para mostrarte los resultados. No lo guardamos en tu cuenta, pero puede quedar en los registros técnicos del servidor.",
      "Datos técnicos: dirección IP, navegador o dispositivo, los permisos de notificaciones que concedas y las fechas de entrada.",
    ],
  },
  {
    title: "Para qué los usamos",
    paragraphs: ["Usamos tus datos para:"],
    list: [
      "Dejarte entrar y confirmar tu teléfono con un código por mensaje de texto o WhatsApp.",
      "Entregar los mensajes, mostrarlos en tus conversaciones y avisarte de los nuevos.",
      "Avisarle a alguien que nunca ha entrado que una organización le escribió.",
      "Revisar y verificar organizaciones y cuentas antes de darles el sello.",
      "Cuidar la plataforma: aplicar límites de envío, detectar abusos y prevenir fraudes.",
      "Responder tus solicitudes y enviarte correos sobre tu cuenta, tu plan o tu verificación.",
      "Cumplir con la ley y con las órdenes de las autoridades.",
    ],
  },
  {
    title: "Lo que no hacemos",
    paragraphs: [
      "No vendemos tus datos. No usamos el contenido de tus conversaciones para publicidad ni lo compartimos con anunciantes. No usamos cookies de publicidad ni de rastreo.",
    ],
  },
  {
    title: "Datos que las organizaciones tratan de sus clientes",
    paragraphs: [
      "Cuando una organización te escribe o guarda tu teléfono, tu correo o el nombre con el que te conoce, esa organización es la responsable de esos datos y debe tener tu autorización para contactarte. Mensaju actúa como encargado: los guarda y los transmite por cuenta de ella, siguiendo sus instrucciones y esta política.",
      "Si quieres que una organización deje de escribirte o corrija o borre tus datos, pídeselo a ella en la misma conversación. Si no te responde, escríbenos a {0} y te ayudamos.",
    ],
  },
  {
    title: "Tu autorización",
    paragraphs: [
      "Al entrar a Mensaju nos autorizas a tratar tus datos como explica esta política. No te pedimos datos sensibles, como los de salud, y no estás obligado a compartirlos. Si decides enviarlos en una conversación, lo haces porque quieres y solo los verá quien participa en ella.",
      "Mensaju es solo para mayores de 18 años. No tratamos a sabiendas datos de menores de edad; si descubrimos una cuenta de un menor, la cerramos y borramos sus datos.",
    ],
  },
  {
    title: "Con quién los compartimos",
    paragraphs: [
      "Tus mensajes solo los ven las personas de la conversación: tú y el equipo de la cuenta que te atiende, según los permisos que le dé su organización, incluidas las integraciones que esa organización conecte con su clave de API.",
      "Para funcionar nos apoyamos en proveedores que tratan los datos solo por cuenta nuestra: Clerk para iniciar sesión, MongoDB Atlas para la base de datos, Amazon Web Services o Cloudflare para los archivos, Cloudflare para transcribir las notas de voz, Railway para los servidores, Ably para los mensajes en tiempo real, Onurix para los mensajes de texto, Atria y WhatsApp para los códigos por WhatsApp, Resend para los correos y los servicios de notificaciones de Google, Apple y de cada navegador.",
      "Los GIFs y stickers de KLIPY se buscan y se cargan directamente desde tu teléfono o navegador. KLIPY recibe lo que escribes en ese buscador, cuál envías, tu dirección IP, el país de tu dispositivo y un código que no le dice quién eres.",
      "Algunos de estos proveedores guardan los datos fuera de Colombia, principalmente en Estados Unidos. Solo trabajamos con quienes ofrecen niveles adecuados de protección y se comprometen por contrato a cuidarlos. Al aceptar esta política autorizas esa transferencia.",
      "También entregaremos datos a una autoridad cuando una ley o una orden judicial lo exija.",
    ],
  },
  {
    title: "Cuánto tiempo los guardamos",
    paragraphs: [
      "Guardamos tus datos mientras uses Mensaju. Los mensajes que se eliminan para todos pierden su contenido de inmediato. Cuando pides que borremos tus datos, lo hacemos salvo lo que la ley nos obligue a conservar o lo que haga falta para atender un reclamo; las copias de seguridad se borran en su ciclo normal.",
      "Los mensajes temporales se borran cuando vencen, y las fotos y videos para ver una vez, después de abrirse. Los demás mensajes no tienen un plazo fijo: se guardan hasta que se eliminan para todos o hasta que borras tus datos. En {2} explicamos qué se borra y qué se conserva.",
    ],
  },
  {
    title: "Cómo los cuidamos",
    paragraphs: [
      "Todo viaja cifrado por HTTPS. Los archivos se descargan con enlaces que vencen solos, las claves de API se guardan cifradas y cada persona del equipo solo ve las cuentas a las que tiene permiso. Ningún sistema es infalible: si ocurre un incidente que afecte tus datos, te avisaremos y lo informaremos a la Superintendencia de Industria y Comercio como manda la ley.",
    ],
  },
  {
    title: "Tus derechos",
    paragraphs: ["Como titular de tus datos puedes, sin costo:"],
    list: [
      "Conocer, actualizar y corregir tus datos.",
      "Pedir prueba de la autorización que nos diste.",
      "Saber cómo hemos usado tus datos.",
      "Revocar la autorización y pedir que borremos tus datos, cuando no haya un deber legal o contractual de conservarlos.",
      "Presentar quejas ante la Superintendencia de Industria y Comercio, después de haber acudido a nosotros.",
    ],
  },
  {
    title: "Cómo ejercerlos",
    paragraphs: [
      "También puedes descargar o borrar tus datos sin escribirnos, en {3}. Los pasos están en {2}.",
      "Escríbenos a {0} desde el correo o con el teléfono de tu cuenta, cuéntanos qué necesitas y cómo te contactamos. Si lo pide otra persona por ti, debe demostrar que te representa.",
      "Respondemos las consultas en máximo 10 días hábiles y los reclamos en máximo 15 días hábiles. Si necesitamos más tiempo te diremos por qué, y no tardaremos más de 5 días hábiles adicionales en una consulta ni 8 en un reclamo. Si a tu reclamo le falta información, te la pediremos dentro de los 5 días hábiles siguientes.",
    ],
  },
  {
    title: "Cookies y almacenamiento del navegador",
    paragraphs: [
      "Usamos cookies y el almacenamiento de tu navegador solo para mantener tu sesión abierta, recordar tu idioma y tu cuenta elegida, y enviarte notificaciones si las activas. Si las borras tendrás que volver a entrar.",
    ],
  },
  {
    title: "Cambios a esta política",
    paragraphs: [
      "Si cambiamos esta política publicaremos la nueva versión aquí, con su fecha. Si el cambio afecta cómo usamos tus datos, te avisaremos antes de aplicarlo. Esta política rige desde la fecha de su última actualización.",
    ],
  },
];

/**
 * How to delete an account: the public page Google Play asks for. It says what `DELETE /customers/me`
 * (`deleteCustomer`) and deleting a Clerk user (`removeUser`) do today: change it with them.
 */
export const DELETE_ACCOUNT: LegalSection[] = [
  {
    title: "Cómo eliminar tu cuenta y tus datos",
    paragraphs: [
      "Si usas Mensaju para conversar con organizaciones, puedes borrar tus datos desde la aplicación o desde la web. No se puede deshacer. Si quieres una copia, descárgala antes en {3}.",
    ],
    list: [
      "En la aplicación Mensaju: abre Ajustes, toca «Borrar mis datos», marca la casilla y confirma. Si no ves esa opción, por ejemplo porque entraste con tu correo o con Google, hazlo en la web.",
      "En la web: entra en {4} igual que en la aplicación, abre {3}, busca «Borra tus datos», marca la casilla y pulsa «Borrar mis datos».",
      "Por correo, si no puedes entrar: escríbenos a {0} y dinos el teléfono o el correo de tu cuenta.",
    ],
  },
  {
    title: "Qué se borra",
    paragraphs: [
      "Tus datos de contacto se borran y tus sesiones se cierran en el acto. Las conversaciones y sus archivos se borran justo después, en segundo plano.",
    ],
    list: [
      "Tu nombre, tus teléfonos y correos, y tu número de documento si una organización lo registró.",
      "Tus conversaciones con todas las cuentas, también para ellas: mensajes, fotos, videos, notas de voz, documentos, ubicaciones y contactos enviados.",
      "Los identificadores de tus teléfonos y navegadores para las notificaciones, y tus preferencias.",
    ],
  },
  {
    title: "Qué se conserva y por cuánto tiempo",
    paragraphs: [],
    list: [
      "Los reportes que hiciste sobre una cuenta: el motivo, tu nota y un resumen de hasta 10 de los últimos mensajes. Se desvinculan de ti y se conservan como prueba, sin un plazo fijo.",
      "Tu usuario para iniciar sesión, si tienes uno, con tu nombre, tu correo o tu teléfono: se conserva hasta que lo elimines, como explicamos en la sección siguiente.",
      "Un código interno de la cuenta borrada, sin tu nombre ni tus datos de contacto: 31 días, para que ninguna sesión que quedó abierta vuelva a funcionar.",
      "Las copias de seguridad y los registros técnicos: hasta que se borran en su ciclo normal.",
      "Lo que una organización reenvió a otra conversación o copió a sus propios sistemas: mientras ella lo conserve. Pídele a ella que lo borre.",
      "Lo que la ley nos obligue a conservar o haga falta para atender un reclamo, solo durante ese tiempo.",
    ],
  },
  {
    title: "Si entras con correo o Google, o trabajas en una organización",
    paragraphs: [
      "Tu usuario para iniciar sesión se elimina aparte, en la web:",
    ],
    steps: [
      "Entra en {4} y toca tu foto, en la parte de arriba.",
      "Elige «Administrar cuenta» y luego «Seguridad».",
      "Pulsa «Eliminar cuenta» y confirma.",
    ],
    after: [
      "Se borran tu usuario con tu nombre y tu foto, tu acceso a las organizaciones y cuentas, tus preferencias y los identificadores de tus dispositivos. Tu cuenta personal queda suspendida y sus claves de API dejan de funcionar. Si eras el único administrador de una organización, pasa a serlo el miembro más antiguo.",
      "Se conservan, sin un plazo fijo, las organizaciones, los mensajes que enviaste en nombre de una cuenta y tu cuenta personal suspendida, porque también son el historial de la organización y de sus clientes. Tampoco se borran tu teléfono, tu correo ni las conversaciones en las que tú eres el cliente.",
      "Para borrar todo de una vez, escríbenos a {0} desde el correo de tu cuenta y dinos que quieres eliminar tu usuario y todos tus datos.",
    ],
  },
  {
    title: "Cuánto tardamos y más información",
    paragraphs: [
      "Lo que borras tú mismo no necesita nuestra aprobación. Las solicitudes por correo las respondemos en máximo 15 días hábiles. Tus derechos y el uso que damos a tus datos están en la {1}.",
    ],
  },
];

/** Términos y condiciones de uso. */
export const TERMS: LegalSection[] = [
  {
    title: "Qué es Mensaju",
    paragraphs: [
      "Mensaju es un servicio de mensajería donde las organizaciones y las personas conversan en un solo hilo por cliente, desde la web y las aplicaciones. Estos términos son el acuerdo entre tú y Mensaju para usarlo. Al entrar o crear una cuenta los aceptas, junto con la {1}. Si no estás de acuerdo, no uses el servicio.",
    ],
  },
  {
    title: "Quién puede usarlo",
    paragraphs: [
      "Debes ser mayor de 18 años y dar datos verdaderos. Eres responsable de lo que se haga con tu sesión, así que no la compartas y avísanos si crees que alguien entró a tu cuenta.",
      "Si creas una organización, declaras que puedes representarla. Sus administradores deciden quién del equipo entra, qué cuentas ve y si puede responder, y responden por lo que haga su equipo y por las claves de API e integraciones que creen.",
    ],
  },
  {
    title: "Verificación y sello",
    paragraphs: [
      "Una persona de nuestro equipo revisa cada organización o cuenta que pide verificación. Podemos pedir documentos, negar el sello o quitarlo si la información deja de ser cierta o si se incumplen estos términos. Mientras no esté verificada, una cuenta tiene límites de envío y no aparece en el directorio.",
      "El sello confirma que revisamos quién está detrás de la cuenta; no es una garantía sobre sus productos, servicios ni lo que promete. Cada organización responde por lo que ofrece.",
    ],
  },
  {
    title: "Mensajes a clientes",
    paragraphs: [
      "Las organizaciones solo pueden escribir a personas que les dieron autorización o con las que tienen una relación que lo justifique, y deben dejar de hacerlo cuando se lo pidan. También deben cumplir las normas sobre protección de datos, consumo, publicidad y cobranza, incluidos los horarios y la frecuencia de contacto de la Ley 2300 de 2023.",
    ],
  },
  {
    title: "Lo que no se permite",
    paragraphs: ["En Mensaju no se permite:"],
    list: [
      "Enviar mensajes masivos no solicitados o spam.",
      "Hacerse pasar por otra persona u organización.",
      "Engañar para obtener contraseñas, códigos, datos bancarios o dinero.",
      "Enviar contenido ilegal, que acose, amenace o discrimine, o que involucre a menores de edad de forma sexual.",
      "Enviar virus, programas maliciosos o enlaces engañosos.",
      "Saltarse los límites, acceder a cuentas ajenas o extraer datos de forma automática sin permiso.",
      "Usar el servicio para algo que infrinja la ley o los derechos de otros.",
    ],
  },
  {
    title: "Tu contenido",
    paragraphs: [
      "Lo que escribes y envías es tuyo. Nos das permiso de guardarlo, transmitirlo y mostrarlo a quienes participan en la conversación, solo para prestar el servicio. Si subes stickers, fotos o documentos, declaras que tienes derecho a usarlos.",
      "No revisamos las conversaciones de forma habitual, pero podemos retirar contenido o suspender cuentas cuando recibamos un reporte o detectemos un uso que incumpla estos términos o la ley.",
    ],
  },
  {
    title: "Planes y pagos",
    paragraphs: [
      "Hay un plan gratis y planes pagos con los límites que se muestran en la página de precios. Las personas no pagan por escribirle a una organización. Los planes pagos se contratan con nuestro equipo, y su precio, facturación y forma de pago se acuerdan por escrito. Si cambiamos los límites o los precios te avisaremos con anticipación; los cambios no afectan lo que ya pagaste.",
    ],
  },
  {
    title: "Disponibilidad del servicio",
    paragraphs: [
      "Trabajamos para que Mensaju esté siempre disponible, pero puede haber interrupciones por mantenimiento, fallas o causas fuera de nuestro control. Mensaju no reemplaza las líneas de emergencia: en una emergencia llama al 123.",
    ],
  },
  {
    title: "Suspensión y cierre",
    paragraphs: [
      "Puedes dejar de usar Mensaju cuando quieras y pedirnos que borremos tus datos escribiendo a {0}. Podemos suspender o cerrar una cuenta que incumpla estos términos, que ponga en riesgo a otras personas o cuando una autoridad lo ordene; cuando sea posible te avisaremos antes y te diremos por qué.",
    ],
  },
  {
    title: "Responsabilidad",
    paragraphs: [
      "Mensaju transmite los mensajes, pero no es autor de lo que se dice en ellos: cada persona y cada organización responde por sus mensajes y por los acuerdos que hagan en la conversación. En la medida que la ley lo permita, no respondemos por daños indirectos ni por pérdidas causadas por el mal uso del servicio. Nada en estos términos limita los derechos que te da el Estatuto del Consumidor.",
    ],
  },
  {
    title: "Propiedad intelectual",
    paragraphs: [
      "La marca Mensaju, su diseño, su software y sus stickers son nuestros. Puedes usarlos solo dentro del servicio y no puedes copiarlos ni revenderlos sin permiso.",
    ],
  },
  {
    title: "Cambios a estos términos",
    paragraphs: [
      "Si cambiamos estos términos publicaremos la nueva versión aquí, con su fecha, y te avisaremos de los cambios importantes. Si sigues usando Mensaju después, quiere decir que los aceptas.",
    ],
  },
  {
    title: "Ley aplicable y contacto",
    paragraphs: [
      "Estos términos se rigen por las leyes de Colombia y cualquier controversia se resolverá ante los jueces colombianos. Para preguntas o reclamos escríbenos a {0}.",
    ],
  },
];
