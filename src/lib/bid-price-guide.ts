// Estimator reference ranges for common California public-works pavement maintenance items.
// Planning figures for 2025–2026 prevailing-wage work on small and mid-size agency jobs
// (school districts, cities, Caltrans maintenance contracts). They are not quotes.
// Always check current supplier quotes, the DIR wage determination for the county and craft,
// and recent bid tabulations from the same agency before pricing a bid.

export type PriceGuideItem = {
  code: string;
  description: string;
  unit: string;
  lowCents: number;
  typicalCents: number;
  highCents: number;
  keywords: RegExp;
  note: string;
};

export const PRICE_GUIDE_REVISION = "2025–2026 CA prevailing-wage planning ranges (rev. 2026-12)";

export const PRICE_GUIDE: PriceGuideItem[] = [
  {
    code: "TC",
    description: "Traffic control and construction area signs",
    unit: "LS",
    lowCents: 250_000,
    typicalCents: 650_000,
    highCents: 1_800_000,
    keywords: /traffic control|construction area sign|lane closure|flagg/i,
    note: "Single-site school lot is low end. Arterial lane closures with flaggers or night work run high.",
  },
  {
    code: "WPC",
    description: "Water pollution control (BMPs / WPCP)",
    unit: "LS",
    lowCents: 150_000,
    typicalCents: 350_000,
    highCents: 800_000,
    keywords: /water pollution|\bbmp|swppp|wpcp|storm ?drain inlet protection/i,
    note: "Inlet protection, sweeping, and slurry washout. SWPPP-level projects (1 acre+) are priced separately.",
  },
  {
    code: "CRACK",
    description: "Crack seal, hot-applied rubberized (rout and clean)",
    unit: "LF",
    lowCents: 100,
    typicalCents: 165,
    highCents: 250,
    keywords: /crack ?seal|crack ?fill|rubberized/i,
    note: "Cracks up to 1 in. Wider cracks use mastic at a higher price.",
  },
  {
    code: "CRACKW",
    description: "Wide crack repair, mastic (over 1 in.)",
    unit: "LF",
    lowCents: 350,
    typicalCents: 550,
    highCents: 800,
    keywords: /mastic|wide crack/i,
    note: "Hand-applied. Quantities are often estimated, so check whether the item is unit price or allowance.",
  },
  {
    code: "SLURRY2",
    description: "Slurry seal, Type II",
    unit: "SF",
    lowCents: 28,
    typicalCents: 36,
    highCents: 48,
    keywords: /slurry(?! seal,? type iii)|type ii slurry/i,
    note: "Roughly $2.50–$4.30 per SY. Small or cut-up lots price at the high end.",
  },
  {
    code: "SLURRY3",
    description: "Slurry seal, Type III",
    unit: "SF",
    lowCents: 32,
    typicalCents: 42,
    highCents: 55,
    keywords: /type iii/i,
    note: "Heavier aggregate for bus lanes and arterials.",
  },
  {
    code: "MICRO",
    description: "Microsurfacing",
    unit: "SY",
    lowCents: 425,
    typicalCents: 575,
    highCents: 750,
    keywords: /micro-?surfac/i,
    note: "Caltrans and city arterial work. Usually night or off-peak.",
  },
  {
    code: "SEALCOAT",
    description: "Asphalt emulsion sealcoat (two coats)",
    unit: "SF",
    lowCents: 16,
    typicalCents: 24,
    highCents: 34,
    keywords: /seal ?coat/i,
    note: "Parking lots. Not a substitute for slurry where the spec calls for slurry.",
  },
  {
    code: "PATCH4",
    description: "Remove and replace asphalt (dig-out), 4 in.",
    unit: "SF",
    lowCents: 750,
    typicalCents: 1_100,
    highCents: 1_600,
    keywords: /dig-?out|remove and replace (ac|asphalt)|r ?& ?r|patch/i,
    note: "Includes sawcut, excavation, compaction, and HMA. Patches under 100 SF price high.",
  },
  {
    code: "PATCH6",
    description: "Remove and replace asphalt (dig-out), 6 in.",
    unit: "SF",
    lowCents: 1_000,
    typicalCents: 1_450,
    highCents: 2_000,
    keywords: /6 ?(in|inch|")\.? (ac|asphalt|patch|dig)/i,
    note: "Bus and truck lanes. Add base repair separately if specified.",
  },
  {
    code: "COLDPLANE",
    description: "Cold plane asphalt, 2 in.",
    unit: "SF",
    lowCents: 70,
    typicalCents: 110,
    highCents: 175,
    keywords: /cold plane|grind|mill/i,
    note: "Edge grind or full-width. Trucking and dump fees are the swing cost.",
  },
  {
    code: "HMA",
    description: "Hot mix asphalt (Type A), placed",
    unit: "TON",
    lowCents: 13_500,
    typicalCents: 16_500,
    highCents: 21_500,
    keywords: /hot mix|\bhma\b|overlay|asphalt concrete/i,
    note: "Plant distance and minimum tonnage drive price. Under 200 tons prices high.",
  },
  {
    code: "GRINDOVER",
    description: "Grind and overlay, 2 in. (combined)",
    unit: "SF",
    lowCents: 325,
    typicalCents: 425,
    highCents: 575,
    keywords: /grind and overlay|mill and (fill|overlay)/i,
    note: "Common for school and city parking lot rehab.",
  },
  {
    code: "FABRIC",
    description: "Paving fabric",
    unit: "SY",
    lowCents: 250,
    typicalCents: 375,
    highCents: 550,
    keywords: /fabric|geosynthetic|interlayer/i,
    note: "Placed under overlay.",
  },
  {
    code: "STRIPEP",
    description: "Striping, 4 in. paint (detail)",
    unit: "LF",
    lowCents: 30,
    typicalCents: 55,
    highCents: 90,
    keywords: /strip(e|ing)|traffic paint/i,
    note: "Two coats on new slurry. Parking stall layout counts as 4 in. detail.",
  },
  {
    code: "STRIPET",
    description: "Striping, 4 in. thermoplastic",
    unit: "LF",
    lowCents: 95,
    typicalCents: 140,
    highCents: 210,
    keywords: /thermoplastic|thermo/i,
    note: "Caltrans and city street work.",
  },
  {
    code: "LEGEND",
    description: "Pavement marking or legend, thermoplastic",
    unit: "EA",
    lowCents: 14_000,
    typicalCents: 25_000,
    highCents: 40_000,
    keywords: /legend|arrow|marking|stop bar|crosswalk/i,
    note: "Per arrow or word. Crosswalks are usually LF or SF items.",
  },
  {
    code: "ADA",
    description: "Accessible stall restripe with ISA symbol",
    unit: "EA",
    lowCents: 27_500,
    typicalCents: 45_000,
    highCents: 70_000,
    keywords: /accessible|\bada\b|isa symbol|van stall/i,
    note: "Striping and symbol only. Signs and path-of-travel work are separate items.",
  },
  {
    code: "CURBPAINT",
    description: "Curb paint",
    unit: "LF",
    lowCents: 100,
    typicalCents: 175,
    highCents: 275,
    keywords: /curb paint|red curb|painted curb/i,
    note: "Fire lane and loading zones. Stenciling adds cost.",
  },
  {
    code: "STOPS",
    description: "Wheel stop, remove and replace",
    unit: "EA",
    lowCents: 7_500,
    typicalCents: 11_500,
    highCents: 16_500,
    keywords: /wheel ?stop|car ?stop|parking bumper/i,
    note: "Concrete, pinned.",
  },
  {
    code: "STRIPEREM",
    description: "Remove striping (grind or blast)",
    unit: "LF",
    lowCents: 60,
    typicalCents: 110,
    highCents: 180,
    keywords: /remove (stripe|striping|marking)|stripe removal/i,
    note: "Older yellow paint may contain lead. Treat as a lead task until tested.",
  },
  {
    code: "ADJUST",
    description: "Adjust utility cover or valve to grade",
    unit: "EA",
    lowCents: 45_000,
    typicalCents: 75_000,
    highCents: 115_000,
    keywords: /adjust|to grade|manhole|valve (box|cover)/i,
    note: "Overlay projects. Confirm utility owner requirements.",
  },
  {
    code: "CURB",
    description: "Concrete curb and gutter, remove and replace",
    unit: "LF",
    lowCents: 5_500,
    typicalCents: 8_000,
    highCents: 11_500,
    keywords: /curb and gutter|curb & gutter/i,
    note: "Short runs price high. Sawcutting concrete is a silica task.",
  },
];

export function priceGuideItem(code: string | null | undefined) {
  if (!code) return null;
  return PRICE_GUIDE.find((item) => item.code === code) ?? null;
}

export function matchPriceGuide(text: string): PriceGuideItem | null {
  // The item named first in the phrase wins; on a tie, the longer (more specific) match wins.
  let best: { item: PriceGuideItem; index: number; length: number } | null = null;
  for (const item of PRICE_GUIDE) {
    const match = item.keywords.exec(text);
    if (!match) continue;
    const candidate = { item, index: match.index, length: match[0].length };
    if (!best || candidate.index < best.index || (candidate.index === best.index && candidate.length > best.length)) {
      best = candidate;
    }
  }
  return best?.item ?? null;
}
