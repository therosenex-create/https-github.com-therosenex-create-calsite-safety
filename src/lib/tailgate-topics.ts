import type { Locale } from "./i18n";

export type TailgateTopic = {
  code: string;
  citation: string;
  titleEn: string;
  titleEs: string;
  hazardsEn: string;
  hazardsEs: string;
  precautionsEn: string;
  precautionsEs: string;
  ppeEn: string;
  ppeEs: string;
  reviewStatus: "EXISTING" | "PENDING_QUALIFIED_REVIEW";
};

// Existing five topics keep the original code, citation, and titles so stored
// meetings still resolve. Extra fields are talking points only.
export const TAILGATE_TOPICS = [
  {
    code: "1541",
    citation: "8 CCR §1541",
    titleEn: "Trenching, Excavation & Cave-in Protection (§ 1541)",
    titleEs: "Zanjas, excavación y protección contra derrumbes (§ 1541)",
    hazardsEn: "Cave-in, falling loads, underground utilities, water accumulation, and hazardous atmosphere.",
    hazardsEs: "Derrumbe, cargas que caen, servicios subterráneos, acumulación de agua y atmósfera peligrosa.",
    precautionsEn: "Keep spoil back from the edge, use a protective system when required, locate utilities before digging, and keep a competent person inspecting the excavation.",
    precautionsEs: "Mantenga el material excavado lejos del borde, use un sistema de protección cuando se requiera, ubique los servicios antes de excavar y haga que una persona competente inspeccione la excavación.",
    ppeEn: "Hard hat, high-visibility vest, safety footwear, and eye protection as the task requires.",
    ppeEs: "Casco, chaleco de alta visibilidad, calzado de seguridad y protección ocular según la tarea.",
    reviewStatus: "EXISTING",
  },
  {
    code: "3395",
    citation: "8 CCR §3395",
    titleEn: "Heat Illness Prevention & Emergency Hydration (§ 3395)",
    titleEs: "Prevención de enfermedades por calor e hidratación de emergencia (§ 3395)",
    hazardsEn: "Heat exhaustion, heat stroke, dehydration, and delayed emergency response.",
    hazardsEs: "Agotamiento por calor, golpe de calor, deshidratación y respuesta de emergencia tardía.",
    precautionsEn: "Drink water often, use shade, watch coworkers, follow the company heat plan, and call emergency services if someone is confused or collapses.",
    precautionsEs: "Tome agua con frecuencia, use sombra, vigile a sus compañeros, siga el plan de calor de la empresa y llame a emergencias si alguien está confundido o se desploma.",
    ppeEn: "Light breathable clothing as site rules allow, plus required hard hat and high-visibility gear.",
    ppeEs: "Ropa ligera y transpirable según las reglas del sitio, más el casco y el equipo de alta visibilidad requeridos.",
    reviewStatus: "EXISTING",
  },
  {
    code: "1670",
    citation: "8 CCR §1670",
    titleEn: "Fall Protection & Personal Fall Arrest Systems (§ 1670)",
    titleEs: "Protección contra caídas y sistemas personales de detención (§ 1670)",
    hazardsEn: "Falls from height, unprotected edges, openings, ladders, and incomplete guardrails.",
    hazardsEs: "Caídas desde altura, bordes sin protección, aberturas, escaleras y barandales incompletos.",
    precautionsEn: "Use the fall protection the plan requires, inspect harnesses and anchors, cover holes, and do not work near an unprotected edge.",
    precautionsEs: "Use la protección contra caídas que exige el plan, inspeccione arneses y anclajes, cubra huecos y no trabaje junto a un borde sin protección.",
    ppeEn: "Full-body harness and compatible lanyard or SRL when personal fall arrest is the control, plus hard hat.",
    ppeEs: "Arnés de cuerpo completo y cuerda o línea retráctil compatible cuando la detención personal es el control, más casco.",
    reviewStatus: "EXISTING",
  },
  {
    code: "1509",
    citation: "8 CCR §1509",
    titleEn: "Code of Safe Practices & PPE Requirements (§ 1509)",
    titleEs: "Código de prácticas seguras y requisitos de EPP (§ 1509)",
    hazardsEn: "Unplanned work, missing PPE, and tasks started without a briefing.",
    hazardsEs: "Trabajo no planeado, falta de EPP y tareas iniciadas sin una plática.",
    precautionsEn: "Review the code of safe practices for today's task, stop work that is not understood, and report hazards before starting.",
    precautionsEs: "Revise el código de prácticas seguras para la tarea de hoy, detenga el trabajo que no se entiende y reporte los peligros antes de empezar.",
    ppeEn: "Wear the PPE the task and the site require, and replace damaged gear before use.",
    ppeEs: "Use el EPP que requieren la tarea y el sitio, y reemplace el equipo dañado antes de usarlo.",
    reviewStatus: "EXISTING",
  },
  {
    code: "1598",
    citation: "8 CCR §1598",
    titleEn: "Traffic Control & High-Visibility Garments (§ 1598)",
    titleEs: "Control de tráfico y prendas de alta visibilidad (§ 1598)",
    hazardsEn: "Struck-by vehicles, backing equipment, night work, and workers outside the protected zone.",
    hazardsEs: "Atropello por vehículos, equipo en reversa, trabajo nocturno y trabajadores fuera de la zona protegida.",
    precautionsEn: "Stay inside the traffic plan, use a spotter when backing, keep signs and cones in place, and make eye contact with operators.",
    precautionsEs: "Permanezca dentro del plan de tráfico, use un señalero al retroceder, mantenga letreros y conos en su lugar y haga contacto visual con los operadores.",
    ppeEn: "High-visibility garment, hard hat, and lighting or reflective gear for low-light work.",
    ppeEs: "Prenda de alta visibilidad, casco e iluminación o equipo reflectante para trabajo con poca luz.",
    reviewStatus: "EXISTING",
  },
  {
    code: "FENCE",
    citation: "Company topic: fencing",
    titleEn: "Fencing, Temporary Barriers & Site Perimeter",
    titleEs: "Cercas, barreras temporales y perímetro del sitio",
    hazardsEn: "Public entry, falling panels, pinch points, underground utilities, and incomplete gates.",
    hazardsEs: "Entrada del público, paneles que caen, puntos de pellizco, servicios subterráneos y portones incompletos.",
    precautionsEn: "Mark utilities, brace panels until they are secure, keep gates closed, and keep the public outside the work area.",
    precautionsEs: "Marque los servicios, sujete los paneles hasta que estén firmes, mantenga los portones cerrados y mantenga al público fuera del área de trabajo.",
    ppeEn: "Gloves, hard hat, safety footwear, and high-visibility garment.",
    ppeEs: "Guantes, casco, calzado de seguridad y prenda de alta visibilidad.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
  {
    code: "PAINT",
    citation: "Company topic: painting",
    titleEn: "Painting, Coatings & Surface Preparation",
    titleEs: "Pintura, recubrimientos y preparación de superficies",
    hazardsEn: "Solvent vapors, overspray, skin contact, slips, and work at height on lifts or ladders.",
    hazardsEs: "Vapores de solventes, exceso de rocío, contacto con la piel, resbalones y trabajo en altura en elevadores o escaleras.",
    precautionsEn: "Read the product label, ventilate the area, keep ignition sources away, and use the fall protection the task requires.",
    precautionsEs: "Lea la etiqueta del producto, ventile el área, aleje las fuentes de ignición y use la protección contra caídas que exige la tarea.",
    ppeEn: "Gloves, eye protection, and respiratory protection when the product or the competent person requires it.",
    ppeEs: "Guantes, protección ocular y protección respiratoria cuando el producto o la persona competente lo requiera.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
  {
    code: "ELEC",
    citation: "8 CCR electrical safety orders (talking points)",
    titleEn: "Electrical Safety, Temporary Power & Lockout",
    titleEs: "Seguridad eléctrica, energía temporal y bloqueo",
    hazardsEn: "Shock, arc flash, damaged cords, wet conditions, and unexpected energizing.",
    hazardsEs: "Descarga, arco eléctrico, cables dañados, condiciones húmedas y energizado inesperado.",
    precautionsEn: "Inspect cords, keep temporary power protected, assume circuits are live until tested, and follow lockout before service work.",
    precautionsEs: "Inspeccione los cables, mantenga protegida la energía temporal, asuma que los circuitos están vivos hasta probarlos y siga el bloqueo antes del servicio.",
    ppeEn: "Electrical PPE required by the task, plus hard hat and safety footwear.",
    ppeEs: "EPP eléctrico requerido por la tarea, más casco y calzado de seguridad.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
  {
    code: "EQUIP",
    citation: "Company topic: equipment operation",
    titleEn: "Equipment Operation, Spotters & Blind Spots",
    titleEs: "Operación de equipo, señaleros y puntos ciegos",
    hazardsEn: "Struck-by, rollover, caught-between, and workers entering the swing or travel path.",
    hazardsEs: "Atropello, volcadura, atrapamiento y trabajadores que entran en el giro o la ruta de avance.",
    precautionsEn: "Only authorized operators run equipment, use a spotter when visibility is limited, and stay out of the swing radius.",
    precautionsEs: "Solo operadores autorizados manejan el equipo, use un señalero cuando la visibilidad sea limitada y manténgase fuera del radio de giro.",
    ppeEn: "Hard hat, high-visibility garment, safety footwear, and seat belt when the machine has one.",
    ppeEs: "Casco, prenda de alta visibilidad, calzado de seguridad y cinturón cuando la máquina lo tenga.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
  {
    code: "CONC",
    citation: "Company topic: concrete",
    titleEn: "Concrete Placement, Forms & Silica Dust",
    titleEs: "Colocación de concreto, cimbras y polvo de sílice",
    hazardsEn: "Cement burns, form collapse, hose whip, rebar impalement, and respirable silica.",
    hazardsEs: "Quemaduras por cemento, colapso de cimbra, latigazo de manguera, empalamiento en varilla y sílice respirable.",
    precautionsEn: "Brace forms, cap or bend exposed rebar, keep hoses controlled, wash cement off skin, and use wet methods or dust controls when cutting or grinding.",
    precautionsEs: "Sujete las cimbras, cubra o doble la varilla expuesta, controle las mangueras, lave el cemento de la piel y use métodos húmedos o control de polvo al cortar o esmerilar.",
    ppeEn: "Gloves, eye protection, waterproof boots, and respiratory protection when dust controls are not enough.",
    ppeEs: "Guantes, protección ocular, botas impermeables y protección respiratoria cuando el control de polvo no baste.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
  {
    code: "HOUSE",
    citation: "8 CCR §1513 talking points",
    titleEn: "Housekeeping, Access & Slip Prevention",
    titleEs: "Orden y limpieza, acceso y prevención de resbalones",
    hazardsEn: "Trips, blocked exits, protruding nails, poor lighting, and stacked materials.",
    hazardsEs: "Tropiezos, salidas bloqueadas, clavos salientes, poca luz y materiales apilados.",
    precautionsEn: "Keep walkways clear, remove scrap as you go, bend or pull nails, and store materials so they cannot fall.",
    precautionsEs: "Mantenga despejados los pasillos, retire los desechos sobre la marcha, doble o saque los clavos y almacene materiales para que no caigan.",
    ppeEn: "Safety footwear, hard hat, and gloves when handling debris.",
    ppeEs: "Calzado de seguridad, casco y guantes al manejar escombros.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
  {
    code: "SCAF",
    citation: "8 CCR scaffolding talking points",
    titleEn: "Scaffold Access, Planking & Fall Protection",
    titleEs: "Acceso a andamios, tablones y protección contra caídas",
    hazardsEn: "Falls, collapsing scaffold, missing guardrails, and falling tools.",
    hazardsEs: "Caídas, andamio que colapsa, barandales faltantes y herramientas que caen.",
    precautionsEn: "Use a complete scaffold inspected by a competent person, keep platforms fully planked, and do not climb cross-braces.",
    precautionsEs: "Use un andamio completo inspeccionado por una persona competente, mantenga las plataformas totalmente entablonadas y no trepe por los contravientos.",
    ppeEn: "Hard hat, and fall protection when the scaffold rules or the plan require it.",
    ppeEs: "Casco y protección contra caídas cuando las reglas del andamio o el plan lo requieran.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
  {
    code: "LADR",
    citation: "8 CCR ladder talking points",
    titleEn: "Ladder Setup, Three Points of Contact & Inspection",
    titleEs: "Colocación de escaleras, tres puntos de contacto e inspección",
    hazardsEn: "Falls, ladder slip, overhead lines, and damaged rails or rungs.",
    hazardsEs: "Caídas, deslizamiento de la escalera, líneas aéreas y largueros o peldaños dañados.",
    precautionsEn: "Inspect before use, set the ladder on firm ground, extend it above the landing, and keep three points of contact.",
    precautionsEs: "Inspeccione antes de usar, coloque la escalera en suelo firme, extiéndala por encima del descanso y mantenga tres puntos de contacto.",
    ppeEn: "Hard hat and safety footwear. Do not carry loads that prevent a secure grip.",
    ppeEs: "Casco y calzado de seguridad. No cargue objetos que impidan un agarre seguro.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
  {
    code: "SILICA",
    citation: "8 CCR §1532.3 talking points",
    titleEn: "Respirable Crystalline Silica During Cutting & Grinding",
    titleEs: "Sílice cristalina respirable al cortar y esmerilar",
    hazardsEn: "Dust from concrete, masonry, and stone that can damage the lungs.",
    hazardsEs: "Polvo de concreto, mampostería y piedra que puede dañar los pulmones.",
    precautionsEn: "Use water or dust collection, keep bystanders away, and follow the company silica plan for the tool in use.",
    precautionsEs: "Use agua o recolección de polvo, aleje a otras personas y siga el plan de sílice de la empresa para la herramienta en uso.",
    ppeEn: "Eye protection and the respiratory protection the plan requires for that task.",
    ppeEs: "Protección ocular y la protección respiratoria que el plan exige para esa tarea.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
  {
    code: "LIFT",
    citation: "Company topic: material handling",
    titleEn: "Material Handling, Rigging & Struck-by Loads",
    titleEs: "Manejo de materiales, izaje y cargas que golpean",
    hazardsEn: "Falling loads, pinch points, overloaded slings, and workers under a suspended load.",
    hazardsEs: "Cargas que caen, puntos de pellizco, eslingas sobrecargadas y trabajadores bajo una carga suspendida.",
    precautionsEn: "Inspect rigging, keep people out from under the load, use tag lines, and stop the lift if the path is not clear.",
    precautionsEs: "Inspeccione el izaje, mantenga a las personas fuera de debajo de la carga, use vientos y detenga el izaje si la ruta no está libre.",
    ppeEn: "Hard hat, gloves, high-visibility garment, and safety footwear.",
    ppeEs: "Casco, guantes, prenda de alta visibilidad y calzado de seguridad.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
  {
    code: "DEMO",
    citation: "Company topic: demolition",
    titleEn: "Demolition, Unstable Structure & Debris",
    titleEs: "Demolición, estructura inestable y escombros",
    hazardsEn: "Collapse, hidden utilities, flying debris, dust, and openings left in floors.",
    hazardsEs: "Colapso, servicios ocultos, escombros que vuelan, polvo y aberturas dejadas en pisos.",
    precautionsEn: "Follow the demolition sequence, isolate utilities, keep drop zones clear, and cover or guard new openings.",
    precautionsEs: "Siga la secuencia de demolición, aísle los servicios, mantenga despejadas las zonas de caída y cubra o proteja las nuevas aberturas.",
    ppeEn: "Hard hat, eye protection, gloves, safety footwear, and hearing or respiratory protection as the task requires.",
    ppeEs: "Casco, protección ocular, guantes, calzado de seguridad y protección auditiva o respiratoria según la tarea.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
  {
    code: "WELD",
    citation: "Company topic: hot work",
    titleEn: "Hot Work, Welding & Fire Watch",
    titleEs: "Trabajo en caliente, soldadura y vigilancia contra incendio",
    hazardsEn: "Fire, burns, fumes, UV flash, and cylinders that can fall or leak.",
    hazardsEs: "Incendio, quemaduras, humos, destello UV y cilindros que pueden caer o fugar.",
    precautionsEn: "Clear combustibles, keep a fire watch when required, secure cylinders, and ventilate the work area.",
    precautionsEs: "Retire combustibles, mantenga vigilancia contra incendio cuando se requiera, asegure los cilindros y ventile el área de trabajo.",
    ppeEn: "Welding helmet or goggles, flame-resistant clothing as required, gloves, and respiratory protection when fumes require it.",
    ppeEs: "Careta o gafas de soldar, ropa resistente al fuego cuando se requiera, guantes y protección respiratoria cuando los humos lo exijan.",
    reviewStatus: "PENDING_QUALIFIED_REVIEW",
  },
] as const satisfies readonly TailgateTopic[];

export const TAILGATE_TOPIC_CODES = TAILGATE_TOPICS.map((topic) => topic.code) as [
  (typeof TAILGATE_TOPICS)[number]["code"],
  ...(typeof TAILGATE_TOPICS)[number]["code"][],
];

export function tailgateTopic(code: string) {
  return TAILGATE_TOPICS.find((topic) => topic.code === code) ?? null;
}

export function tailgateTopicLabel(locale: Locale, citation: string | null | undefined, fallback: string) {
  const topic = TAILGATE_TOPICS.find((item) => item.citation === citation);
  if (!topic) return fallback;
  return locale === "es" ? topic.titleEs : topic.titleEn;
}

export function tailgateTopicCopy(locale: Locale, topic: TailgateTopic) {
  return locale === "es"
    ? { title: topic.titleEs, hazards: topic.hazardsEs, precautions: topic.precautionsEs, ppe: topic.ppeEs }
    : { title: topic.titleEn, hazards: topic.hazardsEn, precautions: topic.precautionsEn, ppe: topic.ppeEn };
}

export function tailgateCompliance(acknowledgments: { roleLabel: string; signedAt: Date | null }[]) {
  const attendees = acknowledgments.filter((row) => row.roleLabel === "attendee");
  const conductorSigned = acknowledgments.some((row) => row.roleLabel === "conductor" && row.signedAt);
  const signed = attendees.filter((row) => row.signedAt).length;
  const compliant = conductorSigned && attendees.length > 0 && signed === attendees.length;
  return { attendeeCount: attendees.length, signedCount: signed, conductorSigned, compliant };
}
