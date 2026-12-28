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
    { file: "tailgates.png", altEn: "FieldBrim tailgate record with attendance", altEs: "Registro de charla de FieldBrim con asistencia" },
    { file: "phone-tailgates.png", altEn: "Phone view of a FieldBrim tailgate attendance record", altEs: "Vista de teléfono de un registro de asistencia a una charla" },
  ],
  iipp: [
    { file: "iipp.png", altEn: "FieldBrim IIPP workspace mapped to 8 CCR 3203 headings", altEs: "Espacio IIPP de FieldBrim alineado con los encabezados de 8 CCR 3203" },
    { file: "phone-iipp.png", altEn: "Phone view of the FieldBrim IIPP workspace", altEs: "Vista de teléfono del espacio IIPP de FieldBrim" },
  ],
  inspections: [
    { file: "inspections.png", altEn: "FieldBrim jobsite inspection with field prompts", altEs: "Inspección de obra en FieldBrim con indicaciones de campo" },
    { file: "phone-inspections.png", altEn: "Phone view of a FieldBrim inspection", altEs: "Vista de teléfono de una inspección en FieldBrim" },
  ],
  training: [
    { file: "training.png", altEn: "FieldBrim training records for the company file", altEs: "Registros de capacitación de FieldBrim para el archivo de la empresa" },
    { file: "phone-training.png", altEn: "Phone view of FieldBrim training records", altEs: "Vista de teléfono de registros de capacitación en FieldBrim" },
  ],
  incidents: [
    { file: "incidents.png", altEn: "FieldBrim incident list for the company file", altEs: "Lista de incidentes de FieldBrim para el archivo de la empresa" },
    { file: "phone-incidents.png", altEn: "Phone view of FieldBrim incident records", altEs: "Vista de teléfono de registros de incidentes en FieldBrim" },
  ],
  monitoring: [
    { file: "dashboard.png", altEn: "FieldBrim work queue used for company follow-up", altEs: "Cola de trabajo de FieldBrim para el seguimiento de la empresa" },
    { file: "phone-dashboard.png", altEn: "Phone view of the FieldBrim work queue", altEs: "Vista de teléfono de la cola de trabajo de FieldBrim" },
  ],
} as const;

function marketingSrc(_locale: Locale, file: string) {
  if (file.includes("tailgate")) return "/marketing/tailgates.png";
  if (file.includes("inspection")) return "/marketing/inspections.png";
  return "/marketing/dashboard.png";
}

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
    shots: shots[shotKey].map((shot) => ({ src: marketingSrc(locale, shot.file), alt: locale === "es" ? shot.altEs : shot.altEn })),
  };
}

export function featureCards(locale: Locale): FeatureCard[] {
  if (locale === "es") {
    return [
      { slug: "tailgates", title: "Charlas y asistencia", summary: "Deje constancia de la charla, de quién asistió y del seguimiento, en inglés o español." },
      { slug: "iipp", title: "Espacio de trabajo IIPP", summary: "Mantenga el programa escrito de la empresa alineado con los encabezados de 8 CCR §3203." },
      { slug: "inspections", title: "Inspecciones y acciones correctivas", summary: "Anote hallazgos, asigne responsables y cierre el trabajo con una nota de evidencia." },
      { slug: "training", title: "Registros de capacitación", summary: "Guarde proveedor, fechas y vencimiento cuando su empresa los ingresa." },
      { slug: "incidents", title: "Incidentes", summary: "Registre lo ocurrido, limite lo que ve un trabajador y conserve las notas de investigación." },
      { slug: "organization-monitoring", title: "Monitoreo para organizaciones", summary: "Un contratista general revisa conteos y estados solo después de que el contratista acepta compartir." },
    ];
  }
  return [
    { slug: "tailgates", title: "Tailgates and attendance", summary: "Keep the meeting, attendance, and follow-up with the job, in English or Spanish." },
    { slug: "iipp", title: "IIPP workspace", summary: "Keep the written company program aligned to the headings in 8 CCR §3203." },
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
        description: "Record California construction tailgate meetings, attendance, and follow-up in FieldBrim. English and Spanish. Built for contractor job files.",
        lead: "FieldBrim keeps each tailgate with the project, so a California contractor can show what the crew discussed, who attended, and what still needs follow-up. The same meeting record works in English and Spanish.",
        sections: [
          {
            heading: "A meeting record the crew and the office can both use",
            paragraphs: [
              "California contractors run toolbox and tailgate meetings on active jobs, then need a record that is still readable after the week ends. FieldBrim stores the meeting on the project: who led it, what was discussed, who attended, and the follow-up the company writes down. The office can open that same record later without rebuilding the meeting from texts, photos of paper, or a notebook that never left the trailer.",
              "The product is built first for California construction work, including the meeting cadence contractors already track. The same structure can travel with a contractor who later adds jobs in other states, because every company still needs a meeting, a crew list, and a named follow-up. FieldBrim does not claim that one California rule is the rule in every state.",
              "A safety manager can open the project, add the meeting, and keep the discussion specific to the task the crew is about to do. That is the practical benefit: the job file holds the meeting that actually happened, in the language the company uses, instead of a blank form filled in after the fact.",
            ],
          },
          {
            heading: "What the tailgate record holds",
            paragraphs: [
              "An admin or safety manager creates the meeting on a project, names the leader, and writes the discussion points, hazards, questions from the crew, and follow-up. The meeting stays with that jobsite. Workers can acknowledge their own attendance when the employee email matches the sign-in. That acknowledgment is a company attendance record. It is not a notarized, sworn, or certified signature.",
              "California construction employers are expected to hold toolbox or tailgate meetings and to keep the program they actually use. FieldBrim stores the meeting the company ran. It does not decide that the meeting satisfied 8 CCR section 1509 or section 1510, and it does not file anything with Cal/OSHA. A qualified person at the company still decides whether the meeting met the employer's duty.",
              "The printable meeting view is for the company file. The footer states that the page is not a Cal/OSHA filing. On plans that include Crew Sign, a worker can later sign as themselves after enrollment, consent, a drawn signature, a printed name, and a PIN. Signature events stay stored so a later edit does not erase the earlier event. A paper sheet remains available. Crew Sign is a company signature record, not a sworn statement, and FieldBrim does not send email or SMS when someone signs.",
            ],
          },
          {
            heading: "English and Spanish on the same meeting",
            paragraphs: [
              "The public site and the signed-in workspace can be used in English or Spanish. A crew that works in Spanish can read the meeting and attendance screens in Spanish. Spanish marketing pages are also available at /es addresses, so a Spanish page can be opened and shared without changing a cookie first.",
              "FieldBrim does not translate a meeting for the company and does not certify that a translation is complete. The person leading the meeting still writes the discussion the crew actually heard. That keeps the record honest: the language on the screen can change, and the content remains what the company entered.",
            ],
          },
          {
            heading: "How a contractor uses this on a job",
            paragraphs: [
              "Open the project, add the tailgate, run the meeting, and mark attendance. If follow-up is required, write it on the meeting so the next person can see it. Admins can print the record for the job file. When a contractor accepts an organization share, monitoring can show meeting counts. It does not show the meeting narrative to the other company.",
              "FieldBrim does not replace the competent person on site, and it does not score the meeting as compliant or noncompliant. The employer remains responsible for the safety program. A contractor who later needs to show the meeting can print the record or include it in an evidence packet. The packet is a company list of records, not a filing and not a certification.",
              "Keep the original discussion specific to the job: the task, the hazards the crew actually faced, and the follow-up that still belongs to a named person. That is how a California contractor uses FieldBrim as a safety-management workspace today, and how the same meeting record can support a company that later works beyond California.",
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
        description: "Registre charlas de construcción en California, la asistencia y el seguimiento en FieldBrim. Inglés y español. Pensado para el archivo de la obra.",
        lead: "FieldBrim guarda cada charla con el proyecto, para que un contratista de California pueda mostrar qué habló la cuadrilla, quién asistió y qué seguimiento falta. El mismo registro funciona en inglés y español.",
        sections: [
          {
            heading: "Un registro que sirve a la cuadrilla y a la oficina",
            paragraphs: [
              "Los contratistas de California realizan charlas en obras activas y después necesitan un registro que se pueda leer cuando termina la semana. FieldBrim guarda la reunión en el proyecto: quién la dirigió, qué se habló, quién asistió y el seguimiento que la empresa anota. La oficina puede abrir ese mismo registro después, sin reconstruir la charla a partir de mensajes, fotos de papel o un cuaderno que no salió del remolque.",
              "El producto está pensado primero para el trabajo de construcción en California, incluida la cadencia de reuniones que los contratistas ya siguen. La misma estructura puede acompañar a un contratista que más adelante sume obras en otros estados, porque toda empresa sigue necesitando una reunión, una lista de cuadrilla y un seguimiento con nombre. FieldBrim no afirma que una regla de California sea la regla en todos los estados.",
              "Un gerente de seguridad puede abrir el proyecto, agregar la reunión y dejar el tema ligado a la tarea que la cuadrilla va a realizar. Ese es el beneficio práctico: el archivo de la obra guarda la charla que realmente ocurrió, en el idioma que usa la empresa.",
            ],
          },
          {
            heading: "Qué guarda el registro de la charla",
            paragraphs: [
              "Un administrador o gerente de seguridad crea la reunión en un proyecto, nombra a quien la dirige y escribe los puntos, los peligros, las preguntas de la cuadrilla y el seguimiento. El trabajador puede confirmar su propia asistencia cuando el correo del empleado coincide con el acceso. Esa confirmación es un registro de asistencia de la empresa. No es una firma notariada, jurada ni certificada.",
              "FieldBrim guarda la reunión que su empresa realizó. No decide que la reunión cumplió 8 CCR sección 1509 o sección 1510, y no presenta nada ante Cal/OSHA. Una persona calificada de la empresa sigue decidiendo si se cumplió el deber del empleador.",
              "La vista para imprimir es para el archivo de la empresa. El pie indica que la página no es una presentación ante Cal/OSHA. En los planes que incluyen Crew Sign, un trabajador puede firmar como sí mismo después de la inscripción, el consentimiento, una firma dibujada, el nombre escrito y un PIN. Los eventos de firma se guardan para que un cambio posterior no borre el evento anterior. Siempre hay una hoja de papel. Crew Sign es un registro de firma de la empresa, no una declaración jurada, y FieldBrim no envía correo ni SMS cuando alguien firma.",
            ],
          },
          {
            heading: "Inglés y español en la misma reunión",
            paragraphs: [
              "El sitio público y el espacio con sesión iniciada se pueden usar en inglés o español. Una cuadrilla que trabaja en español puede leer la reunión y la asistencia en español. Las páginas de marketing en español también están en direcciones /es, para abrirlas y compartirlas sin cambiar primero una cookie.",
              "FieldBrim no traduce la reunión por la empresa ni certifica que una traducción esté completa. Quien dirige la charla escribe lo que la cuadrilla escuchó. El idioma de la pantalla puede cambiar, y el contenido sigue siendo lo que la empresa ingresó.",
            ],
          },
          {
            heading: "Cómo lo usa un contratista en la obra",
            paragraphs: [
              "Abra el proyecto, agregue la charla, realice la reunión y marque la asistencia. Si hace falta seguimiento, escríbalo en la reunión para que la siguiente persona lo vea. Los administradores pueden imprimir el registro para el archivo de la obra. Cuando el contratista acepta compartir con una organización, el monitoreo puede mostrar conteos de reuniones. No muestra la narrativa a la otra empresa.",
              "FieldBrim no sustituye a la persona competente en el sitio ni califica la reunión como cumplidora. El empleador sigue siendo responsable del programa de seguridad. Un contratista que después necesite mostrar la charla puede imprimir el registro o incluirlo en un paquete de evidencia. El paquete es una lista de registros de la empresa, no una presentación ni una certificación.",
              "Deje el tema ligado a la obra: la tarea, los peligros que la cuadrilla realmente enfrentó y el seguimiento que todavía corresponde a una persona con nombre. Así usa FieldBrim un contratista de California hoy, y así el mismo registro puede servir a una empresa que más adelante trabaje fuera de California.",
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
        description: "Keep a California IIPP workspace mapped to 8 CCR section 3203 headings. FieldBrim stores the program your company writes.",
        lead: "An Injury and Illness Prevention Program is the written program a California employer actually uses. FieldBrim gives the company one workspace for the elements, the revisions, and the person who administers that program.",
        sections: [
          {
            heading: "Keep the written program where the rest of the safety file lives",
            paragraphs: [
              "Contractors often keep the IIPP in a binder that nobody opens until someone asks for it. FieldBrim puts the program next to tailgates, training, inspections, and incidents, so the written program and the records of daily work stay in the same company workspace. An admin or safety manager can name the administrator, record the review date, and update the element that changed after a new project or crew.",
              "The workspace is mapped to California 8 CCR section 3203 headings because that is the starting market. The product does not claim nationwide IIPP or injury-prevention program coverage. A contractor expanding to another state still uses FieldBrim as the company file, and a qualified person still checks the rules that apply there.",
              "That structure is the benefit for a growing contractor: one place for the written program, with headings a California reviewer already recognizes, and a record of who administers it. The company still writes the program. FieldBrim keeps it current and findable.",
            ],
          },
          {
            heading: "Elements tied to the DIR headings",
            paragraphs: [
              "The IIPP workspace follows the headings in the DIR convenience copy of 8 CCR section 3203. An admin or safety manager can name the program administrator, record the annual review date, and write each element the company actually uses. The catalog link points at the official source. DIR says those convenience copies are not warranted current, so a person still checks the current text.",
              "A revision can be published for the company. The workspace shows whether the live text differs from a later draft. Print views are for the company file. They are not a Cal/OSHA filing and they are not a certification that the program is complete.",
              "FieldBrim does not write the IIPP for the employer and does not decide that the program meets section 3203. Guidance in the app is labeled as guidance. A qualified safety professional still reviews the program before anyone relies on it.",
            ],
          },
          {
            heading: "What stays with the company",
            paragraphs: [
              "The IIPP belongs to the company workspace. Another company does not receive the written program through organization monitoring. A monitoring share, when accepted, can include counts and statuses. It does not hand over the IIPP narrative.",
              "Heat illness procedures can be stored as a company or project heat plan, with water, shade, high-heat, and emergency notes. FieldBrim does not check the weather and does not decide that a heat plan is adequate. The heat page cites 8 CCR section 3395 as a starting reference, not as a determination.",
              "Subcontractors keep their own IIPP in their own workspace. If a bid or a site orientation asks for the program, the contractor still chooses what to send. FieldBrim does not auto-submit an IIPP to an owner, a city, or Cal/OSHA.",
            ],
          },
          {
            heading: "How this helps a California contractor",
            paragraphs: [
              "A small contractor can keep the written program next to tailgates, training, inspections, and incidents instead of in a folder that nobody opens. A general contractor who later asks for a safety summary still needs the contractor's consent. FieldBrim does not invent a compliance grade for the IIPP.",
              "If a section of Title 8 has not been reviewed in the catalog, the product says so. The IIPP workspace does not fill those gaps with guessed ordinance text.",
              "A practical weekly use is simple: open the IIPP workspace, confirm the administrator and review date are current, and update the element that changed after a new project, a new piece of equipment, or a new crew. Then keep the tailgate, training, and inspection records that show the program is being used. FieldBrim stores those records. A person still decides whether the written program matches the work. Print the program when a job file needs a paper copy, and keep the live revision in the workspace so the next editor starts from the current text.",
            ],
          },
        ],
        faqs: [
          { question: "Does FieldBrim certify that our IIPP is compliant?", answer: "No. The workspace stores the program the company writes. It does not give a compliance score or a legal determination." },
          { question: "Which regulation is the workspace mapped to?", answer: "The elements follow the headings in the DIR convenience copy of 8 CCR section 3203. A person still checks the current official text." },
          { question: "Can a general contractor read our IIPP through monitoring?", answer: "No. Monitoring shows counts and statuses after consent. It does not hand over the written program." },
        ],
      },
      {
        title: "Espacio de trabajo IIPP para los encabezados de 8 CCR 3203",
        description: "Mantenga un espacio IIPP de California alineado con 8 CCR sección 3203. FieldBrim guarda el programa que escribe su empresa.",
        lead: "Un Programa de Prevención de Lesiones y Enfermedades es el programa escrito que realmente usa un empleador de California. FieldBrim da un solo espacio para los elementos, las revisiones y la persona que administra ese programa.",
        sections: [
          {
            heading: "Guarde el programa escrito junto al resto del archivo de seguridad",
            paragraphs: [
              "Muchos contratistas guardan el IIPP en una carpeta que nadie abre hasta que alguien lo pide. FieldBrim coloca el programa junto a las charlas, la capacitación, las inspecciones y los incidentes, para que el programa escrito y el trabajo diario permanezcan en el mismo espacio. Un administrador o gerente de seguridad puede nombrar al administrador, registrar la fecha de revisión y actualizar el elemento que cambió.",
              "El espacio sigue los encabezados de 8 CCR sección 3203 de California porque ese es el mercado inicial. El producto no afirma cobertura nacional del IIPP ni de programas de prevención. Un contratista que se expanda a otro estado sigue usando FieldBrim como archivo de la empresa, y una persona calificada revisa las reglas que correspondan allí.",
              "Esa estructura es el beneficio para un contratista que crece: un solo lugar para el programa escrito, con encabezados que un revisor de California ya reconoce, y un registro de quién lo administra. La empresa sigue escribiendo el programa. FieldBrim lo mantiene vigente y fácil de encontrar.",
            ],
          },
          {
            heading: "Elementos ligados a los encabezados del DIR",
            paragraphs: [
              "El espacio IIPP sigue los encabezados de la copia de conveniencia del DIR de 8 CCR sección 3203. Un administrador o gerente de seguridad puede nombrar al administrador del programa, registrar la fecha de revisión anual y escribir cada elemento que la empresa usa. El enlace del catálogo apunta a la fuente oficial. El DIR indica que esas copias no están garantizadas como vigentes.",
              "Se puede publicar una revisión para la empresa. El espacio muestra si el texto vigente difiere de un borrador posterior. Las vistas para imprimir son para el archivo de la empresa. No son una presentación ante Cal/OSHA ni una certificación de que el programa esté completo.",
              "FieldBrim no escribe el IIPP por el empleador ni decide que el programa cumple la sección 3203. La orientación en la aplicación está marcada como orientación. Un profesional de seguridad calificado sigue revisando el programa.",
            ],
          },
          {
            heading: "Lo que permanece en la empresa",
            paragraphs: [
              "El IIPP pertenece al espacio de la empresa. Otra empresa no recibe el programa escrito mediante el monitoreo. Un permiso de monitoreo, cuando se acepta, puede incluir conteos y estados. No entrega la narrativa del IIPP.",
              "Los procedimientos de calor se pueden guardar como un plan de la empresa o del proyecto, con notas de agua, sombra, calor alto y emergencia. FieldBrim no consulta el clima ni decide que el plan sea adecuado. La página de calor cita 8 CCR sección 3395 como referencia inicial, no como una determinación.",
              "Los subcontratistas guardan su propio IIPP en su propio espacio. Si una licitación o una orientación de obra pide el programa, el contratista sigue eligiendo qué enviar. FieldBrim no presenta un IIPP de forma automática ante un propietario, una ciudad o Cal/OSHA.",
            ],
          },
          {
            heading: "Cómo ayuda a un contratista de California",
            paragraphs: [
              "Un contratista pequeño puede guardar el programa escrito junto a las charlas, la capacitación, las inspecciones y los incidentes. Un contratista general que pida un resumen todavía necesita el consentimiento del contratista. FieldBrim no inventa una calificación de cumplimiento para el IIPP.",
              "Si una sección del Título 8 no se ha revisado en el catálogo, el producto lo dice. El espacio IIPP no llena esos vacíos con texto inventado.",
              "Un uso semanal práctico es simple: abra el espacio IIPP, confirme que el administrador y la fecha de revisión estén al día, y actualice el elemento que cambió. Luego conserve las charlas, la capacitación y las inspecciones que muestran que el programa se está usando. FieldBrim guarda esos registros. Una persona sigue decidiendo si el programa escrito coincide con el trabajo. Imprima el programa cuando el archivo de la obra necesite una copia en papel.",
            ],
          },
        ],
        faqs: [
          { question: "¿FieldBrim certifica que nuestro IIPP cumple?", answer: "No. El espacio guarda el programa que escribe la empresa. No da una puntuación de cumplimiento ni una determinación legal." },
          { question: "¿A qué reglamento se alinea el espacio?", answer: "Los elementos siguen los encabezados de la copia de conveniencia del DIR de 8 CCR sección 3203. Una persona sigue revisando el texto oficial vigente." },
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
        description: "Record construction inspections, findings, photos, and corrective actions in FieldBrim. Closing an action needs an evidence note.",
        lead: "FieldBrim keeps the finding, the person responsible, and the closeout note on the same project record, so unfinished safety work stays visible until someone closes it.",
        sections: [
          {
            heading: "Turn a site walk into a record the next person can finish",
            paragraphs: [
              "A safety manager walks the job, sees a condition, and needs more than a photo on a phone. FieldBrim stores the inspection on the project, then keeps each finding with severity, immediate action, the responsible person, and the due date the company sets. Photos stay with the company file. The next person can see what was found and what is still open.",
              "This is the inspection workflow FieldBrim ships today. It is not a camera-first hazard app, and it does not score the job. The same record structure can travel with a contractor who later works outside California, while the competent person on site still decides whether the work can continue.",
              "The benefit is continuity. A finding does not disappear into a camera roll. It stays on the project, with an owner and a closeout path, so the company can show what was seen and what was done.",
            ],
          },
          {
            heading: "From the walkthrough to the finding",
            paragraphs: [
              "An admin or safety manager records the inspection time, inspector, location, category, and summary. Findings can include severity, immediate action, the responsible person, and a due date the company sets. Photos can be attached as company files, within the current 8 MB limit per file. A photo is evidence the company stored. It is not an agency finding.",
              "Workers do not create inspections. They can still see the field pages their role allows. Another company's inspection is not visible. A missing record and another company's record both look like not found.",
              "The printable inspection view lists findings and corrective actions for the job file. The footer states that the page is not a Cal/OSHA filing.",
            ],
          },
          {
            heading: "Corrective actions stay open until someone closes them",
            paragraphs: [
              "A finding can open a corrective action and a task. Closing the action requires an evidence or completion note. The dashboard counts unfinished work. Those counts are not a pass or fail mark and they are not a compliance score.",
              "The company decides the due date. FieldBrim does not invent a regulatory deadline that was not entered, and it does not notify an agency when an action is late.",
              "On a typical California job, the safety manager writes each finding in plain language: what was seen, where it was, and what immediate action was taken. When the correction is done, the closeout note says what evidence was checked. That note is required so an action cannot be marked complete with an empty closeout.",
            ],
          },
          {
            heading: "How the inspection record supports the company file",
            paragraphs: [
              "Use the inspection record to show what was seen, who owned the fix, and what evidence closed it. FieldBrim does not send photos to an agency and does not treat a photo as proof that a citation was avoided. The inspection list on the project is a working list of records, not a grade.",
              "If a general contractor later monitors the subcontractor with consent, the organization sees counts of open actions. It does not receive the finding narrative or the photos. That keeps the contractor's job file inside the contractor workspace unless the contractor chooses another way to share it.",
              "Repeat the same pattern on the next walk: record what changed, keep unfinished actions visible, and close only with a note a later reviewer can understand. Keep the printed inspection with the job file when a paper copy is required on site. The same record can later be linked from an evidence packet if the company needs one organized list. FieldBrim does not replace the competent person who decides whether the site is safe to continue.",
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
        description: "Registre inspecciones de construcción, hallazgos, fotos y acciones correctivas en FieldBrim. Cerrar una acción requiere una nota de evidencia.",
        lead: "FieldBrim guarda el hallazgo, la persona responsable y la nota de cierre en el mismo registro del proyecto, para que el trabajo de seguridad pendiente siga visible hasta que alguien lo cierre.",
        sections: [
          {
            heading: "Convierta el recorrido en un registro que otra persona puede terminar",
            paragraphs: [
              "Un gerente de seguridad recorre la obra y necesita más que una foto en el teléfono. FieldBrim guarda la inspección en el proyecto y mantiene cada hallazgo con severidad, acción inmediata, persona responsable y la fecha que fija la empresa. Las fotos permanecen en el archivo de la empresa. La siguiente persona puede ver qué se encontró y qué sigue abierto.",
              "Este es el flujo de inspección que FieldBrim ofrece hoy. No es una aplicación de peligros centrada en la cámara y no califica la obra. La misma estructura puede acompañar a un contratista que más adelante trabaje fuera de California, mientras la persona competente en el sitio sigue decidiendo si el trabajo puede continuar.",
              "El beneficio es la continuidad. Un hallazgo no desaparece en el carrete del teléfono. Permanece en el proyecto, con un responsable y una vía de cierre, para que la empresa pueda mostrar qué se vio y qué se hizo.",
            ],
          },
          {
            heading: "Del recorrido al hallazgo",
            paragraphs: [
              "Un administrador o gerente de seguridad registra la hora, el inspector, el lugar, la categoría y el resumen. Los hallazgos pueden incluir severidad, acción inmediata, persona responsable y una fecha límite que fija la empresa. Las fotos se pueden adjuntar como archivos de la empresa, con el límite actual de 8 MB por archivo. Una foto es evidencia que la empresa guardó. No es un hallazgo de una agencia.",
              "Los trabajadores no crean inspecciones. Pueden ver las páginas de campo que su rol permite. Otra empresa no ve la inspección. Un registro inexistente y el de otra empresa se ven igual: no encontrado.",
              "La vista para imprimir lista hallazgos y acciones correctivas. El pie indica que no es una presentación ante Cal/OSHA.",
            ],
          },
          {
            heading: "Las acciones correctivas siguen abiertas hasta que alguien las cierra",
            paragraphs: [
              "Un hallazgo puede abrir una acción correctiva y una tarea. Cerrar la acción requiere una nota de evidencia o de término. El tablero cuenta el trabajo pendiente. Esos conteos no son una marca de aprobado y no son una puntuación de cumplimiento.",
              "La empresa decide la fecha límite. FieldBrim no inventa un plazo reglamentario que no se ingresó, y no avisa a una agencia cuando una acción se atrasa.",
              "En una obra típica de California, el gerente de seguridad escribe cada hallazgo en lenguaje claro: qué se vio, dónde estaba y qué acción inmediata se tomó. Cuando la corrección termina, la nota de cierre dice qué evidencia se revisó. Esa nota es obligatoria.",
            ],
          },
          {
            heading: "Cómo el registro de inspección apoya el archivo de la empresa",
            paragraphs: [
              "Use el registro para mostrar qué se vio, quién debía corregirlo y qué evidencia lo cerró. FieldBrim no envía las fotos a una agencia y no trata una foto como prueba de que se evitó una citación. La lista de inspecciones es una lista de trabajo, no una calificación.",
              "Si un contratista general monitorea después al subcontratista con consentimiento, la organización ve conteos de acciones abiertas. No recibe la narrativa del hallazgo ni las fotos.",
              "Repita el mismo patrón en el siguiente recorrido: registre lo que cambió, deje visible el trabajo pendiente y cierre solo con una nota que otra persona pueda entender. FieldBrim no sustituye a la persona competente que decide si el sitio es seguro para continuar.",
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
        description: "Store construction training records with provider, completion date, and expiration when entered. FieldBrim keeps the company file ready for a later review.",
        lead: "FieldBrim keeps a training record for each worker: the topic, the provider, the dates the company entered, and an evidence note. The company file stays ready when someone later asks what was recorded.",
        sections: [
          {
            heading: "A training file that stays with the worker and the company",
            paragraphs: [
              "Contractors need to know which worker completed which topic, who provided it, and whether the company entered an expiration. FieldBrim stores that record with the employee. If the company entered an expiration within 30 days, the project page can list it so someone can follow up. Blank stays blank. FieldBrim does not invent a date and does not send automatic certification alerts.",
              "The training file is part of the same safety workspace as tailgates, inspections, and incidents. That structure can support a contractor working in California today and a contractor who later adds jobs in other states. FieldBrim does not claim that a stored title proves a credential is valid in any jurisdiction.",
              "The benefit is a company file a person can review later without reconstructing the history from memory. One record per worker and topic keeps the file usable when a project starts or a reviewer asks what was stored.",
            ],
          },
          {
            heading: "What a training record stores",
            paragraphs: [
              "An admin or safety manager adds a training record for an employee: title, provider, completion date, optional expiration, and an evidence note. The worker can see their own records according to role rules. Another company cannot open those records.",
              "If no expiration date is entered, FieldBrim does not invent one. The project page can list training records whose stored expiration is within 30 days. That list is a date reminder for the company. It is not a determination that a credential is valid, and it is not an automatic certification alert service.",
              "A stored training title is not proof that a course was approved by an agency. The company keeps the evidence it chooses to attach. If the company has a card, a sign-in sheet, or a provider letter, the evidence note can say where that file lives.",
            ],
          },
          {
            heading: "How training sits next to the rest of the safety file",
            paragraphs: [
              "Training sits with the employee and can be seen from the company workspace alongside tailgates, inspections, and incidents. Organization monitoring, after consent, can show training counts. It does not send the underlying certificates to the other company.",
              "FieldBrim does not look up a training provider and does not mark a worker as qualified because a record exists. The employer still decides who may perform a task.",
              "A general contractor who needs a specific card still asks the contractor. FieldBrim does not look up a provider database and does not mark a license valid because a number was typed on another screen.",
            ],
          },
          {
            heading: "Limits to keep in view",
            paragraphs: [
              "This page describes records the product stores today. It does not claim automatic expiration emails, a Procore sync, or a verified license lookup. Those are outside the current public feature set.",
              "Use training records to keep the company file complete enough for a later review by a person. FieldBrim does not replace that review, and it does not decide that a course met a Cal/OSHA training duty.",
              "When a stored expiration date is within 30 days, the project page can list that record so someone at the company can follow up. That list is not an automatic email or text alert. If the date was never entered, the record does not appear as expiring. Review the 30-day list before a new project starts so missing dates are a company follow-up. If a worker leaves, archive the person according to the company process and keep the training history the employer still needs. The training page is a company file, not a public directory of workers.",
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
        description: "Guarde registros de capacitación con proveedor, fecha y vencimiento cuando se ingresa. FieldBrim deja el archivo de la empresa listo para una revisión posterior.",
        lead: "FieldBrim guarda un registro de capacitación para cada trabajador: el tema, el proveedor, las fechas que ingresó la empresa y una nota de evidencia. El archivo queda listo cuando alguien pregunta después qué se registró.",
        sections: [
          {
            heading: "Un archivo de capacitación que permanece con el trabajador y la empresa",
            paragraphs: [
              "Los contratistas necesitan saber qué trabajador completó cada tema, quién lo impartió y si la empresa ingresó un vencimiento. FieldBrim guarda ese registro con el empleado. Si la empresa ingresó un vencimiento dentro de 30 días, la página del proyecto puede listarlo para que alguien dé seguimiento. Lo que está en blanco permanece en blanco. FieldBrim no inventa una fecha ni envía alertas automáticas de certificación.",
              "El archivo de capacitación forma parte del mismo espacio de seguridad que las charlas, las inspecciones y los incidentes. Esa estructura puede servir a un contratista que trabaja hoy en California y a uno que más adelante sume obras en otros estados. FieldBrim no afirma que un título guardado pruebe que una credencial es válida en ninguna jurisdicción.",
              "El beneficio es un archivo que una persona puede revisar después sin reconstruir el historial de memoria. Un registro por trabajador y tema mantiene el archivo usable cuando empieza un proyecto o un revisor pregunta qué se guardó.",
            ],
          },
          {
            heading: "Qué guarda un registro de capacitación",
            paragraphs: [
              "Un administrador o gerente de seguridad agrega el título, el proveedor, la fecha de término, el vencimiento opcional y una nota de evidencia. El trabajador puede ver sus propios registros según las reglas del rol. Otra empresa no puede abrir esos registros.",
              "Si no se ingresa vencimiento, FieldBrim no inventa uno. La página del proyecto puede listar registros cuyo vencimiento guardado cae dentro de 30 días. Esa lista es un recordatorio de fechas para la empresa. No determina que una credencial sea válida y no es un servicio de alertas automáticas de certificación.",
              "Un título guardado no prueba que un curso haya sido aprobado por una agencia. Si la empresa tiene una tarjeta, una hoja de asistencia o una carta del proveedor, la nota de evidencia puede decir dónde está ese archivo.",
            ],
          },
          {
            heading: "Cómo se ubica junto al resto del archivo",
            paragraphs: [
              "La capacitación permanece con el empleado, junto a charlas, inspecciones e incidentes. El monitoreo, después del consentimiento, puede mostrar conteos. No envía los certificados a la otra empresa.",
              "FieldBrim no consulta a un proveedor ni marca a un trabajador como calificado porque exista un registro. El empleador sigue decidiendo quién puede hacer una tarea.",
              "Un contratista general que necesite una tarjeta específica todavía se la pide al contratista. FieldBrim no consulta una base de proveedores ni marca una licencia como válida porque se escribió un número en otra pantalla.",
            ],
          },
          {
            heading: "Límites que hay que tener presentes",
            paragraphs: [
              "Esta página describe registros que el producto guarda hoy. No afirma correos automáticos de vencimiento, una sincronización con Procore ni una consulta verificada de licencias.",
              "Use los registros para que el archivo de la empresa esté listo para una revisión posterior por una persona. FieldBrim no sustituye esa revisión ni decide que un curso cumplió un deber de capacitación de Cal/OSHA.",
              "Cuando un vencimiento guardado cae dentro de 30 días, la página del proyecto puede listar ese registro. Esa lista no es un correo ni un mensaje automático. Si la fecha nunca se ingresó, el registro no aparece como próximo a vencer. Revise esa lista antes de un proyecto nuevo. Si un trabajador se va, archive a la persona según el proceso de la empresa y conserve el historial que el empleador todavía necesita.",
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
        description: "Record construction incidents in FieldBrim. Workers see their own reports. Investigation notes stay with admins and safety managers.",
        lead: "When something happens on site, FieldBrim keeps the company record of what was reported, who can see it, and what investigation notes were added later.",
        sections: [
          {
            heading: "A company incident file with role limits built in",
            paragraphs: [
              "A worker can report an incident from the same workspace the company already uses for inspections and tailgates. Workers see only their own reports. Admins and safety managers can review company incidents and add investigation notes that stay hidden from workers. That role limit is part of the product, so a worker does not see another person's investigation detail.",
              "FieldBrim is not the emergency response and does not file with an agency. If someone may be in imminent danger, follow the site emergency plan and contact emergency services. The company record can later support a California review or a review in another state. FieldBrim stores what was entered. It does not decide recordability.",
              "The benefit is a controlled company file: the report is captured, visibility follows the role, and investigation notes stay with the people allowed to see them.",
            ],
          },
          {
            heading: "Who can see an incident",
            paragraphs: [
              "A worker can report an incident. Workers see only their own reports. Admins and safety managers can review company incidents and add investigation notes. Those notes stay hidden from workers. Another company does not receive the narrative.",
              "An optional location point can be saved if the person chooses to share it once. FieldBrim does not track a phone in the background. Camera and microphone stay blocked by the site permission policy.",
              "Closing an incident requires an investigation or closeout note. The printable view is for the company file and states that it is not a Cal/OSHA filing. Photos or files can be kept in the company library under the same tenant rules as other documents.",
            ],
          },
          {
            heading: "Serious incidents still belong to the employer's emergency plan",
            paragraphs: [
              "If someone may be in imminent danger, follow the site emergency plan and contact emergency services. Do not rely on this application as the response. FieldBrim does not notify Cal/OSHA, and it does not decide whether an injury is serious under 8 CCR section 342.",
              "The company can keep the internal record next to inspections and corrective actions. A later evidence packet can point at the incident. A packet is an organizational record, not a filing.",
              "The employer remains responsible for reporting, medical care, and the investigation the law requires. Write the report in the language the company will actually review.",
            ],
          },
          {
            heading: "What organization monitoring shows",
            paragraphs: [
              "After a contractor accepts a share, an organization can see incident counts by type for a stated window. The narrative and files stay with the contractor. FieldBrim does not score the contractor from those counts.",
              "A complete company record usually includes when it happened, what was reported, who reported it, and what the company did next. Investigation notes belong to admins and safety managers so a worker does not see another person's medical or disciplinary detail. FieldBrim does not decide OSHA recordability and does not prepare a Log 300 entry as a filing.",
              "Use the incident record for the company file and for a later evidence packet. Do not treat a closed incident as proof that a legal duty was met. A near miss belongs in the same company file when the company chooses to record it. FieldBrim stores what was entered. It does not decide whether the event was recordable, reportable, or preventable. Those judgments stay with the employer and a qualified reviewer. If a worker reported the event, that worker still sees only their own report after the investigation starts.",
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
        lead: "Cuando ocurre algo en la obra, FieldBrim guarda el registro de la empresa: lo reportado, quién puede verlo y qué notas de investigación se agregaron después.",
        sections: [
          {
            heading: "Un archivo de incidentes con límites de rol incorporados",
            paragraphs: [
              "Un trabajador puede reportar un incidente desde el mismo espacio que la empresa ya usa para inspecciones y charlas. Los trabajadores ven solo sus propios reportes. Los administradores y gerentes de seguridad pueden revisar los incidentes de la empresa y agregar notas de investigación que permanecen ocultas para los trabajadores. Ese límite de rol forma parte del producto.",
              "FieldBrim no es la respuesta de emergencia y no presenta documentos ante una agencia. Si alguien puede estar en peligro inminente, siga el plan de emergencia y contacte a los servicios de emergencia. El registro de la empresa puede servir después para una revisión en California o en otro estado. FieldBrim guarda lo que se ingresó. No decide si el evento es registrable.",
              "El beneficio es un archivo controlado: el reporte queda capturado, la visibilidad sigue el rol y las notas de investigación permanecen con las personas autorizadas a verlas.",
            ],
          },
          {
            heading: "Quién puede ver un incidente",
            paragraphs: [
              "Un trabajador puede reportar un incidente. Los trabajadores ven solo sus propios reportes. Los administradores y gerentes de seguridad pueden revisar los incidentes de la empresa y agregar notas de investigación. Esas notas permanecen ocultas para los trabajadores. Otra empresa no recibe la narrativa.",
              "Se puede guardar un punto de ubicación si la persona elige compartirlo una vez. FieldBrim no rastrea el teléfono en segundo plano. La cámara y el micrófono permanecen bloqueados por la política de permisos del sitio.",
              "Cerrar un incidente requiere una nota de investigación o de cierre. La vista para imprimir es para el archivo de la empresa y no es una presentación ante Cal/OSHA.",
            ],
          },
          {
            heading: "Los incidentes graves siguen el plan de emergencia del empleador",
            paragraphs: [
              "Si alguien puede estar en peligro inminente, siga el plan de emergencia y contacte a los servicios de emergencia. No dependa de esta aplicación como respuesta. FieldBrim no notifica a Cal/OSHA ni decide si una lesión es grave según 8 CCR sección 342.",
              "La empresa puede guardar el registro interno junto a las inspecciones y las acciones correctivas. Un paquete de evidencia puede apuntar al incidente. Un paquete es un registro de la organización, no una presentación.",
              "El empleador sigue siendo responsable del reporte, la atención médica y la investigación que exige la ley.",
            ],
          },
          {
            heading: "Qué muestra el monitoreo de una organización",
            paragraphs: [
              "Cuando el contratista acepta compartir, una organización puede ver conteos de incidentes por tipo en un periodo indicado. La narrativa y los archivos permanecen con el contratista. FieldBrim no califica al contratista con esos conteos.",
              "Un registro completo suele incluir cuándo ocurrió, qué se reportó, quién lo reportó y qué hizo después la empresa. FieldBrim no decide si el evento es registrable ante OSHA ni prepara una entrada del Log 300 como presentación.",
              "Use el registro para el archivo de la empresa y para un paquete de evidencia posterior. No trate un incidente cerrado como prueba de que se cumplió un deber legal. Un casi accidente puede guardarse en el mismo archivo cuando la empresa decide registrarlo. Si un trabajador reportó el evento, ese trabajador sigue viendo solo su propio reporte después de que empieza la investigación.",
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
        description: "General contractors, owners, and consultants can review a consent-based FieldBrim safety summary: counts and statuses only.",
        lead: "A general contractor often needs to know whether a subcontractor is keeping safety records. FieldBrim shows a summary only after the contractor accepts the share.",
        sections: [
          {
            heading: "See unfinished safety work without taking the contractor's file",
            paragraphs: [
              "General contractors, owners, and consultants need a practical way to follow up with subcontractors. FieldBrim organization monitoring shows counts and statuses after the contractor accepts a share: open corrective actions, stored training dates, incident counts, and similar rollups. The contractor keeps the narratives, photos, and written IIPP. The organization uses the summary to decide whom to call.",
              "This monitoring model starts with California contractors and the organizations that hire them. It can support a later national rollout because consent, counts, and a named follow-up do not depend on one state's ordinance list. FieldBrim does not claim nationwide regulatory coverage, a Procore connector, or a compliance score.",
              "The benefit for both sides is a clear boundary. The hiring organization gets a follow-up view. The contractor keeps the job file.",
            ],
          },
          {
            heading: "Consent comes first",
            paragraphs: [
              "An organization account can request a share. The contractor admin accepts or declines. Until the share is active, the organization does not receive the summary. The contractor can revoke the share later. FieldBrim does not treat a typed license number as a verified CSLB or DIR license.",
              "The summary is counts and statuses: open corrective actions, training dates the contractor stored, incident counts by type, and similar rollups. It is not a copy of the contractor's narratives, photos, or IIPP text.",
              "Accepting a share does not give the organization the right to edit the contractor's records. Revoking the share stops the summary.",
            ],
          },
          {
            heading: "No compliance score",
            paragraphs: [
              "FieldBrim does not mark a subcontractor compliant or noncompliant. There is no numeric grade. The organization still has to read the summary and decide what to ask the contractor. The contractor remains responsible for its own safety program.",
              "This is deliberate. A score would imply a legal result the software cannot make. The product shows records and counts so people can follow up.",
              "Read the counts, then ask the contractor for the underlying records if a closer review is needed. FieldBrim will not invent a green or red status to make the summary look simpler than the records behind it.",
            ],
          },
          {
            heading: "Who this is for",
            paragraphs: [
              "Organization plans are for general contractors, owners, and consultants who monitor contractor safety with consent. Contractor plans are for the company that employs the crew and keeps the records. Pricing is public. A 14-day trial does not require a card.",
              "FieldBrim does not currently offer a Procore integration. Monitoring happens inside FieldBrim after consent. Do not treat this page as a promise of a third-party connector.",
              "A general contractor can see which invited contractors have an active share, then open the summary for counts and statuses. The summary is meant for follow-up questions: which contractor still has open corrective actions, which stored training dates are coming due, and how many incidents of each type were recorded. It is not a ranking of subcontractors. Organization Standard and Organization Enterprise differ by monitoring limits and audit export, which are listed on the pricing page. Those plan limits are product limits, not a statement that a contractor is safe or unsafe. This page is for California contractors and the organizations that hire them. It does not claim nationwide ordinance coverage, a native app-store listing, or a paid review-site badge. Start with a demo or a 14-day trial, and keep the safety decisions with the people who run the job.",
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
        description: "Contratistas generales, propietarios y consultores pueden revisar un resumen de seguridad de FieldBrim con consentimiento: solo conteos y estados.",
        lead: "Un contratista general a menudo necesita saber si un subcontratista lleva registros de seguridad. FieldBrim muestra un resumen solo después de que el contratista acepta compartir.",
        sections: [
          {
            heading: "Vea el trabajo de seguridad pendiente sin llevarse el archivo del contratista",
            paragraphs: [
              "Los contratistas generales, propietarios y consultores necesitan una forma práctica de dar seguimiento a los subcontratistas. El monitoreo de organizaciones en FieldBrim muestra conteos y estados después de que el contratista acepta compartir: acciones correctivas abiertas, fechas de capacitación guardadas, conteos de incidentes y resúmenes similares. El contratista conserva las narrativas, las fotos y el IIPP escrito. La organización usa el resumen para decidir a quién llamar.",
              "Este modelo de monitoreo empieza con contratistas de California y las organizaciones que los contratan. Puede apoyar una expansión nacional posterior porque el consentimiento, los conteos y un seguimiento con nombre no dependen de la lista de ordenanzas de un solo estado. FieldBrim no afirma cobertura regulatoria nacional, un conector con Procore ni una puntuación de cumplimiento.",
              "El beneficio para ambas partes es un límite claro. La organización contratante obtiene una vista de seguimiento. El contratista conserva el archivo de la obra.",
            ],
          },
          {
            heading: "Primero el consentimiento",
            paragraphs: [
              "Una cuenta de organización puede pedir un permiso. El administrador del contratista acepta o rechaza. Hasta que el permiso esté activo, la organización no recibe el resumen. El contratista puede revocarlo después. FieldBrim no trata un número de licencia escrito como una licencia CSLB o DIR verificada.",
              "El resumen es de conteos y estados: acciones correctivas abiertas, fechas de capacitación que guardó el contratista, conteos de incidentes por tipo y resúmenes similares. No es una copia de las narrativas, fotos o texto del IIPP del contratista.",
              "Aceptar un permiso no da a la organización el derecho de editar los registros del contratista. Revocar el permiso detiene el resumen.",
            ],
          },
          {
            heading: "Sin puntuación de cumplimiento",
            paragraphs: [
              "FieldBrim no marca a un subcontratista como cumplidor o no cumplidor. No hay una calificación numérica. La organización todavía tiene que leer el resumen y decidir qué preguntar. El contratista sigue siendo responsable de su programa.",
              "Esto es deliberado. Una puntuación implicaría un resultado legal que el software no puede dar. El producto muestra registros y conteos para que las personas den seguimiento.",
              "Lea los conteos y pida al contratista los registros de fondo si hace falta una revisión más cercana. FieldBrim no inventa un estado verde o rojo para que el resumen parezca más simple que los registros.",
            ],
          },
          {
            heading: "Para quién es",
            paragraphs: [
              "Los planes de organización son para contratistas generales, propietarios y consultores que monitorean la seguridad del contratista con consentimiento. Los planes de contratista son para la empresa que emplea a la cuadrilla y guarda los registros. Los precios son públicos. La prueba de 14 días no pide tarjeta.",
              "FieldBrim no ofrece hoy una integración con Procore. El monitoreo ocurre dentro de FieldBrim después del consentimiento.",
              "Un contratista general puede ver qué contratistas invitados tienen un permiso activo y abrir el resumen de conteos y estados. El resumen sirve para preguntas de seguimiento. No es una clasificación de subcontratistas. Organization Standard y Organization Enterprise se diferencian por límites de monitoreo y exportación de auditoría, que aparecen en la página de precios. Esos límites son del producto, no una declaración de que un contratista sea seguro o inseguro. Esta página es para contratistas de California y las organizaciones que los contratan. No afirma cobertura nacional de ordenanzas. Empiece con una demostración o una prueba de 14 días, y deje las decisiones de seguridad en las personas que dirigen la obra.",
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
