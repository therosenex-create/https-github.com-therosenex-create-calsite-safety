export const IIPP_ELEMENT_HEADINGS = [
  { key: "responsibility", sortOrder: 1, titleEn: "Responsibility", titleEs: "Responsabilidad" },
  { key: "compliance", sortOrder: 2, titleEn: "Compliance with safe work practices", titleEs: "Cumplimiento de prácticas seguras" },
  { key: "communication", sortOrder: 3, titleEn: "Communication", titleEs: "Comunicación" },
  { key: "hazard_id", sortOrder: 4, titleEn: "Hazard identification and evaluation", titleEs: "Identificación y evaluación de peligros" },
  { key: "investigation", sortOrder: 5, titleEn: "Injury and illness investigation", titleEs: "Investigación de lesiones y enfermedades" },
  { key: "correction", sortOrder: 6, titleEn: "Hazard correction", titleEs: "Corrección de peligros" },
  { key: "training", sortOrder: 7, titleEn: "Training and instruction", titleEs: "Capacitación e instrucción" },
  { key: "access", sortOrder: 8, titleEn: "Employee access to the program", titleEs: "Acceso de los empleados al programa" },
  { key: "records", sortOrder: 9, titleEn: "Records of implementation", titleEs: "Registros de implementación" },
] as const;

export const IIPP_ELEMENTS = [
  {
    key: "responsibility",
    sortOrder: 1,
    citation: "8 CCR §3203(a)(1)",
    titleEn: "Responsibility",
    titleEs: "Responsabilidad",
  },
  {
    key: "compliance",
    sortOrder: 2,
    citation: "8 CCR §3203(a)(2)",
    titleEn: "Compliance with safe work practices",
    titleEs: "Cumplimiento de prácticas seguras",
  },
  {
    key: "communication",
    sortOrder: 3,
    citation: "8 CCR §3203(a)(3)",
    titleEn: "Communication",
    titleEs: "Comunicación",
  },
  {
    key: "hazard_id",
    sortOrder: 4,
    citation: "8 CCR §3203(a)(4)",
    titleEn: "Hazard identification and evaluation",
    titleEs: "Identificación y evaluación de peligros",
  },
  {
    key: "investigation",
    sortOrder: 5,
    citation: "8 CCR §3203(a)(5)",
    titleEn: "Injury and illness investigation",
    titleEs: "Investigación de lesiones y enfermedades",
  },
  {
    key: "correction",
    sortOrder: 6,
    citation: "8 CCR §3203(a)(6)",
    titleEn: "Hazard correction",
    titleEs: "Corrección de peligros",
  },
  {
    key: "training",
    sortOrder: 7,
    citation: "8 CCR §3203(a)(7)",
    titleEn: "Training and instruction",
    titleEs: "Capacitación e instrucción",
  },
  {
    key: "access",
    sortOrder: 8,
    citation: "8 CCR §3203(a)(8)",
    titleEn: "Employee access to the program",
    titleEs: "Acceso de los empleados al programa",
  },
  {
    key: "records",
    sortOrder: 9,
    citation: "8 CCR §3203(b)",
    titleEn: "Records of implementation",
    titleEs: "Registros de implementación",
  },
] as const;

export function iippElementsForPack(packCode: string | null | undefined) {
  if (packCode === "CA") return IIPP_ELEMENTS.map((element) => ({ ...element }));
  return IIPP_ELEMENT_HEADINGS.map((element) => ({ ...element, citation: "" }));
}
