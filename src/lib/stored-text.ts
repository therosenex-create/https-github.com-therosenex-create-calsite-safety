import type { Locale } from "./i18n";

const EXACT_ES: Record<string, string> = {
  "Keep walkways clear and report hazards to the foreman.": "Mantenga los pasillos despejados e informe los peligros a quien dirige el trabajo.",
  "Check-out is missing": "Falta el registro de salida",
  "Training date is due": "La fecha de capacitación está por vencer",
  "File date is due": "La fecha del archivo está por vencer",
  "Corrective action is overdue": "La acción correctiva está vencida",
  "Weekly summary": "Resumen semanal",
  "Counts only. This is not a compliance determination.": "Solo conteos. Esto no es una determinación de cumplimiento.",
};

const PATTERNS: { match: RegExp; es: (parts: RegExpMatchArray) => string }[] = [
  {
    match: /^(.+) is still checked in at (.+)\. The record was not closed automatically\.$/,
    es: (parts) => `${parts[1]} sigue registrado en ${parts[2]}. El registro no se cerró automáticamente.`,
  },
  {
    match: /^(.+) has a date of (\d{4}-\d{2}-\d{2})\.$/,
    es: (parts) => `${parts[1]} tiene fecha ${parts[2]}.`,
  },
  {
    match: /^An open corrective action has a due date of (\d{4}-\d{2}-\d{2})\.$/,
    es: (parts) => `Una acción correctiva abierta tiene fecha de vencimiento ${parts[1]}.`,
  },
  {
    match: /^Open corrective actions: (\d+)$/,
    es: (parts) => `Acciones correctivas abiertas: ${parts[1]}`,
  },
  {
    match: /^Training dates inside 30 days: (\d+)$/,
    es: (parts) => `Fechas de capacitación en 30 días: ${parts[1]}`,
  },
  {
    match: /^File dates inside 30 days: (\d+)$/,
    es: (parts) => `Fechas de archivo en 30 días: ${parts[1]}`,
  },
  {
    match: /^Open incidents: (\d+)$/,
    es: (parts) => `Incidentes abiertos: ${parts[1]}`,
  },
];

function translateLine(line: string) {
  if (EXACT_ES[line]) return EXACT_ES[line];
  for (const pattern of PATTERNS) {
    const parts = line.match(pattern.match);
    if (parts) return pattern.es(parts);
  }
  return line;
}

/** Show Spanish for known built-in stored text. Unknown or customer-entered text stays as stored. */
export function displayStoredText(locale: Locale, stored: string) {
  if (locale !== "es" || !stored) return stored;
  return stored.split("\n").map(translateLine).join("\n");
}
