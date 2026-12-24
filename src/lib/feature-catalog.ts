import type { Locale } from "@/lib/i18n";

export type FeatureFaq = { question: string; answer: string };

export type FeaturePageCopy = {
  slug: string;
  title: string;
  description: string;
  lead: string;
  sections: { heading: string; paragraphs: string[] }[];
  faqs: FeatureFaq[];
  shots: { src: string; alt: string }[];
};

export type FeatureCard = {
  slug: string;
  title: string;
  summary: string;
};

const shots = {
  tailgates: [
    { src: "/marketing/tailgates.png", altEn: "Demonstration tailgate list in FieldBrim", altEs: "Lista de charlas de demostración en FieldBrim" },
    { src: "/marketing/phone-tailgates.png", altEn: "Phone view of a demonstration tailgate record", altEs: "Vista de teléfono de un registro de charla de demostración" },
  ],
  iipp: [
    { src: "/marketing/dashboard.png", altEn: "Demonstration dashboard with IIPP status", altEs: "Tablero de demostración con el estado del IIPP" },
    { src: "/marketing/phone-iipp.png", altEn: "Phone view of the demonstration IIPP workspace", altEs: "Vista de teléfono del espacio IIPP de demostración" },
  ],
  inspections: [
    { src: "/marketing/inspections.png", altEn: "Demonstration inspection list", altEs: "Lista de inspecciones de demostración" },
    { src: "/marketing/phone-inspections.png", altEn: "Phone view of a demonstration inspection", altEs: "Vista de teléfono de una inspección de demostración" },
  ],
  training: [
    { src: "/marketing/dashboard.png", altEn: "Demonstration dashboard listing training dates", altEs: "Tablero de demostración con fechas de capacitación" },
    { src: "/marketing/phone-training.png", altEn: "Phone view of demonstration training records", altEs: "Vista de teléfono de registros de capacitación de demostración" },
  ],
  incidents: [
    { src: "/marketing/dashboard.png", altEn: "Demonstration dashboard with open incident counts", altEs: "Tablero de demostración con conteos de incidentes abiertos" },
    { src: "/marketing/phone-incidents.png", altEn: "Phone view of a demonstration incident record", altEs: "Vista de teléfono de un registro de incidente de demostración" },
  ],
  monitoring: [
    { src: "/marketing/dashboard.png", altEn: "Demonstration organization monitoring summary", altEs: "Resumen de monitoreo de organización de demostración" },
    { src: "/marketing/phone-dashboard.png", altEn: "Phone view of the demonstration dashboard", altEs: "Vista de teléfono del tablero de demostración" },
  ],
} as const;

function page(
  locale: Locale,
  slug: string,
  en: Omit<FeaturePageCopy, "slug" | "shots">,
  es: Omit<FeaturePageCopy, "slug" | "shots">,
  shotKey: keyof typeof shots,
): FeaturePageCopy {
  const copy = locale === "es" ? es : en;
  return {
    slug,
    ...copy,
    shots: shots[shotKey].map((shot) => ({ src: shot.src, alt: locale === "es" ? shot.altEs : shot.altEn })),
  };
}

export function featureCards(locale: Locale): FeatureCard[] {
  if (locale === "es") {
    return [
      { slug: "tailgates", title: "Charlas y asistencia", summary: "Registre la charla, quién asistió y el seguimiento, en inglés o español." },
      { slug: "iipp", title: "Espacio de trabajo IIPP", summary: "Mantenga los elementos del IIPP alineados con los encabezados de 8 CCR §3203." },
      { slug: "inspections", title: "Inspecciones y acciones correctivas", summary: "Anote hallazgos, asigne responsables y cierre el trabajo con una nota de evidencia." },
      { slug: "training", title: "Registros de capacitación", summary: "Guarde proveedor, fechas y vencimiento cuando su empresa los ingresa." },
      { slug: "incidents", title: "Incidentes", summary: "Registre lo ocurrido, limite lo que ve un trabajador y conserve las notas de investigación." },
      { slug: "organization-monitoring", title: "Monitoreo para organizaciones", summary: "Un contratista general revisa conteos y estados solo después de que el contratista acepta compartir." },
    ];
  }
  return [
    { slug: "tailgates", title: "Tailgates and attendance", summary: "Record the meeting, who attended, and the follow-up, in English or Spanish." },
    { slug: "iipp", title: "IIPP workspace", summary: "Keep IIPP elements aligned to the headings in 8 CCR §3203." },
    { slug: "inspections", title: "Inspections and corrective actions", summary: "Log findings, assign owners, and close work with an evidence note." },
    { slug: "training", title: "Training records", summary: "Store provider, dates, and expiration when your company enters those dates." },
    { slug: "incidents", title: "Incidents", summary: "Record what happened, limit what a worker can see, and keep investigation notes." },
    { slug: "organization-monitoring", title: "Organization monitoring", summary: "A general contractor reviews counts and statuses only after the contractor accepts a share." },
  ];
}

export function featurePage(locale: Locale, slug: string): FeaturePageCopy | null {
  const pages: Record<string, FeaturePageCopy> = {
    tailgates: page(
      locale,
      "tailgates",
      {
        title: "Tailgate meetings and attendance records",
        description: "Record California construction tailgate meetings, attendance, and follow-up in FieldBrim. English and Spanish. Not a Cal/OSHA filing.",
        lead: "A tailgate is useful only if the record shows what was discussed, who was there, and what still needs follow-up. FieldBrim keeps that meeting record with the project, in English or Spanish.",
        sections: [
          {
            heading: "What the tailgate record holds",
            paragraphs: [
              "A safety manager or admin creates a meeting on a project, names the leader, and writes the discussion points, hazards, questions from the crew, and follow-up. The meeting stays with that jobsite record. Workers can acknowledge their own attendance when their employee email matches the sign-in. The acknowledgment is a company record of attendance. It is not a notarized, sworn, or certified signature.",
              "California construction employers are expected to hold toolbox or tailgate meetings and to keep the program they actually use. FieldBrim stores the meeting your company ran. It does not decide that the meeting satisfied 8 CCR §1509 or §1510, and it does not file anything with Cal/OSHA. A qualified person at the company still decides whether the meeting met the employer's duty.",
              "The printable meeting view is for the company file. The footer states that the page is not a Cal/OSHA filing. Demonstration companies are marked as demonstration data so a sample record is not mistaken for a live job.",
            ],
          },
          {
            heading: "English and Spanish on the same meeting",
            paragraphs: [
              "The public site and the signed-in workspace can be used in English or Spanish. A crew that works in Spanish can read the meeting and the attendance screens in Spanish. The language choice on the current site is stored in a cookie, and Spanish marketing pages are also available at /es addresses so a Spanish page can be opened and shared without changing a cookie first.",
              "FieldBrim does not translate a meeting for you and does not certify that a translation is complete. The person leading the meeting still writes the discussion the crew actually heard.",
            ],
          },
          {
            heading: "Crew Sign on plans that include it",
            paragraphs: [
              "On plans that include Crew Sign, an admin can enroll a worker. The worker reads the versioned consent, agrees, draws a signature, types a printed name, and sets a PIN. Later, that worker can sign as themselves. Signature events are stored so a later edit does not erase the earlier event. A paper sheet remains available.",
              "Crew Sign is a company signature record. It is not a claim that the signature is a sworn statement, and FieldBrim does not send email or SMS when someone signs. Plans and limits are listed on the pricing page.",
            ],
          },
          {
            heading: "How a contractor uses this on a job",
            paragraphs: [
              "Open the project, add the tailgate, run the meeting, and mark attendance. If follow-up is required, write it on the meeting so the next person can see it. Admins can print the record for the job file. Organization monitoring, when a contractor accepts a share, can show meeting counts. It does not show the meeting narrative to the other company.",
              "FieldBrim does not replace the competent person on site, and it does not score the meeting as compliant or noncompliant. The employer remains responsible for the safety program.",
              "A contractor who later needs to show the meeting can print the record or include it in an evidence packet. The packet is a company list of records, not a filing and not a certification. Keep the original discussion specific to the job: the task, the hazards the crew actually faced, and the follow-up that still belongs to a named person.",
            ],
          },
        ],
        faqs: [
          { question: "Does FieldBrim file tailgate records with Cal/OSHA?", answer: "No. The meeting stays in the company workspace. FieldBrim does not file with an agency." },
          { question: "Can the meeting be recorded in Spanish?", answer: "Yes. The workspace can be used in Spanish, and the person leading the meeting writes the discussion the crew heard." },
          { question: "Is a checkbox the same as a sworn signature?", answer: "No. A checkbox acknowledgment is a company attendance record. It is not a notarized or sworn signature." },
        ],
      },
      {
        title: "Charlas de seguridad y registros de asistencia",
        description: "Registre charlas de construcción en California, la asistencia y el seguimiento en FieldBrim. Inglés y español. No es una presentación ante Cal/OSHA.",
        lead: "Una charla sirve cuando el registro muestra qué se habló, quién estuvo y qué falta. FieldBrim guarda esa reunión con el proyecto, en inglés o español.",
        sections: [
          {
            heading: "Qué guarda el registro de la charla",
            paragraphs: [
              "Un gerente de seguridad o administrador crea la reunión en un proyecto, nombra a quien la dirige y escribe los puntos, los peligros, las preguntas de la cuadrilla y el seguimiento. El trabajador puede confirmar su propia asistencia cuando el correo del empleado coincide con el acceso. Esa confirmación es un registro de asistencia de la empresa. No es una firma notariada, jurada ni certificada.",
              "FieldBrim guarda la reunión que su empresa realizó. No decide que la reunión cumplió 8 CCR §1509 o §1510, y no presenta nada ante Cal/OSHA. Una persona calificada de la empresa sigue decidiendo si se cumplió el deber del empleador.",
              "La vista para imprimir es para el archivo de la empresa. El pie indica que la página no es una presentación ante Cal/OSHA.",
            ],
          },
          {
            heading: "Inglés y español en la misma reunión",
            paragraphs: [
              "El sitio público y el espacio con sesión iniciada se pueden usar en inglés o español. La elección actual se guarda en una cookie, y las páginas de marketing en español también están en direcciones /es para poder abrirlas y compartirlas.",
              "FieldBrim no traduce la reunión por usted ni certifica que una traducción esté completa. Quien dirige la charla escribe lo que la cuadrilla escuchó.",
            ],
          },
          {
            heading: "Crew Sign en los planes que lo incluyen",
            paragraphs: [
              "En los planes que incluyen Crew Sign, un administrador puede inscribir a un trabajador. El trabajador lee el consentimiento, acepta, dibuja una firma, escribe su nombre y crea un PIN. Los eventos de firma se guardan para que un cambio posterior no borre el evento anterior. Siempre hay una hoja de papel.",
              "Crew Sign es un registro de firma de la empresa. No es una declaración jurada, y FieldBrim no envía correo ni SMS cuando alguien firma.",
            ],
          },
          {
            heading: "Cómo lo usa un contratista en la obra",
            paragraphs: [
              "Abra el proyecto, agregue la charla, realice la reunión y marque la asistencia. Si hace falta seguimiento, escríbalo en la reunión. El monitoreo de una organización, cuando el contratista acepta compartir, puede mostrar conteos. No muestra la narrativa de la reunión a la otra empresa.",
              "FieldBrim no sustituye a la persona competente en el sitio ni califica la reunión como cumplidora. El empleador sigue siendo responsable del programa de seguridad.",
            ],
          },
        ],
        faqs: [
          { question: "¿FieldBrim presenta las charlas ante Cal/OSHA?", answer: "No. La reunión permanece en el espacio de la empresa. FieldBrim no presenta nada ante una agencia." },
          { question: "¿Se puede registrar la reunión en español?", answer: "Sí. El espacio se puede usar en español, y quien dirige la charla escribe lo que escuchó la cuadrilla." },
          { question: "¿Una casilla es lo mismo que una firma jurada?", answer: "No. La confirmación es un registro de asistencia de la empresa. No es una firma notariada ni jurada." },
        ],
      },
      "tailgates",
    ),
    iipp: page(
      locale,
      "iipp",
      {
        title: "IIPP workspace for 8 CCR 3203 headings",
        description: "Keep a California IIPP workspace mapped to 8 CCR §3203 headings. FieldBrim stores the program your company writes. It is not a legal determination.",
        lead: "An Injury and Illness Prevention Program is a written company program, not a score. FieldBrim gives the company a workspace for the IIPP elements, revisions, and the person who administers the program.",
        sections: [
          {
            heading: "Elements tied to the DIR headings",
            paragraphs: [
              "The IIPP workspace is mapped to the headings in the DIR convenience copy of 8 CCR §3203. An admin or safety manager can name the program administrator, record the annual review date, and write each element the company actually uses. The catalog link points at the official source. DIR says those convenience copies are not warranted current, so a person still checks the current text.",
              "A revision can be published for the company. The workspace shows whether the live text differs from a later draft. Print views are for the company file. They are not a Cal/OSHA filing and they are not a certification that the program is complete.",
              "FieldBrim does not write the IIPP for the employer and does not decide that the program meets §3203. Guidance in the app is labeled as guidance. A qualified safety professional still reviews the program before anyone relies on it.",
            ],
          },
          {
            heading: "What stays with the company",
            paragraphs: [
              "The IIPP belongs to the company workspace. Another company does not receive the written program through organization monitoring. A monitoring share, when accepted, can include counts and statuses. It does not hand over the IIPP narrative.",
              "Heat illness procedures can be stored as a company or project heat plan, with water, shade, high-heat, and emergency notes. FieldBrim does not check the weather and does not decide that a heat plan is adequate. The heat page cites 8 CCR §3395 as a starting reference, not as a determination.",
            ],
          },
          {
            heading: "How this helps a California contractor",
            paragraphs: [
              "A small contractor can keep the written program next to tailgates, training, inspections, and incidents instead of in a folder that nobody opens. A general contractor who later asks for a safety summary still needs the contractor's consent. FieldBrim does not invent a compliance grade for the IIPP.",
              "If a section of Title 8 has not been reviewed in the catalog, the product says so. The IIPP workspace does not fill those gaps with guessed ordinance text.",
              "A practical weekly use is simple: open the IIPP workspace, confirm the administrator and review date are current, and update the element that changed after a new project, a new piece of equipment, or a new crew. Then keep the tailgate, training, and inspection records that show the program is being used. FieldBrim stores those records. A person still decides whether the written program matches the work.",
              "Subcontractors can keep their own IIPP in their own workspace. A hiring organization does not receive that written program through monitoring. If a bid or a site orientation asks for the program, the contractor still chooses what to send. FieldBrim does not auto-submit an IIPP to an owner, a city, or Cal/OSHA. The workspace is a place to keep the written program current, not a substitute for the annual review a person still has to perform. Print the program when a job file needs a paper copy, and keep the live revision in the workspace so the next editor starts from the current text.",
            ],
          },
        ],
        faqs: [
          { question: "Does FieldBrim certify that our IIPP is compliant?", answer: "No. The workspace stores the program the company writes. It does not give a compliance score or a legal determination." },
          { question: "Which regulation is the workspace mapped to?", answer: "The elements follow the headings in the DIR convenience copy of 8 CCR §3203. A person still checks the current official text." },
          { question: "Can a general contractor read our IIPP through monitoring?", answer: "No. Monitoring shows counts and statuses after consent. It does not hand over the written program." },
        ],
      },
      {
        title: "Espacio de trabajo IIPP para los encabezados de 8 CCR 3203",
        description: "Mantenga un espacio IIPP de California alineado con 8 CCR §3203. FieldBrim guarda el programa que escribe su empresa. No es una determinación legal.",
        lead: "Un Programa de Prevención de Lesiones y Enfermedades es un programa escrito de la empresa, no una puntuación. FieldBrim da un espacio para los elementos, las revisiones y la persona que administra el programa.",
        sections: [
          {
            heading: "Elementos ligados a los encabezados del DIR",
            paragraphs: [
              "El espacio IIPP sigue los encabezados de la copia de conveniencia del DIR de 8 CCR §3203. Un administrador o gerente de seguridad puede nombrar al administrador del programa, registrar la fecha de revisión anual y escribir cada elemento que la empresa usa. El enlace del catálogo apunta a la fuente oficial. El DIR indica que esas copias no están garantizadas como vigentes.",
              "Se puede publicar una revisión para la empresa. Las vistas para imprimir son para el archivo de la empresa. No son una presentación ante Cal/OSHA ni una certificación de que el programa esté completo.",
              "FieldBrim no escribe el IIPP por el empleador ni decide que el programa cumple §3203. Un profesional de seguridad calificado sigue revisando el programa.",
            ],
          },
          {
            heading: "Lo que permanece en la empresa",
            paragraphs: [
              "El IIPP pertenece al espacio de la empresa. Otra empresa no recibe el programa escrito mediante el monitoreo. Un permiso de monitoreo, cuando se acepta, puede incluir conteos y estados. No entrega la narrativa del IIPP.",
              "Los procedimientos de calor se pueden guardar como un plan de la empresa o del proyecto. FieldBrim no consulta el clima ni decide que el plan sea adecuado. La página de calor cita 8 CCR §3395 como referencia inicial.",
            ],
          },
          {
            heading: "Cómo ayuda a un contratista de California",
            paragraphs: [
              "Un contratista pequeño puede guardar el programa escrito junto a las charlas, la capacitación, las inspecciones y los incidentes. Un contratista general que pida un resumen todavía necesita el consentimiento del contratista. FieldBrim no inventa una calificación de cumplimiento para el IIPP.",
              "Si una sección del Título 8 no se ha revisado en el catálogo, el producto lo dice. El espacio IIPP no llena esos vacíos con texto inventado.",
            ],
          },
        ],
        faqs: [
          { question: "¿FieldBrim certifica que nuestro IIPP cumple?", answer: "No. El espacio guarda el programa que escribe la empresa. No da una puntuación de cumplimiento ni una determinación legal." },
          { question: "¿A qué reglamento se alinea el espacio?", answer: "Los elementos siguen los encabezados de la copia de conveniencia del DIR de 8 CCR §3203. Una persona sigue revisando el texto oficial vigente." },
          { question: "¿Un contratista general puede leer nuestro IIPP mediante el monitoreo?", answer: "No. El monitoreo muestra conteos y estados después del consentimiento. No entrega el programa escrito." },
        ],
      },
      "iipp",
    ),
    inspections: page(
      locale,
      "inspections",
      {
        title: "Jobsite inspections and corrective actions",
        description: "Record construction inspections, findings, photos, and corrective actions in FieldBrim. Closing an action needs an evidence note. No compliance score.",
        lead: "An inspection is useful when the finding, the person responsible, and the closeout note stay together. FieldBrim keeps that chain on the project record.",
        sections: [
          {
            heading: "From the walkthrough to the finding",
            paragraphs: [
              "An admin or safety manager records the inspection time, inspector, location, category, and summary. Findings can include severity, immediate action, the responsible person, and a due date the company sets. Photos can be attached as company files. A photo is evidence the company stored. It is not an agency finding.",
              "Workers do not create inspections. They can still see the field pages their role allows. Another company's inspection is not visible. A missing record and another company's record both look like not found.",
              "The printable inspection view lists findings and corrective actions for the job file. The footer states that the page is not a Cal/OSHA filing.",
            ],
          },
          {
            heading: "Corrective actions stay open until someone closes them",
            paragraphs: [
              "A finding can open a corrective action and a task. Closing the action requires an evidence or completion note. The dashboard counts unfinished work. Those counts are not a pass or fail mark and they are not a compliance score.",
              "The company decides the due date. FieldBrim does not invent a regulatory deadline that was not entered, and it does not notify an agency when an action is late.",
            ],
          },
          {
            heading: "What this page does not claim",
            paragraphs: [
              "FieldBrim does not advertise a camera-first hazard workflow beyond storing inspection photos the company uploads. It does not score a jobsite. It does not replace the competent person who walks the site.",
              "Use the inspection record to show what was seen, who owned the fix, and what evidence closed it. That is the job of this feature.",
              "On a typical California job, the safety manager walks the site, records the inspection, and writes each finding in plain language: what was seen, where it was, and what immediate action was taken. The responsible person gets a due date the company chose. When the correction is done, the closeout note says what evidence was checked. That note is required so an action cannot be marked complete with an empty closeout.",
              "Photos help the next person see the same condition. They stay in the company file store, with the current 8 MB limit per file. FieldBrim does not send those photos to an agency and does not treat a photo as proof that a citation was avoided. The inspection list on the project is a working list of records, not a grade.",
              "If a general contractor later monitors the subcontractor with consent, the organization sees counts of open actions. It does not receive the finding narrative or the photos. That keeps the contractor's job file inside the contractor workspace unless the contractor chooses another way to share it. Repeat the same inspection pattern on the next walk: record what changed, keep unfinished actions visible, and close only with a note a later reviewer can understand. The inspection list is a working queue for the company. It is not a ranking of crews and it is not a substitute for the competent person who decides whether the site is safe to continue. Keep the printed inspection with the job file when a paper copy is required on site. The same record can later be linked from an evidence packet if the company needs one organized list.",
            ],
          },
        ],
        faqs: [
          { question: "Can a worker create an inspection?", answer: "No. Admins and safety managers create inspections. Workers see the field pages for their role." },
          { question: "What is required to close a corrective action?", answer: "An evidence or completion note. The action stays in the company history." },
          { question: "Do open findings create a compliance score?", answer: "No. Counts are unfinished work, not a legal result." },
        ],
      },
      {
        title: "Inspecciones de obra y acciones correctivas",
        description: "Registre inspecciones de construcción, hallazgos, fotos y acciones correctivas en FieldBrim. Cerrar una acción requiere una nota de evidencia. Sin puntuación de cumplimiento.",
        lead: "Una inspección sirve cuando el hallazgo, la persona responsable y la nota de cierre permanecen juntos. FieldBrim guarda esa cadena en el registro del proyecto.",
        sections: [
          {
            heading: "Del recorrido al hallazgo",
            paragraphs: [
              "Un administrador o gerente de seguridad registra la hora, el inspector, el lugar, la categoría y el resumen. Los hallazgos pueden incluir severidad, acción inmediata, persona responsable y una fecha límite que fija la empresa. Las fotos se pueden adjuntar como archivos de la empresa. Una foto es evidencia que la empresa guardó. No es un hallazgo de una agencia.",
              "Los trabajadores no crean inspecciones. Otra empresa no ve la inspección. Un registro inexistente y el de otra empresa se ven igual: no encontrado.",
              "La vista para imprimir lista hallazgos y acciones correctivas. El pie indica que no es una presentación ante Cal/OSHA.",
            ],
          },
          {
            heading: "Las acciones correctivas siguen abiertas hasta que alguien las cierra",
            paragraphs: [
              "Un hallazgo puede abrir una acción correctiva y una tarea. Cerrar la acción requiere una nota de evidencia o de término. El tablero cuenta el trabajo pendiente. Esos conteos no son una marca de aprobado y no son una puntuación de cumplimiento.",
              "La empresa decide la fecha límite. FieldBrim no inventa un plazo reglamentario que no se ingresó.",
            ],
          },
          {
            heading: "Lo que esta página no afirma",
            paragraphs: [
              "FieldBrim no califica la obra. No sustituye a la persona competente que recorre el sitio. El registro sirve para mostrar qué se vio, quién debía corregirlo y qué evidencia lo cerró.",
            ],
          },
        ],
        faqs: [
          { question: "¿Un trabajador puede crear una inspección?", answer: "No. Los administradores y gerentes de seguridad crean inspecciones. Los trabajadores ven las páginas de campo de su rol." },
          { question: "¿Qué se necesita para cerrar una acción correctiva?", answer: "Una nota de evidencia o de término. La acción permanece en el historial de la empresa." },
          { question: "¿Los hallazgos abiertos crean una puntuación de cumplimiento?", answer: "No. Los conteos son trabajo pendiente, no un resultado legal." },
        ],
      },
      "inspections",
    ),
    training: page(
      locale,
      "training",
      {
        title: "Employee training records",
        description: "Store construction training records with provider, completion date, and expiration when entered. FieldBrim does not certify a credential.",
        lead: "Training records help a contractor show what was entered for each worker. FieldBrim stores the provider, dates, and evidence note. A blank expiration means no expiration was entered.",
        sections: [
          {
            heading: "What a training record stores",
            paragraphs: [
              "An admin or safety manager adds a training record for an employee: title, provider, completion date, optional expiration, and an evidence note. The worker can see their own records according to role rules. Another company cannot open those records.",
              "If no expiration date is entered, FieldBrim does not invent one. The project page can list training records whose stored expiration is within 30 days. That list is a date reminder for the company. It is not a determination that a credential is valid, and it is not an automatic certification alert service.",
              "A stored training title is not proof that a course was approved by an agency. The company keeps the evidence it chooses to attach.",
            ],
          },
          {
            heading: "How training sits next to the rest of the safety file",
            paragraphs: [
              "Training sits with the employee and can be seen from the company workspace alongside tailgates, inspections, and incidents. Organization monitoring, after consent, can show training counts. It does not send the underlying certificates to the other company.",
              "FieldBrim does not look up a training provider and does not mark a worker as qualified because a record exists. The employer still decides who may perform a task.",
            ],
          },
          {
            heading: "Limits to keep in view",
            paragraphs: [
              "This page describes records the product stores today. It does not claim automatic expiration emails, a Procore sync, or a verified license lookup. Those are outside the current public feature set.",
              "Use training records to keep the company file complete enough for a later review by a person. FieldBrim does not replace that review.",
              "A useful record names the worker, the course or topic, the provider, and the date the company says the training was completed. If the company has a card, a sign-in sheet, or a provider letter, the evidence note can say where that file lives. FieldBrim does not decide that the course met a Cal/OSHA training duty. The employer and a qualified person still make that call.",
              "When a stored expiration date is within 30 days, the project page can list that record so someone at the company can follow up. That list is not an automatic email or text alert, and it is not a certification that the worker is current. If the date was never entered, the record does not appear as expiring. Blank stays blank.",
              "Training records stay with the contractor. Organization monitoring, after consent, can show counts. It does not export the certificates. A general contractor who needs a specific card still asks the contractor. FieldBrim does not look up a provider database and does not mark a license valid because a number was typed into another screen. Keep one record per worker and topic so the company file can be reviewed later without reconstructing the history from memory. If a worker leaves the company, archive the person according to the company process and keep the training history the employer still needs. Review the 30-day list before a new project starts so missing dates are a company follow-up, not a surprise. The training page is a company file, not a public directory of workers.",
            ],
          },
        ],
        faqs: [
          { question: "What if we leave the expiration date blank?", answer: "Blank means no expiration was entered. FieldBrim does not invent a date." },
          { question: "Does a stored record prove the credential is valid?", answer: "No. The record stores what the company entered. It is not an agency verification." },
          { question: "Can a general contractor download our certificates through monitoring?", answer: "No. Monitoring shows counts and statuses after consent, not the underlying files." },
        ],
      },
      {
        title: "Registros de capacitación del personal",
        description: "Guarde registros de capacitación con proveedor, fecha y vencimiento cuando se ingresa. FieldBrim no certifica una credencial.",
        lead: "Los registros de capacitación ayudan a mostrar lo que se ingresó para cada trabajador. FieldBrim guarda el proveedor, las fechas y la nota de evidencia. Un vencimiento en blanco significa que no se ingresó una fecha.",
        sections: [
          {
            heading: "Qué guarda un registro de capacitación",
            paragraphs: [
              "Un administrador o gerente de seguridad agrega el título, el proveedor, la fecha de término, el vencimiento opcional y una nota de evidencia. Otra empresa no puede abrir esos registros.",
              "Si no se ingresa vencimiento, FieldBrim no inventa uno. La página del proyecto puede listar registros cuyo vencimiento guardado cae dentro de 30 días. Esa lista es un recordatorio de fechas para la empresa. No determina que una credencial sea válida.",
              "Un título guardado no prueba que un curso haya sido aprobado por una agencia.",
            ],
          },
          {
            heading: "Cómo se ubica junto al resto del archivo",
            paragraphs: [
              "La capacitación permanece con el empleado, junto a charlas, inspecciones e incidentes. El monitoreo, después del consentimiento, puede mostrar conteos. No envía los certificados a la otra empresa.",
              "FieldBrim no consulta a un proveedor ni marca a un trabajador como calificado porque exista un registro. El empleador sigue decidiendo quién puede hacer una tarea.",
            ],
          },
          {
            heading: "Límites que hay que tener presentes",
            paragraphs: [
              "Esta página describe registros que el producto guarda hoy. No afirma correos automáticos de vencimiento, una sincronización con Procore ni una consulta verificada de licencias.",
              "Use los registros para que el archivo de la empresa esté listo para una revisión posterior por una persona.",
            ],
          },
        ],
        faqs: [
          { question: "¿Qué pasa si dejamos el vencimiento en blanco?", answer: "En blanco significa que no se ingresó un vencimiento. FieldBrim no inventa una fecha." },
          { question: "¿Un registro guardado prueba que la credencial es válida?", answer: "No. El registro guarda lo que ingresó la empresa. No es una verificación de una agencia." },
          { question: "¿Un contratista general puede descargar nuestros certificados mediante el monitoreo?", answer: "No. El monitoreo muestra conteos y estados después del consentimiento, no los archivos." },
        ],
      },
      "training",
    ),
    incidents: page(
      locale,
      "incidents",
      {
        title: "Incident records for the company file",
        description: "Record construction incidents in FieldBrim. Workers see their own reports. Investigation notes stay with admins and safety managers. Not an agency filing.",
        lead: "When something happens on site, the company needs a record of what was reported, who can see it, and what investigation notes were added later.",
        sections: [
          {
            heading: "Who can see an incident",
            paragraphs: [
              "A worker can report an incident. Workers see only their own reports. Admins and safety managers can review company incidents and add investigation notes. Those notes stay hidden from workers. Another company does not receive the narrative.",
              "An optional location point can be saved if the person chooses to share it once. FieldBrim does not track a phone in the background. Camera and microphone stay blocked by the site permission policy.",
              "Closing an incident requires an investigation or closeout note. The printable view is for the company file and states that it is not a Cal/OSHA filing.",
            ],
          },
          {
            heading: "Serious incidents still belong to the employer's emergency plan",
            paragraphs: [
              "If someone may be in imminent danger, follow the site emergency plan and contact emergency services. Do not rely on this application as the response. FieldBrim does not notify Cal/OSHA, and it does not decide whether an injury is serious under 8 CCR §342.",
              "The company can keep the internal record next to inspections and corrective actions. A later evidence packet can point at the incident. A packet is an organizational record, not a filing.",
            ],
          },
          {
            heading: "What organization monitoring shows",
            paragraphs: [
              "After a contractor accepts a share, an organization can see incident counts by type for a stated window. The narrative and files stay with the contractor. FieldBrim does not score the contractor from those counts.",
              "A complete company record usually includes when it happened, what was reported, who reported it, and what the company did next. Investigation notes belong to admins and safety managers so a worker does not see another person's medical or disciplinary detail. FieldBrim does not decide OSHA recordability and does not prepare a Log 300 entry as a filing.",
              "If the reporter chooses to attach a one-time location point, that point is stored with the record. The phone is not tracked afterward. Photos or files can be kept in the company library under the same tenant rules as other documents. Another company cannot open those files through the app.",
              "Use the incident record for the company file and for a later evidence packet. Do not use FieldBrim as the emergency response, and do not treat a closed incident as proof that a legal duty was met. The employer remains responsible for reporting, medical care, and the investigation the law requires. Write the report in the language the company will actually review, and keep investigation notes with the people whose role allows them to see those notes. A near miss belongs in the same company file when the company chooses to record it. FieldBrim stores what was entered. It does not decide whether the event was recordable, reportable, or preventable. Those judgments stay with the employer and a qualified reviewer who can read the full facts. Print the incident when the job file needs a paper copy, and keep the investigation note with the people who are allowed to see it. If a worker reported the event, that worker still sees only their own report after the investigation starts. That role limit is part of the product, not an optional setting. Keep the report factual and complete.",
            ],
          },
        ],
        faqs: [
          { question: "Can a worker read another worker's incident?", answer: "No. Workers see only their own reports." },
          { question: "Does FieldBrim report a serious injury to Cal/OSHA?", answer: "No. The employer remains responsible for any required report. FieldBrim does not file with an agency." },
          { question: "Does monitoring show the incident narrative?", answer: "No. After consent, monitoring can show type counts. The narrative stays with the contractor." },
        ],
      },
      {
        title: "Registros de incidentes para el archivo de la empresa",
        description: "Registre incidentes de construcción en FieldBrim. Los trabajadores ven sus propios reportes. Las notas de investigación quedan con administradores y gerentes de seguridad.",
        lead: "Cuando ocurre algo en la obra, la empresa necesita un registro de lo reportado, quién puede verlo y qué notas de investigación se agregaron después.",
        sections: [
          {
            heading: "Quién puede ver un incidente",
            paragraphs: [
              "Un trabajador puede reportar un incidente. Los trabajadores ven solo sus propios reportes. Los administradores y gerentes de seguridad pueden revisar los incidentes de la empresa y agregar notas de investigación. Esas notas permanecen ocultas para los trabajadores.",
              "Se puede guardar un punto de ubicación si la persona elige compartirlo una vez. FieldBrim no rastrea el teléfono en segundo plano.",
              "Cerrar un incidente requiere una nota de investigación o de cierre. La vista para imprimir es para el archivo de la empresa y no es una presentación ante Cal/OSHA.",
            ],
          },
          {
            heading: "Los incidentes graves siguen el plan de emergencia del empleador",
            paragraphs: [
              "Si alguien puede estar en peligro inminente, siga el plan de emergencia y contacte a los servicios de emergencia. No dependa de esta aplicación como respuesta. FieldBrim no notifica a Cal/OSHA ni decide si una lesión es grave según 8 CCR §342.",
              "Un paquete de evidencia puede apuntar al incidente. Un paquete es un registro de la organización, no una presentación.",
            ],
          },
          {
            heading: "Qué muestra el monitoreo de una organización",
            paragraphs: [
              "Cuando el contratista acepta compartir, una organización puede ver conteos de incidentes por tipo. La narrativa y los archivos permanecen con el contratista. FieldBrim no califica al contratista con esos conteos.",
            ],
          },
        ],
        faqs: [
          { question: "¿Un trabajador puede leer el incidente de otro trabajador?", answer: "No. Los trabajadores ven solo sus propios reportes." },
          { question: "¿FieldBrim reporta una lesión grave a Cal/OSHA?", answer: "No. El empleador sigue siendo responsable de cualquier reporte requerido. FieldBrim no presenta nada ante una agencia." },
          { question: "¿El monitoreo muestra la narrativa del incidente?", answer: "No. Después del consentimiento, el monitoreo puede mostrar conteos por tipo. La narrativa permanece con el contratista." },
        ],
      },
      "incidents",
    ),
    "organization-monitoring": page(
      locale,
      "organization-monitoring",
      {
        title: "Consent-based monitoring for general contractors",
        description: "General contractors, owners, and consultants can review a consent-based FieldBrim safety summary: counts and statuses only. No compliance score.",
        lead: "A general contractor often needs to know whether a subcontractor is keeping safety records. FieldBrim shows a summary only after the contractor accepts the share.",
        sections: [
          {
            heading: "Consent comes first",
            paragraphs: [
              "An organization account can request a share. The contractor admin accepts or declines. Until the share is active, the organization does not receive the summary. The contractor can revoke the share later. FieldBrim does not treat a typed license number as a verified CSLB or DIR license.",
              "The summary is counts and statuses: open corrective actions, training dates the contractor stored, incident counts by type, and similar rollups. It is not a copy of the contractor's narratives, photos, or IIPP text.",
            ],
          },
          {
            heading: "No compliance score",
            paragraphs: [
              "FieldBrim does not mark a subcontractor compliant or noncompliant. There is no numeric grade. The organization still has to read the summary and decide what to ask the contractor. The contractor remains responsible for its own safety program.",
              "This is deliberate. A score would imply a legal result the software cannot make. The product shows records and counts so people can follow up.",
            ],
          },
          {
            heading: "Who this is for",
            paragraphs: [
              "Organization plans are for general contractors, owners, and consultants who monitor contractor safety with consent. Contractor plans are for the company that employs the crew and keeps the records. Pricing is public. A 14-day trial does not require a card.",
              "FieldBrim does not currently offer a Procore integration. Monitoring happens inside FieldBrim after consent. Do not treat this page as a promise of a third-party connector.",
              "A general contractor using organization monitoring can see which invited contractors have an active share, then open the summary for counts and statuses. The summary is meant for follow-up questions: which contractor still has open corrective actions, which stored training dates are coming due, and how many incidents of each type were recorded. It is not a ranking of subcontractors.",
              "The contractor keeps control. Accepting a share does not give the organization the right to edit the contractor's records. Revoking the share stops the summary. FieldBrim does not verify a CSLB license, a DIR registration, or an EMR. Those values, when stored, are company-entered figures. A stored number is not proof that a license is valid.",
              "This page is for California contractors and the organizations that hire them. It does not claim nationwide ordinance coverage, a native App Store app, or a paid listing on a review site. Start with a demo or a 14-day trial, and keep the safety decisions with the people who run the job. Ask for the records you need, read the counts in context, and leave the compliance judgment with the contractor and a qualified reviewer. Organization Standard and Organization Enterprise differ by monitoring limits and audit export, which are listed on the pricing page. Those plan limits are product limits, not a statement that a contractor is safe or unsafe. Use the summary to decide whom to call, then let the contractor produce the underlying records if a closer review is needed. Consent, counts, and a named follow-up are the whole monitoring model. FieldBrim will not invent a green or red status to make the summary look simpler than the records behind it. Read the counts, then ask the contractor for the underlying records if a closer review is needed.",
            ],
          },
        ],
        faqs: [
          { question: "Can a general contractor see a subcontractor's records without consent?", answer: "No. The contractor must accept the share. The contractor can revoke it later." },
          { question: "Does monitoring include a compliance score?", answer: "No. The summary is counts and statuses only." },
          { question: "Does FieldBrim verify a CSLB or DIR number?", answer: "No. A stored number is not proof that a license or registration is valid." },
        ],
      },
      {
        title: "Monitoreo con consentimiento para contratistas generales",
        description: "Contratistas generales, propietarios y consultores pueden revisar un resumen de seguridad de FieldBrim con consentimiento: solo conteos y estados. Sin puntuación de cumplimiento.",
        lead: "Un contratista general a menudo necesita saber si un subcontratista lleva registros de seguridad. FieldBrim muestra un resumen solo después de que el contratista acepta compartir.",
        sections: [
          {
            heading: "Primero el consentimiento",
            paragraphs: [
              "Una cuenta de organización puede pedir un permiso. El administrador del contratista acepta o rechaza. Hasta que el permiso esté activo, la organización no recibe el resumen. El contratista puede revocarlo después. FieldBrim no trata un número de licencia escrito como una licencia CSLB o DIR verificada.",
              "El resumen es de conteos y estados. No es una copia de las narrativas, fotos o texto del IIPP del contratista.",
            ],
          },
          {
            heading: "Sin puntuación de cumplimiento",
            paragraphs: [
              "FieldBrim no marca a un subcontratista como cumplidor o no cumplidor. No hay una calificación numérica. La organización todavía tiene que leer el resumen y decidir qué preguntar. El contratista sigue siendo responsable de su programa.",
              "Una puntuación implicaría un resultado legal que el software no puede dar. El producto muestra registros y conteos para que las personas den seguimiento.",
            ],
          },
          {
            heading: "Para quién es",
            paragraphs: [
              "Los planes de organización son para contratistas generales, propietarios y consultores. Los planes de contratista son para la empresa que emplea a la cuadrilla. Los precios son públicos. La prueba de 14 días no pide tarjeta.",
              "FieldBrim no ofrece hoy una integración con Procore. El monitoreo ocurre dentro de FieldBrim después del consentimiento.",
            ],
          },
        ],
        faqs: [
          { question: "¿Un contratista general puede ver los registros de un subcontratista sin consentimiento?", answer: "No. El contratista debe aceptar el permiso. Puede revocarlo después." },
          { question: "¿El monitoreo incluye una puntuación de cumplimiento?", answer: "No. El resumen es solo de conteos y estados." },
          { question: "¿FieldBrim verifica un número de CSLB o DIR?", answer: "No. Un número guardado no prueba que una licencia o registro sea válido." },
        ],
      },
      "monitoring",
    ),
  };
  return pages[slug] ?? null;
}

export const FEATURE_SLUGS = [
  "tailgates",
  "iipp",
  "inspections",
  "training",
  "incidents",
  "organization-monitoring",
] as const;
