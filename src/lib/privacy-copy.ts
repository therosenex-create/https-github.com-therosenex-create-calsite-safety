import { PRIVACY_EMAIL, PRODUCT_NAME, WORKSPACE_DELETE_PHRASE } from "./brand";
import type { Locale } from "./i18n";

export type Localized = { en: string; es: string };

export type PolicySection = {
  id: string;
  heading: Localized;
  paragraphs: Localized[];
};

export function L(locale: Locale, text: Localized) {
  return text[locale];
}

export const privacyEffective: Localized = {
  en: "December 12, 2026",
  es: "12 de diciembre de 2026",
};

const email = PRIVACY_EMAIL;
const product = PRODUCT_NAME;
const phrase = WORKSPACE_DELETE_PHRASE;

/**
 * Public privacy policy. Written to the CCPA/CPRA standard and to what the
 * Apple App Store and Google Play ask for, including before those laws apply
 * by revenue or volume. It describes this build. It is not a legal opinion,
 * and counsel should confirm the retention periods before a store listing.
 */
export const privacySections: PolicySection[] = [
  {
    id: "who",
    heading: { en: "Who we are", es: "Quiénes somos" },
    paragraphs: [
      {
        en: `${product} is a workspace where a company keeps jobsite safety records and, if it chooses, bids on public work. Rosenex operates ${product}. This policy is not legal advice and it is not a Cal/OSHA filing. The company that employs the crew remains responsible for its own compliance.`,
        es: `${product} es un espacio donde una empresa guarda registros de seguridad del sitio y, si lo elige, licita obra pública. Rosenex opera ${product}. Esta política no es asesoría legal ni una presentación ante Cal/OSHA. La empresa que emplea a la cuadrilla sigue siendo responsable de su propio cumplimiento.`,
      },
      {
        en: `This page is the public privacy policy and the web address for a deletion request. It applies to the website, the installed home-screen app, and the accounts people create here. Effective ${privacyEffective.en}.`,
        es: `Esta página es la política de privacidad pública y la dirección web para pedir una eliminación. Cubre el sitio, la aplicación instalada en la pantalla de inicio y las cuentas que se crean aquí. Vigente desde el ${privacyEffective.es}.`,
      },
    ],
  },
  {
    id: "categories",
    heading: { en: "Information we collect", es: "Información que recopilamos" },
    paragraphs: [
      {
        en: `Identifiers and account data. Name, email, company name, and a password. We store the password only as a bcrypt hash. We do not keep the password itself.`,
        es: `Identificadores y datos de la cuenta. Nombre, correo, nombre de la empresa y una contraseña. Guardamos la contraseña solo como un hash bcrypt. No guardamos la contraseña en sí.`,
      },
      {
        en: `Records the company types. Jobsite name and address, employee name, phone, email, trade, and job title, training, meetings, inspections, permits, files the company uploads, and incident reports. An incident can include injury or illness notes. That is health information the company chose to type. We treat it as sensitive.`,
        es: `Registros que escribe la empresa. Nombre y dirección del sitio, nombre, teléfono, correo, oficio y puesto del empleado, capacitación, reuniones, inspecciones, permisos, archivos que carga la empresa e informes de incidentes. Un incidente puede incluir notas de lesión o enfermedad. Es información de salud que la empresa decidió escribir. La tratamos como sensible.`,
      },
      {
        en: `Precise location, only if someone taps to record it. An incident or an inspection can store latitude, longitude, and an accuracy reading from the device. We do not track the phone in the background, and we do not require a GPS point to save the record.`,
        es: `Ubicación precisa, solo si alguien toca para registrarla. Un incidente o una inspección puede guardar latitud, longitud y una lectura de precisión del dispositivo. No rastreamos el teléfono en segundo plano y no exigimos un punto GPS para guardar el registro.`,
      },
      {
        en: `Crew Sign. A drawn signature image, the printed name, a 4 to 6 digit PIN stored only as a bcrypt hash, a consent version, the time, the IP address, a short user-agent, and a device cookie. Signature events are append-only. The database rejects updates and deletes on that table.`,
        es: `Crew Sign. Una imagen de firma dibujada, el nombre escrito, un PIN de 4 a 6 dígitos guardado solo como hash bcrypt, una versión del consentimiento, la hora, la dirección IP, un user-agent corto y una cookie del dispositivo. Los eventos de firma son de solo agregado. La base de datos rechaza cambios y borrados en esa tabla.`,
      },
      {
        en: `Billing. If the company pays, Stripe collects the card and the billing address on Stripe's pages. ${product} stores a Stripe customer id, a subscription id, the plan, and the status. We do not store the card number.`,
        es: `Facturación. Si la empresa paga, Stripe recoge la tarjeta y la dirección de facturación en las páginas de Stripe. ${product} guarda un id de cliente de Stripe, un id de suscripción, el plan y el estado. No guardamos el número de tarjeta.`,
      },
      {
        en: `Network and device data. Failed and successful sign-in attempts (the email and the time), the IP address on a signature, and cookies described below. The optional bid assistant sends the bid text a person pastes to Anthropic so it can draft a summary, flags, and line items. Incident notes are not sent there unless someone pastes them into that tool.`,
        es: `Datos de red y del dispositivo. Intentos de entrada fallidos y correctos (el correo y la hora), la dirección IP en una firma y las cookies que se describen abajo. El asistente opcional de licitaciones envía a Anthropic el texto de la oferta que una persona pega, para redactar un resumen, avisos y partidas. Las notas de incidentes no se envían ahí salvo que alguien las pegue en esa herramienta.`,
      },
      {
        en: `Sources. You, when you sign up or type a record. An admin at your company, when they add you or enter a roster row. Your device, when you attach a GPS point or sign. Stripe, for the status of a subscription. We do not buy personal information.`,
        es: `Fuentes. Usted, cuando crea la cuenta o escribe un registro. Un administrador de su empresa, cuando lo agrega o escribe una fila de la lista. Su dispositivo, cuando adjunta un punto GPS o firma. Stripe, para el estado de una suscripción. No compramos información personal.`,
      },
    ],
  },
  {
    id: "purposes",
    heading: { en: "Why we use it", es: "Para qué la usamos" },
    paragraphs: [
      {
        en: `To run the workspace the company asked for: keep the records, show them to the roles that company allows, and print them. To sign you in, end stolen sessions, and limit repeated password guesses. To send a password-reset or invitation email when email delivery is turned on. To charge the plan the company chose, through Stripe. To draft a bid reading when someone asks the assistant. To keep safety records a contractor is required to retain. We do not use this information to advertise, and we do not use it to decide credit, insurance, or employment outside the record the company itself typed.`,
        es: `Para operar el espacio que pidió la empresa: guardar los registros, mostrarlos a los roles que la empresa permite e imprimirlos. Para que usted entre, cerrar sesiones robadas y limitar los intentos repetidos de contraseña. Para enviar un correo de restablecimiento o de invitación cuando el envío de correo está activo. Para cobrar el plan que eligió la empresa, por medio de Stripe. Para redactar una lectura de la oferta cuando alguien pide el asistente. Para conservar registros de seguridad que un contratista debe retener. No usamos esta información para anunciar, ni para decidir crédito, seguro o empleo fuera del registro que la propia empresa escribió.`,
      },
    ],
  },
  {
    id: "processors",
    heading: { en: "Who receives it", es: "Quién la recibe" },
    paragraphs: [
      {
        en: `People in the same company, according to role. An admin or a safety manager can see company records. A worker sees their own incidents, not another worker's, and does not see investigation notes. A different company cannot open these records. An organization (a general contractor, owner, or consultant) sees a compliance summary only while that company has an active share.`,
        es: `Las personas de la misma empresa, según el rol. Un administrador o un gerente de seguridad puede ver los registros de la empresa. Un trabajador ve sus propios incidentes, no los de otro, y no ve las notas de investigación. Otra empresa no puede abrir estos registros. Una organización (un contratista general, un propietario o un consultor) ve un resumen de cumplimiento solo mientras esa empresa tiene un permiso activo para compartirlo.`,
      },
      {
        en: `Service providers that process data for us, and only for the purpose above. Netlify hosts the site and runs the server. Neon hosts the Postgres database. Stripe processes payments. Resend sends email when EMAIL_PROVIDER is set to Resend. Anthropic runs the optional bid assistant when that feature is used. If a provider is not configured, we do not send data to it. We do not sell personal information. We do not share it for cross-context behavioral advertising.`,
        es: `Proveedores que tratan datos por nosotros, y solo para el fin de arriba. Netlify aloja el sitio y ejecuta el servidor. Neon aloja la base Postgres. Stripe procesa los pagos. Resend envía correo cuando EMAIL_PROVIDER está en Resend. Anthropic ejecuta el asistente opcional de licitaciones cuando se usa esa función. Si un proveedor no está configurado, no le enviamos datos. No vendemos información personal. No la compartimos para publicidad conductual entre contextos.`,
      },
    ],
  },
  {
    id: "cookies",
    heading: { en: "Cookies and the service worker", es: "Cookies y el service worker" },
    paragraphs: [
      {
        en: `We use a sign-in cookie (a session JWT, about 12 hours, SameSite=Lax), a locale cookie if you switch between English and Spanish, and a cookie that remembers which company workspace you last opened. Crew Sign can set a device cookie so a signature record can name the device. We do not use advertising cookies.`,
        es: `Usamos una cookie de entrada (un JWT de sesión, unas 12 horas, SameSite=Lax), una cookie de idioma si cambia entre inglés y español, y una cookie que recuerda el espacio de empresa que abrió por última vez. Crew Sign puede poner una cookie del dispositivo para que el registro de la firma nombre el aparato. No usamos cookies de publicidad.`,
      },
      {
        en: `The home-screen install uses a service worker. It caches static program files and an offline notice on the phone. It does not cache sign-in, safety records, incident notes, or passwords. A page that fails to load shows the offline notice. It does not show a saved record.`,
        es: `La instalación en la pantalla de inicio usa un service worker. Guarda en el teléfono archivos estáticos del programa y un aviso de sin conexión. No guarda la entrada, los registros de seguridad, las notas de incidentes ni las contraseñas. Una página que no carga muestra el aviso de sin conexión. No muestra un registro guardado.`,
      },
    ],
  },
  {
    id: "retention",
    heading: { en: "How long we keep it", es: "Cuánto tiempo la conservamos" },
    paragraphs: [
      {
        en: `Sign-in data. When a sign-in is deleted, we replace the name with "Deleted account", replace the email with an address that cannot receive mail, set a new random password hash, end open sessions, delete password-reset links, delete that email's sign-in attempts, and remove the membership. The user row stays because audit, signature, and review rows point at it, and some of those tables cannot be deleted.`,
        es: `Datos de acceso. Cuando se elimina un acceso, reemplazamos el nombre por "Deleted account", reemplazamos el correo por una dirección que no puede recibir correo, ponemos un hash de contraseña nuevo y aleatorio, cerramos las sesiones, borramos los enlaces de restablecimiento, borramos los intentos de entrada de ese correo y quitamos la membresía. La fila del usuario permanece porque filas de auditoría, firma y revisión apuntan a ella, y algunas de esas tablas no se pueden borrar.`,
      },
      {
        en: `Company safety records stay in the workspace. The contractor is the business. ${product} is its service provider. California rules require some of those records to be kept, including the injury and illness prevention program and training records (8 CCR §3203(b)(2) and §3204), and injury and illness logs for five years (8 CCR §14300.33). Crew Sign signature events stay because they are append-only and they document who signed. A lawyer should confirm the period that applies to a given record before a store listing. We do not claim that one number of years covers every row.`,
        es: `Los registros de seguridad de la empresa permanecen en el espacio. El contratista es el negocio. ${product} es su proveedor de servicios. Las reglas de California exigen conservar algunos de esos registros, incluidos el programa de prevención de lesiones y enfermedades y los registros de capacitación (8 CCR §3203(b)(2) y §3204), y los registros de lesiones y enfermedades por cinco años (8 CCR §14300.33). Los eventos de firma de Crew Sign permanecen porque son de solo agregado y documentan quién firmó. Un abogado debe confirmar el plazo que aplica a cada registro antes de una ficha en la tienda. No decimos que un solo número de años cubra cada fila.`,
      },
      {
        en: `Deleting a sign-in does not delete a roster row, an attendance check, or a signature. A matching roster email and phone are cleared. The name on the roster and the name on a past signature stay. A company admin handles roster changes. A worker who wants a roster row corrected can ask the admin, or use the request form on this page.`,
        es: `Eliminar un acceso no borra una fila de la lista, una asistencia ni una firma. Se borran el correo y el teléfono de la lista cuando coinciden con la cuenta. El nombre en la lista y el nombre en una firma anterior permanecen. Un administrador de la empresa maneja los cambios de la lista. Un trabajador que quiere corregir una fila puede pedirlo al administrador o usar el formulario de esta página.`,
      },
    ],
  },
  {
    id: "rights",
    heading: { en: "Your choices and requests", es: "Sus opciones y solicitudes" },
    paragraphs: [
      {
        en: `You can ask to know what we hold, to delete it, to correct it, to opt out of sale or sharing, and to limit how sensitive information is used. We do not sell or share personal information for advertising, so there is no sale to opt out of. Sensitive information (injury and illness notes, precise GPS, the password hash, the PIN hash, and the signature image) is used to keep the record the company created, not to infer characteristics for advertising. We will not charge a different price, or refuse the workspace, because you made a request. We can refuse a deletion when a law listed above requires the record to be kept, and we will say so.`,
        es: `Puede pedir saber qué tenemos, eliminarlo, corregirlo, optar por no vender o compartir, y limitar el uso de información sensible. No vendemos ni compartimos información personal para publicidad, así que no hay una venta de la cual optar por salir. La información sensible (notas de lesión y enfermedad, GPS preciso, el hash de la contraseña, el hash del PIN y la imagen de la firma) se usa para conservar el registro que creó la empresa, no para inferir características para publicidad. No cobraremos un precio distinto ni negaremos el espacio porque usted hizo una solicitud. Podemos negar una eliminación cuando una ley de las de arriba exige conservar el registro, y lo diremos.`,
      },
      {
        en: `California residents can make these requests under the CCPA/CPRA when that law applies. ${product} may not yet meet a CCPA threshold. We still accept the same requests from anyone, because the stores we expect to list on require a policy and a way to delete an account. An authorized agent may submit a request. We may ask for proof that the agent is authorized and that you are the person the request is about.`,
        es: `Los residentes de California pueden hacer estas solicitudes bajo la CCPA/CPRA cuando esa ley aplica. ${product} puede no alcanzar todavía un umbral de la CCPA. Igual aceptamos las mismas solicitudes de cualquier persona, porque las tiendas en las que esperamos aparecer exigen una política y una forma de eliminar la cuenta. Un agente autorizado puede enviar una solicitud. Podemos pedir prueba de que el agente está autorizado y de que usted es la persona de la solicitud.`,
      },
      {
        en: `To correct a company record, ask an admin in that company, or email ${email}. To delete a sign-in you can still open, use Settings after you sign in. To ask without signing in, use the form on this page or email ${email}. We do not tell you whether an email address has an account.`,
        es: `Para corregir un registro de la empresa, pida a un administrador de esa empresa o escriba a ${email}. Para eliminar un acceso que todavía puede abrir, use Ajustes después de entrar. Para pedir sin entrar, use el formulario de esta página o escriba a ${email}. No decimos si una dirección de correo tiene cuenta.`,
      },
    ],
  },
  {
    id: "deletion",
    heading: { en: "Delete a sign-in", es: "Eliminar un acceso" },
    paragraphs: [
      {
        en: `Sign in, open Settings, and choose Delete sign-in. Enter the current password and confirm. If you are the only admin and other people are still in the company, name another admin first. The form is limited to eight wrong passwords in fifteen minutes.`,
        es: `Entre, abra Ajustes y elija Eliminar acceso. Escriba la contraseña actual y confirme. Si usted es el único administrador y otras personas siguen en la empresa, nombre primero a otro administrador. El formulario admite ocho contraseñas incorrectas en quince minutos.`,
      },
      {
        en: `If you are the only member and the workspace has a live Stripe subscription, type ${phrase}. We stop renewal and cancel that subscription at the end of the paid period, then close the workspace and delete the sign-in. You are not charged again after that period. Safety records described above stay. If Stripe does not accept the cancellation, the sign-in is left in place so you can still open Plan & billing. A trial that was never sent to Stripe is closed without that phrase, and it is not charged.`,
        es: `Si usted es el único miembro y el espacio tiene una suscripción activa de Stripe, escriba ${phrase}. Detenemos la renovación y cancelamos esa suscripción al final del periodo pagado, luego cerramos el espacio y eliminamos el acceso. No se cobra de nuevo después de ese periodo. Los registros de seguridad descritos arriba permanecen. Si Stripe no acepta la cancelación, el acceso se deja en su lugar para que todavía pueda abrir Plan y facturación. Una prueba que nunca se envió a Stripe se cierra sin esa frase y no se cobra.`,
      },
      {
        en: `If you cannot sign in, send the form below or email ${email}. Say the email on the account and what you want removed. This is the web address stores can list for account deletion: this page, at #deletion.`,
        es: `Si no puede entrar, envíe el formulario de abajo o escriba a ${email}. Diga el correo de la cuenta y qué quiere que se quite. Esta es la dirección web que las tiendas pueden publicar para la eliminación de la cuenta: esta página, en #deletion.`,
      },
    ],
  },
  {
    id: "contact",
    heading: { en: "Contact and changes", es: "Contacto y cambios" },
    paragraphs: [
      {
        en: `Privacy contact: ${email}. ${product} is not directed at children under 16, and a company should not enter a child's information except as an employment record the employer is allowed to keep. If we change this policy, we will change the effective date on this page. The earlier date was the first publication of this version.`,
        es: `Contacto de privacidad: ${email}. ${product} no está dirigido a menores de 16 años, y una empresa no debe ingresar información de un menor salvo como un registro de empleo que el empleador puede conservar. Si cambiamos esta política, cambiaremos la fecha de vigencia en esta página. La fecha de arriba es la primera publicación de esta versión.`,
      },
    ],
  },
];

export const termsSections: PolicySection[] = [
  {
    id: "service",
    heading: { en: "The service", es: "El servicio" },
    paragraphs: [
      {
        en: `${product}, operated by Rosenex, is software for a company to keep its own safety records and, if it chooses, to track bids. It is not a law firm, not a Cal/OSHA filing service, and not a determination that a company is compliant. Guidance in the product is labeled as guidance. A license number stored in the app is not treated as a valid license.`,
        es: `${product}, operado por Rosenex, es software para que una empresa guarde sus propios registros de seguridad y, si lo elige, siga licitaciones. No es un bufete, no es un servicio de presentación ante Cal/OSHA y no es una determinación de que una empresa cumple. La orientación del producto está marcada como orientación. Un número de licencia guardado en la aplicación no se trata como una licencia válida.`,
      },
    ],
  },
  {
    id: "accounts",
    heading: { en: "Accounts", es: "Cuentas" },
    paragraphs: [
      {
        en: `You need an account to use the workspace. Keep the password to yourself. Do not enter another person's signature or PIN. Company records you type stay available to the roles in that company, including after you delete your own sign-in, as the privacy policy describes. The only admin cannot leave while other people remain. The only member of a billed workspace must confirm ${phrase} so the Stripe subscription can be canceled.`,
        es: `Necesita una cuenta para usar el espacio. Guarde la contraseña para usted. No escriba la firma ni el PIN de otra persona. Los registros de la empresa que usted escribe siguen disponibles para los roles de esa empresa, incluso después de eliminar su propio acceso, como describe la política de privacidad. El único administrador no puede irse mientras otras personas permanezcan. El único miembro de un espacio con cobro debe confirmar ${phrase} para que se cancele la suscripción de Stripe.`,
      },
    ],
  },
  {
    id: "billing",
    heading: { en: "Plans and billing", es: "Planes y facturación" },
    paragraphs: [
      {
        en: `Paid plans are billed by Stripe. A free trial does not require a card until the company checks out. Taxes may apply. Closing a sole-member workspace stops renewal and cancels the Stripe subscription at the end of the paid period. It does not delete safety records the privacy policy says are kept.`,
        es: `Los planes de pago los cobra Stripe. Una prueba gratis no exige tarjeta hasta que la empresa paga. Pueden aplicar impuestos. Cerrar el espacio del único miembro detiene la renovación y cancela la suscripción de Stripe al final del periodo pagado. No borra los registros de seguridad que la política de privacidad dice que se conservan.`,
      },
    ],
  },
  {
    id: "law",
    heading: { en: "Law and contact", es: "Ley y contacto" },
    paragraphs: [
      {
        en: `These terms are governed by the laws of the State of California, without regard to conflict-of-law rules. Questions: ${email}. The privacy policy at /privacy is part of how we handle personal information. These terms are not legal advice.`,
        es: `Estos términos se rigen por las leyes del Estado de California, sin tener en cuenta las reglas de conflicto de leyes. Preguntas: ${email}. La política de privacidad en /privacy es parte de cómo tratamos la información personal. Estos términos no son asesoría legal.`,
      },
    ],
  },
];
