// Bid assistant. Reads pasted bid documents, addenda, or spec sections and returns drafts:
// a summary of dates and requirements, safety and compliance flags, and proposed bid items.
// The built-in rules engine always runs. When ANTHROPIC_API_KEY is set, Claude adds a reading of
// the text. Every result is a draft for the estimator to check against the actual documents.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z4 from "zod/v4";
import { matchPriceGuide, PRICE_GUIDE, priceGuideItem } from "./bid-price-guide";

export const BID_ASSIST_MODEL = "claude-opus-5-5";
export const MAX_ASSIST_CHARS = 120_000;

export type SafetyFlag = { code: string; topic: string; why: string; reference: string; action: string };
export type DraftItem = {
  description: string;
  unit: string;
  quantity: number;
  unitPriceCents: number;
  priceGuideCode: string | null;
  basis: string;
};
export type BidSummary = {
  headline: string;
  keyDates: string[];
  quantities: string[];
  licenses: string[];
  bonds: string[];
  notes: string[];
};
export type AssistResult = {
  engine: string;
  summary: BidSummary;
  flags: SafetyFlag[];
  items: DraftItem[];
  warning?: string;
};

type Rule = { code: string; topic: string; test: RegExp; reference: string; action: string };

// References are where an estimator should start reading. They are not a determination that
// the requirement applies to the job; the company decides that in the requirement register.
const RULES: Rule[] = [
  {
    code: "DIR_REGISTRATION",
    topic: "DIR contractor registration",
    test: /prevailing wage|public works|labor code|dir registration|1725\.5|1771/i,
    reference: "Labor Code §§1725.5, 1771.1",
    action: "Confirm current DIR registration for the company and every listed subcontractor before bid time.",
  },
  {
    code: "PREVAILING_WAGE",
    topic: "Prevailing wage and certified payroll",
    test: /prevailing wage|certified payroll|wage determination|1776|1773/i,
    reference: "Labor Code §§1771, 1773, 1776",
    action: "Price labor at the current DIR determination for the county and craft. Plan weekly certified payroll.",
  },
  {
    code: "APPRENTICES",
    topic: "Apprenticeship",
    test: /apprentic|1777\.5|das 140|das 142/i,
    reference: "Labor Code §1777.5",
    action: "Send DAS 140 within 10 days of award if the craft requires it. Budget the apprentice ratio.",
  },
  {
    code: "SUB_LISTING",
    topic: "Subcontractor listing",
    test: /subcontractor (list|listing)|list of subcontractors|4104|designation of subcontractors/i,
    reference: "Public Contract Code §4104",
    action: "List every sub over one-half of 1% of the bid (or $10,000 for streets and highways, if greater).",
  },
  {
    code: "SKILLED_TRAINED",
    topic: "Skilled and trained workforce",
    test: /skilled and trained|skilled & trained|2600|2601|2602/i,
    reference: "Public Contract Code §2600 et seq.",
    action: "Check whether the agency requires a skilled and trained workforce commitment and monthly reports.",
  },
  {
    code: "TRAFFIC_CONTROL",
    topic: "Traffic control and flaggers",
    test: /traffic control|lane closure|flagg|ca mutcd|construction area sign|detour/i,
    reference: "CA MUTCD Part 6; Title 8 §1599 (flaggers)",
    action: "Price a traffic control plan. Confirm flagger training records and high-visibility garments.",
  },
  {
    code: "HEAT",
    topic: "Heat illness prevention",
    test: /summer|june|july|august|september|heat|outdoor/i,
    reference: "Title 8 §3395",
    action: "Paving and slurry run in hot months. Confirm the written heat plan, water, shade, and crew training.",
  },
  {
    code: "SILICA",
    topic: "Respirable crystalline silica",
    test: /sawcut|saw ?cut|cold plane|grind|mill|concrete (removal|demo)|curb and gutter|core drill/i,
    reference: "Title 8 §1532.3",
    action: "Plan Table 1 controls (water or vacuum) for sawcutting, grinding, and milling. Note the competent person.",
  },
  {
    code: "LEAD",
    topic: "Lead in old striping or coatings",
    test: /remove (stripe|striping|marking)|stripe removal|lead|yellow (paint|traffic)/i,
    reference: "Title 8 §1532.1",
    action: "Older yellow traffic paint may contain lead. Test or treat removal as a lead task.",
  },
  {
    code: "EXCAVATION",
    topic: "Excavation and trenching",
    test: /excavat|trench|subgrade|base repair|5 ?(ft|feet)/i,
    reference: "Title 8 §§1540–1541.1",
    action: "If any cut reaches 5 ft, plan protective systems and the Cal/OSHA permit where required.",
  },
  {
    code: "CONFINED_SPACE",
    topic: "Confined spaces",
    test: /confined space|vault|manhole entry|catch basin entry/i,
    reference: "Title 8 confined space orders (construction: §1950 et seq.)",
    action: "Identify any entry work and the permit program before bid. Most adjust-to-grade work needs no entry.",
  },
  {
    code: "NIGHT_WORK",
    topic: "Night work",
    test: /night work|nighttime|night shift|work hours.*(p\.?m|night)|between \d{1,2}:\d{2} ?p/i,
    reference: "Title 8 §1523 (illumination)",
    action: "Price lighting plants and the premium-time differential. Recheck the traffic control plan for night.",
  },
  {
    code: "SCHOOL_SITE",
    topic: "Work on a school site",
    test: /school district|unified|elementary|high school|campus|students|education code|45125/i,
    reference: "Education Code §45125.2",
    action: "Plan for the district's fingerprinting or supervision option and its site access rules for students.",
  },
  {
    code: "HOT_MATERIALS",
    topic: "Hot asphalt and fumes",
    test: /hot mix|\bhma\b|overlay|crack seal|rubberized|asphalt concrete|tack coat/i,
    reference: "Title 8 §5155 (airborne contaminants); company IIPP §3203",
    action: "Cover burns and asphalt fume exposure in the job hazard analysis and the first tailgate.",
  },
  {
    code: "WILDFIRE_SMOKE",
    topic: "Wildfire smoke",
    test: /summer|fall|september|october|outdoor|wildfire/i,
    reference: "Title 8 §5141.1",
    action: "Outdoor crews need the AQI check and respirator plan during smoke events.",
  },
  {
    code: "IIPP",
    topic: "Written safety program",
    test: /safety program|iipp|injury and illness|3203|safety plan|site-specific safety/i,
    reference: "Title 8 §3203",
    action: "Attach the current IIPP revision or site-specific safety plan if the agency asks for it with the bid.",
  },
  {
    code: "EMR",
    topic: "Safety record or EMR threshold",
    test: /\bemr\b|experience modification|safety record|osha 300|prequalif/i,
    reference: "Agency prequalification terms",
    action: "Compare the company EMR and OSHA 300 history with the threshold stated in the bid documents.",
  },
];

const MONTHS = "(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)";
const DATE_RE = new RegExp(`(${MONTHS}\\.? \\d{1,2},? \\d{4}|\\b\\d{1,2}/\\d{1,2}/\\d{2,4}\\b)`, "gi");
const QTY_RE = /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(SF|SY|LF|TONS?|EA|LS|square feet|square yards|linear feet|lineal feet|tons?|each)\b/gi;
const UNIT_MAP: Record<string, string> = {
  sf: "SF",
  "square feet": "SF",
  sy: "SY",
  "square yards": "SY",
  lf: "LF",
  "linear feet": "LF",
  "lineal feet": "LF",
  ton: "TON",
  tons: "TON",
  ea: "EA",
  each: "EA",
  ls: "LS",
};

function clip(value: string, max = 220) {
  const single = value.replace(/\s+/g, " ").trim();
  return single.length > max ? `${single.slice(0, max - 1)}…` : single;
}

// A sentence boundary is a newline, or a period or semicolon followed by a capital letter.
// "4 in. 85,000 LF" is not a boundary.
const BOUNDARY = /\n|[.;]\s+(?=[A-Z])/g;

function boundaryBefore(text: string, index: number) {
  let start = 0;
  for (const match of text.matchAll(BOUNDARY)) {
    const end = (match.index ?? 0) + match[0].length;
    if (end > index) break;
    start = end;
  }
  return start;
}

function boundaryAfter(text: string, index: number) {
  const rest = text.slice(index);
  const match = new RegExp(BOUNDARY.source).exec(rest);
  return match ? index + match.index + (match[0] === "\n" ? 0 : 1) : text.length;
}

function sentenceAround(text: string, index: number) {
  return clip(text.slice(boundaryBefore(text, index), boundaryAfter(text, index)));
}

function unique(values: string[], max: number) {
  return [...new Set(values)].slice(0, max);
}

export function summarizeWithRules(text: string): BidSummary {
  const keyDates = unique([...text.matchAll(DATE_RE)].map((match) => sentenceAround(text, match.index ?? 0)), 8);
  const quantities = unique([...text.matchAll(QTY_RE)].map((match) => sentenceAround(text, match.index ?? 0)), 12);
  const licenses = unique(
    [...text.matchAll(/\b(class\s+["“]?[AB]["”]?|C-\d{1,2})\b[^.\n]{0,80}/gi)].map((match) => clip(match[0], 120)),
    6,
  );
  const bonds = unique(
    [...text.matchAll(/[^.\n]{0,80}\b(bid bond|bid security|performance bond|payment bond|bidder'?s security)\b[^.\n]{0,80}/gi)].map((match) =>
      clip(match[0], 160),
    ),
    6,
  );
  const notes: string[] = [];
  if (/mandatory\s+(pre-?bid|job ?walk)/i.test(text)) notes.push("Mandatory pre-bid meeting or job walk. Bids from non-attendees may be rejected.");
  if (/liquidated damages/i.test(text)) {
    const ld = /liquidated damages[^.\n]{0,120}/i.exec(text);
    notes.push(clip(ld ? ld[0] : "Liquidated damages apply."));
  }
  const working = /(\d+)\s*(working|calendar)\s*days/i.exec(text);
  if (working) notes.push(`Contract time: ${working[1]} ${working[2].toLowerCase()} days.`);
  if (/addend/i.test(text)) notes.push("Text mentions addenda. Acknowledge every addendum on the bid form.");
  const estimate = /engineer'?s estimate[^$\n]{0,40}\$\s?([\d,]+(?:\.\d{2})?)/i.exec(text);
  if (estimate) notes.push(`Engineer's estimate stated: $${estimate[1]}.`);
  const firstLine = text.split("\n").map((line) => line.trim()).find((line) => line.length > 8) ?? "";
  return { headline: clip(firstLine, 160), keyDates, quantities, licenses, bonds, notes };
}

export function flagsWithRules(text: string): SafetyFlag[] {
  return RULES.filter((rule) => rule.test.test(text)).map((rule) => {
    const match = rule.test.exec(text);
    return {
      code: rule.code,
      topic: rule.topic,
      why: match ? `Text mentions “${clip(sentenceAround(text, match.index), 140)}”` : "",
      reference: rule.reference,
      action: rule.action,
    };
  });
}

export function draftItemsWithRules(text: string): DraftItem[] {
  const items: DraftItem[] = [];
  const seen = new Set<string>();
  for (const match of text.matchAll(QTY_RE)) {
    const index = match.index ?? 0;
    const unit = UNIT_MAP[match[2].toLowerCase()] ?? match[2].toUpperCase();
    const quantity = Number(match[1].replace(/,/g, ""));
    if (!Number.isFinite(quantity) || quantity <= 0) continue;
    const line = text.slice(boundaryBefore(text, index), index + match[0].length);
    const guide = matchPriceGuide(line);
    if (!guide) continue;
    const sameUnit = guide.unit === unit || (guide.unit === "SF" && unit === "SY") || (guide.unit === "SY" && unit === "SF");
    if (!sameUnit) continue;
    let convertedQty = quantity;
    if (guide.unit === "SF" && unit === "SY") convertedQty = quantity * 9;
    if (guide.unit === "SY" && unit === "SF") convertedQty = Math.round((quantity / 9) * 100) / 100;
    const key = `${guide.code}-${convertedQty}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      description: guide.description,
      unit: guide.unit,
      quantity: convertedQty,
      unitPriceCents: guide.typicalCents,
      priceGuideCode: guide.code,
      basis: `Price guide typical ${guide.code}; quantity from “${clip(line, 100)}”${convertedQty !== quantity ? ` (converted from ${quantity} ${unit})` : ""}`,
    });
  }
  return items;
}

export function runRules(text: string): AssistResult {
  return { engine: "rules", summary: summarizeWithRules(text), flags: flagsWithRules(text), items: draftItemsWithRules(text) };
}

// --- Claude reading -------------------------------------------------------

const ClaudeOutput = z4.object({
  headline: z4.string(),
  keyDates: z4.array(z4.string()),
  quantities: z4.array(z4.string()),
  licenses: z4.array(z4.string()),
  bonds: z4.array(z4.string()),
  notes: z4.array(z4.string()),
  flags: z4.array(
    z4.object({
      topic: z4.string(),
      why: z4.string(),
      reference: z4.string(),
      action: z4.string(),
    }),
  ),
  items: z4.array(
    z4.object({
      description: z4.string(),
      unit: z4.string(),
      quantity: z4.number(),
      priceGuideCode: z4.string(),
      unitPriceDollars: z4.number(),
      basis: z4.string(),
    }),
  ),
});

const SYSTEM_PROMPT = `You help a California contractor's estimator read public-works bid documents (school districts, cities, counties, Caltrans).
Read the bid text and return:
- headline: one line naming the agency, project, and bid number if present.
- keyDates: bid due date and time, pre-bid or job walk (say if mandatory), question deadline, addenda dates, contract time. Quote the date as written.
- quantities: bid items or quantities stated in the text, quoted briefly.
- licenses, bonds: required CSLB license classes; bid security, performance and payment bond terms.
- notes: anything else that changes price or bid validity (liquidated damages, work windows, night work, allowances, alternates, prequalification, EMR thresholds).
- flags: safety and labor compliance topics the text raises for the crew or the bid, such as traffic control, heat illness, silica, lead, school site access, DIR registration, prevailing wage, apprenticeship, subcontractor listing, skilled and trained workforce. Give the California code section to start reading, and one action. Only flag what the text supports.
- items: proposed bid items with quantity and unit taken from the text. Choose priceGuideCode from the price guide below when one fits, else "". Price with the guide's typical value unless the text gives a reason to move within the low–high range, and say why in basis. Do not invent quantities that are not in the text.
Be brief and factual. This is a draft for a person to check against the documents; it is not legal advice.

Price guide (code | description | unit | low | typical | high, USD):
${PRICE_GUIDE.map((item) => `${item.code} | ${item.description} | ${item.unit} | ${(item.lowCents / 100).toFixed(2)} | ${(item.typicalCents / 100).toFixed(2)} | ${(item.highCents / 100).toFixed(2)}`).join("\n")}`;

export function assistantConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY) && process.env.BID_ASSIST_AI !== "off";
}

async function runClaude(text: string): Promise<AssistResult> {
  const client = new Anthropic();
  const response = await client.beta.messages.parse({
    model: BID_ASSIST_MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM_PROMPT,
    output_config: { effort: "medium", format: betaZodOutputFormat(ClaudeOutput) },
    messages: [{ role: "user", content: `<bid_text>\n${text}\n</bid_text>` }],
  });
  if (response.stop_reason === "refusal") throw new Error("assistant_refused");
  const parsed = response.parsed_output;
  if (!parsed) throw new Error("assistant_unparsed");
  return {
    engine: response.model ?? BID_ASSIST_MODEL,
    summary: {
      headline: clip(parsed.headline, 200),
      keyDates: parsed.keyDates.slice(0, 12).map((value) => clip(value)),
      quantities: parsed.quantities.slice(0, 20).map((value) => clip(value)),
      licenses: parsed.licenses.slice(0, 8).map((value) => clip(value)),
      bonds: parsed.bonds.slice(0, 8).map((value) => clip(value)),
      notes: parsed.notes.slice(0, 12).map((value) => clip(value, 300)),
    },
    flags: parsed.flags.slice(0, 20).map((flag, index) => ({
      code: `AI_${index + 1}`,
      topic: clip(flag.topic, 120),
      why: clip(flag.why, 300),
      reference: clip(flag.reference, 160),
      action: clip(flag.action, 300),
    })),
    items: parsed.items
      .filter((item) => Number.isFinite(item.quantity) && item.quantity > 0 && Number.isFinite(item.unitPriceDollars) && item.unitPriceDollars >= 0)
      .slice(0, 40)
      .map((item) => ({
        description: clip(item.description, 200),
        unit: clip(item.unit.toUpperCase(), 12),
        quantity: item.quantity,
        unitPriceCents: Math.round(item.unitPriceDollars * 100),
        priceGuideCode: priceGuideItem(item.priceGuideCode)?.code ?? null,
        basis: clip(item.basis, 300),
      })),
  };
}

// Rules always run. Claude's reading replaces the rules result when it succeeds;
// rules-engine flags Claude did not raise are kept so nothing is dropped.
export async function runBidAssist(text: string, options: { claude?: (text: string) => Promise<AssistResult> } = {}): Promise<AssistResult> {
  const input = text.slice(0, MAX_ASSIST_CHARS);
  const rules = runRules(input);
  const claude = options.claude ?? (assistantConfigured() ? runClaude : null);
  if (!claude) return rules;
  try {
    const ai = await claude(input);
    const aiTopics = ai.flags.map((flag) => flag.topic.toLowerCase());
    const extraRuleFlags = rules.flags.filter((flag) => !aiTopics.some((topic) => topic.includes(flag.topic.toLowerCase().split(" ")[0])));
    return { ...ai, flags: [...ai.flags, ...extraRuleFlags], items: ai.items.length ? ai.items : rules.items };
  } catch (error) {
    const reason = error instanceof Anthropic.APIError ? `API ${error.status ?? "error"}` : error instanceof Error ? error.message : "error";
    return { ...rules, warning: `Claude was not reached (${reason}). Showing the built-in rules result.` };
  }
}
