import type {
  CanonicalGrievanceRow,
  ClusterAssociatedComplaint,
  ClusterGeoBreakdownItem,
  ClusterSizeBucket,
  ClusterTimelinePoint,
  DetectedCluster,
  DuplicateComplaintItem,
  DuplicateGroup,
  EmergingPatternAnalysis,
  EmergingPatternItem,
  IngestedDataset,
  PatternAnalysisConfig,
  PatternAnalysisResult,
  RecurrenceBucketItem,
  RelationshipExplanation,
  SemanticSimilarityPair,
  SimilarityConfidenceLevel,
  SimilarityScoreBreakdown,
  TimelineRecurrencePoint,
} from '../types/nidan';

export const DEFAULT_PATTERN_CONFIG: PatternAnalysisConfig = {
  semanticThresholdPct: 55,
  nearDuplicateThresholdPct: 90,
  duplicateTemporalWindowDays: 3,
  enforceDepartmentCategoryGuard: true,
};

const ENGLISH_STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'into',
  'about', 'after', 'before', 'between', 'under', 'over', 'near', 'along',
  'and', 'or', 'but', 'if', 'due', 'despite', 'per', 'via', 'this', 'that',
  'these', 'those', 'it', 'its', 'has', 'have', 'had', 'not', 'no', 'still',
  'causing', 'days', 'day', 'consecutive', 'prior', 'demo', 'ref', 'zone',
  'please', 'kindly', 'sir', 'madam', 'complaint', 'issue', 'problem', 'since',
]);

const HINDI_STOP_WORDS = new Set([
  // Devanagari stop words & auxiliary/filler fragments
  'में', 'से', 'के', 'की', 'का', 'को', 'है', 'हैं', 'था', 'थे', 'थी',
  'हो', 'होता', 'होती', 'होते', 'होने', 'होकर', 'रहा', 'रही', 'रहे',
  'पर', 'और', 'भी', 'नहीं', 'न', 'ना', 'ने', 'एक', 'इस', 'उस',
  'यह', 'वह', 'ये', 'वे', 'तक', 'लिए', 'गया', 'गई', 'गए', 'बाद',
  'बीच', 'साथ', 'पिछले', 'दिनों', 'दिन', 'आ', 'जा', 'पा', 'दे', 'ले',
  'कर', 'करने', 'करते', 'करना', 'जाते', 'जाता', 'जाती', 'रहता', 'रहती',
  'रहते', 'जिससे', 'जबकि', 'क्योंकि', 'लेकिन', 'परंतु', 'अतः', 'कृपया',
  'महोदय', 'द्वारा', 'एवं', 'तथा', 'ही', 'तो', 'जो', 'कि', 'सकता',
  'सकती', 'सकते', 'चाहिए', 'हुआ', 'हुई', 'हुए', 'वाला', 'वाली', 'वाले',
  'कोई', 'कुछ', 'सभी', 'बहुत', 'अधिक', 'बार', 'पूरा', 'सब',
  // Romanized Hindi / Hinglish filler words
  'hai', 'hain', 'ka', 'ki', 'ke', 'ko', 'me', 'mein', 'se', 'par', 'pe',
  'aur', 'bhi', 'nahi', 'nahin', 'na', 'ne', 'aa', 'ja', 'pa', 'ho', 'kar',
  'raha', 'rahi', 'rahe', 'gaya', 'gayi', 'gaye', 'tha', 'thi', 'liye',
  'ye', 'woh', 'wo', 'hua', 'hui', 'hue', 'wala', 'wali', 'wale', 'kya',
  'koi', 'kuch', 'sab', 'ab', 'jab', 'tab', 'toh', 'hi', 'ek',
]);

interface BilingualConceptRule {
  conceptKey: string;
  label: string;
  subtitle: string;
  compatibleCategories: string[];
  terms: string[];
}

/**
 * Separated bilingual domain taxonomy with 10 distinct service concepts
 * (plus Land Mutation & Welfare Disbursement) so unrelated concepts such as
 * Road Damage vs Drainage Blockage, Solid Waste vs Drainage, and
 * Transformer Issues vs Electricity Outages never cross-trigger.
 */
const BILINGUAL_CONCEPT_RULES: BilingualConceptRule[] = [
  {
    conceptKey: 'water_supply',
    label: 'Water Supply',
    subtitle: 'Pipeline Leak & Low Pressure',
    compatibleCategories: ['water', 'phe', 'drinking', 'jal', 'pipeline'],
    terms: ['पेयजल', 'आपूर्ति', 'पाइपलाइन', 'रिसाव', 'दबाव', 'जल', 'water', 'pressure', 'pipeline', 'leaking', 'sluice', 'valve'],
  },
  {
    conceptKey: 'road_damage',
    label: 'Road Damage',
    subtitle: 'Road Surface & Pothole Damage',
    compatibleCategories: ['road', 'highway', 'pothole', 'pwd', 'bridge'],
    terms: ['सड़क', 'गड्ढे', 'गड्ढा', 'उखड़', 'डामर', 'road', 'pothole', 'potholes', 'shoulder', 'washout', 'pavement', 'asphalt', 'highway'],
  },
  {
    conceptKey: 'drainage_blockage',
    label: 'Drainage Blockage',
    subtitle: 'Drainage & Culvert Blockage',
    compatibleCategories: ['drainage', 'drain', 'culvert', 'sewer', 'stormwater', 'nala', 'road & drainage'],
    terms: ['पुलिया', 'नाली', 'नाला', 'चोक', 'सीवर', 'drainage', 'drain', 'culvert', 'stormwater', 'choked', 'blocked', 'blockage', 'sewer'],
  },
  {
    conceptKey: 'waterlogging',
    label: 'Waterlogging',
    subtitle: 'Rainwater Accumulation & Waterlogging',
    compatibleCategories: ['waterlogging', 'drainage', 'flood', 'stormwater', 'road & drainage'],
    terms: ['जलभराव', 'बारिश', 'भराव', 'waterlogging', 'waterlogged', 'flooding', 'submerged', 'stagnant', 'inundation'],
  },
  {
    conceptKey: 'solid_waste_collection',
    label: 'Solid Waste Collection',
    subtitle: 'Solid Waste Collection & Bin Overflow',
    compatibleCategories: ['solid waste', 'waste', 'sanitation', 'garbage', 'cleanliness', 'swachh'],
    terms: ['कचरा', 'संग्रहण', 'कंटेनर', 'ओवरफ्लो', 'सफाई', 'वाहन', 'waste', 'garbage', 'bin', 'bins', 'overflowing', 'collection', 'sanitation', 'trash', 'transfer'],
  },
  {
    conceptKey: 'electricity_outages',
    label: 'Electricity Outages',
    subtitle: 'Feeder Tripping & Power Outage',
    compatibleCategories: ['power', 'energy', 'electricity', 'outage', 'feeder', 'discom'],
    terms: ['बिजली', 'फीडर', 'कृषि', 'पंप', 'ट्रिप', '11kv', 'कटौती', 'power', 'outage', 'feeder', 'tripping', 'blackout', 'electricity', 'voltage'],
  },
  {
    conceptKey: 'transformer_issues',
    label: 'Transformer Issues',
    subtitle: 'Transformer & DTR Fuse Failure',
    compatibleCategories: ['transformer', 'dtr', 'power', 'energy', 'electricity', 'outage'],
    terms: ['ट्रांसफार्मर', 'डीटीआर', 'फ्यूज', 'जला', 'ऑयल', 'transformer', 'dtr', 'fuse', 'substation', 'coil', 'burnt'],
  },
  {
    conceptKey: 'public_health',
    label: 'Public Health',
    subtitle: 'Public Health Clinic & Care',
    compatibleCategories: ['health', 'healthcare', 'clinic', 'hospital', 'medical'],
    terms: ['स्वास्थ्य', 'केंद्र', 'अस्पताल', 'चिकित्सा', 'डॉक्टर', 'ओपीडी', 'clinic', 'hospital', 'doctor', 'opd', 'medical', 'health', 'patient'],
  },
  {
    conceptKey: 'medicine_stockouts',
    label: 'Medicine Stockouts',
    subtitle: 'Essential Medicine Stockout',
    compatibleCategories: ['medicine', 'healthcare', 'health', 'pharmacy', 'supply', 'clinic'],
    terms: ['दवाइयों', 'दवाई', 'दवा', 'स्टॉक', 'बच्चों', 'समाप्त', 'stockout', 'medicine', 'medicines', 'antibiotics', 'pediatric', 'pharmacy', 'tablets', 'unavailable'],
  },
  {
    conceptKey: 'street_lighting',
    label: 'Street Lighting',
    subtitle: 'Streetlight Timer & Dark Stretch',
    compatibleCategories: ['street', 'lighting', 'light', 'lamp'],
    terms: ['स्ट्रीट', 'लाइट', 'टाइमर', 'रिले', 'अंधेरे', 'खंभे', 'streetlight', 'streetlights', 'led', 'dark', 'lamp', 'timer', 'relay'],
  },
  {
    conceptKey: 'land_mutation',
    label: 'Land Mutation',
    subtitle: 'Digital Khasra & Mutation Delay',
    compatibleCategories: ['land', 'mutation', 'revenue', 'khasra', 'record'],
    terms: ['भूमि', 'नामांतरण', 'खसरे', 'खसरा', 'तहसील', 'डिजिटल', 'प्रकरण', 'land', 'mutation', 'khasra', 'portal', 'tehsil'],
  },
  {
    conceptKey: 'welfare_pension',
    label: 'Welfare Disbursement',
    subtitle: 'Bank Merger & Pension DBT Rejection',
    compatibleCategories: ['welfare', 'pension', 'dbt', 'social', 'disbursement'],
    terms: ['पेंशन', 'सामाजिक', 'सुरक्षा', 'बैंक', 'खाते', 'विलय', 'राशि', 'pension', 'welfare', 'dbt', 'rejected', 'bank', 'ifsc', 'merged'],
  },
];

const TERM_TO_CONCEPTS = new Map<string, string[]>();
const CONCEPT_LABELS = new Map<string, string>();
const CONCEPT_BY_KEY = new Map<string, BilingualConceptRule>();
for (const rule of BILINGUAL_CONCEPT_RULES) {
  CONCEPT_LABELS.set(rule.conceptKey, rule.label);
  CONCEPT_BY_KEY.set(rule.conceptKey, rule);
  for (const term of rule.terms) {
    const existing = TERM_TO_CONCEPTS.get(term) ?? [];
    existing.push(rule.conceptKey);
    TERM_TO_CONCEPTS.set(term, existing);
  }
}

function isConceptCompatibleWithCategory(
  rule: BilingualConceptRule,
  primaryCategory: string,
  department: string
): boolean {
  const catLower = primaryCategory.trim().toLowerCase();
  const deptLower = department.trim().toLowerCase();
  if (catLower && catLower !== 'uncategorized') {
    return rule.compatibleCategories.some((kw) => catLower.includes(kw));
  }
  if (deptLower && deptLower !== 'unspecified') {
    return rule.compatibleCategories.some((kw) => deptLower.includes(kw));
  }
  return true;
}

function formatKeywordForTitle(token: string): string {
  if (/[\u0900-\u097F]/.test(token)) {
    return token;
  }
  if (/^(db|dbt|ifsc|led|dtr|11kv)$/i.test(token)) {
    return token.toUpperCase();
  }
  return token.charAt(0).toUpperCase() + token.slice(1);
}

export function parseCanonicalDateMs(raw: string): number | null {
  const value = raw.trim();
  if (!value) return null;

  let year: number;
  let month: number;
  let day: number;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const slashMatch = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(value);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (slashMatch) {
    day = Number(slashMatch[1]);
    month = Number(slashMatch[2]);
    year = Number(slashMatch[3]);
  } else {
    return null;
  }

  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

export function formatDateIsoFromMs(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function normalizeComplaintText(raw: string): string {
  return raw
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\u0900-\u097F\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeComplaintText(
  normalizedText: string,
  excludedDistrictTokens?: Set<string>
): string[] {
  if (!normalizedText) return [];
  const rawTokens = normalizedText.split(' ');
  const tokens: string[] = [];

  for (const tok of rawTokens) {
    if (!tok) continue;
    if (tok.length <= 1) continue;
    if (ENGLISH_STOP_WORDS.has(tok) || HINDI_STOP_WORDS.has(tok)) continue;
    if (excludedDistrictTokens && excludedDistrictTokens.has(tok)) continue;
    tokens.push(tok);
  }
  return tokens;
}

/**
 * Extracts clean descriptive keywords for cluster display and title synthesis,
 * filtering bilingual stop words and standalone bare numbers while preserving
 * meaningful location names and service-delivery terms.
 */
export function extractCleanDisplayKeywords(rows: CanonicalGrievanceRow[], limit = 8): string[] {
  const freq = new Map<string, number>();

  for (const row of rows) {
    const norm = normalizeComplaintText(row.complaint_text);
    const tokens = tokenizeComplaintText(norm);
    const seenInRow = new Set<string>();
    for (const tok of tokens) {
      if (/^\d+$/.test(tok)) continue;
      if (seenInRow.has(tok)) continue;
      seenInRow.add(tok);
      freq.set(tok, (freq.get(tok) ?? 0) + 1);
    }
  }

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([tok]) => tok);
}

export function extractCharNgrams(tokens: string[], n = 3): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokens) {
    if (token.length < n) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
      continue;
    }
    for (let i = 0; i <= token.length - n; i += 1) {
      const gram = token.slice(i, i + n);
      counts.set(gram, (counts.get(gram) ?? 0) + 1);
    }
  }
  return counts;
}

interface TextSignature {
  sigIndex: number;
  normalizedText: string;
  sampleOriginalText: string;
  tokens: string[];
  tokenSet: Set<string>;
  concepts: Set<string>;
  wordTfIdf: Map<string, number>;
  wordNorm: number;
  charTfIdf: Map<string, number>;
  charNorm: number;
  rows: CanonicalGrievanceRow[];
}

function buildDistrictTokenExclusionSet(rows: CanonicalGrievanceRow[]): Set<string> {
  const set = new Set<string>();
  for (const r of rows) {
    const dist = normalizeComplaintText(r.district);
    if (!dist) continue;
    for (const part of dist.split(' ')) {
      if (part.length > 2) set.add(part);
    }
  }
  return set;
}

function cosineSparse(
  vecA: Map<string, number>,
  normA: number,
  vecB: Map<string, number>,
  normB: number
): number {
  if (normA === 0 || normB === 0) return 0;
  const [smaller, larger] = vecA.size <= vecB.size ? [vecA, vecB] : [vecB, vecA];
  let dot = 0;
  for (const [k, vA] of smaller.entries()) {
    const vB = larger.get(k);
    if (vB !== undefined) {
      dot += vA * vB;
    }
  }
  return dot / (normA * normB);
}

function jaccardSets(a: Set<string>, b: Set<string>): { score: number; overlap: string[] } {
  if (a.size === 0 || b.size === 0) return { score: 0, overlap: [] };
  const overlap: string[] = [];
  for (const item of a) {
    if (b.has(item)) overlap.push(item);
  }
  const unionSize = a.size + b.size - overlap.length;
  return {
    score: unionSize > 0 ? overlap.length / unionSize : 0,
    overlap,
  };
}

function computeSignatureSimilarity(
  sigA: TextSignature,
  sigB: TextSignature
): SimilarityScoreBreakdown {
  if (sigA.normalizedText === sigB.normalizedText && sigA.normalizedText.length > 0) {
    return {
      overallPct: 100,
      wordTfIdfPct: 100,
      charNgramPct: 100,
      bilingualConceptPct: sigA.concepts.size > 0 ? 100 : 0,
      confidenceLevel: 'High',
      confidenceNote: 'Exact normalized text identity across tokens and character sequences.',
      isGlossaryOnly: false,
      matchedTerms: sigA.tokens.slice(0, 6),
      matchedConcepts: Array.from(sigA.concepts).map((k) => CONCEPT_LABELS.get(k) ?? k),
      evidenceSummary: '100% normalized text identity across tokens and character sequences.',
    };
  }

  const wordCos = cosineSparse(sigA.wordTfIdf, sigA.wordNorm, sigB.wordTfIdf, sigB.wordNorm);
  const charCos = cosineSparse(sigA.charTfIdf, sigA.charNorm, sigB.charTfIdf, sigB.charNorm);
  const conceptResult = jaccardSets(sigA.concepts, sigB.concepts);

  const matchedTerms: string[] = [];
  for (const tok of sigA.tokenSet) {
    if (sigB.tokenSet.has(tok) && matchedTerms.length < 8) {
      matchedTerms.push(tok);
    }
  }

  const matchedConceptLabels = conceptResult.overlap.map((k) => CONCEPT_LABELS.get(k) ?? k);
  const aDevanagari = /[\u0900-\u097F]/.test(sigA.normalizedText);
  const bDevanagari = /[\u0900-\u097F]/.test(sigB.normalizedText);
  const isCrossScript = aDevanagari !== bDevanagari;

  const isGlossaryOnly =
    wordCos < 0.01 && charCos < 0.01 && conceptResult.overlap.length > 0;

  let overallPct: number;
  let confidenceLevel: SimilarityConfidenceLevel;
  let confidenceNote: string;
  let evidenceSummary: string;

  if (isGlossaryOnly) {
    // Honest low combined score when lexical TF-IDF and char n-gram are both 0%:
    // Never inflate glossary-only matches to 78-92%.
    overallPct = Math.round(35 + 15 * conceptResult.score);
    confidenceLevel = 'Low';
    confidenceNote =
      'Glossary-only domain concept alignment (0% Word TF-IDF & 0% Char 3-gram overlap). Requires analyst verification.';
    evidenceSummary = `Domain Concept Match only (${matchedConceptLabels.join(', ')}) — 0% lexical TF-IDF and 0% char 3-gram similarity.`;
  } else if (isCrossScript) {
    const rawCross =
      conceptResult.overlap.length > 0
        ? Math.min(0.68, 0.4 * wordCos + 0.25 * charCos + 0.35 * conceptResult.score)
        : 0.5 * wordCos + 0.4 * charCos;
    overallPct = Math.round(rawCross * 100);
    confidenceLevel = wordCos >= 0.25 && charCos >= 0.25 ? 'Medium' : 'Low';
    confidenceNote =
      'Cross-script Hindi/English match combining shared alphanumeric tokens with bilingual domain glossary; analyst verification advised.';
    evidenceSummary =
      matchedConceptLabels.length > 0
        ? `Cross-script hybrid: TF-IDF ${Math.round(wordCos * 100)}% · Char 3-gram ${Math.round(charCos * 100)}% · Glossary ${Math.round(conceptResult.score * 100)}% (${matchedConceptLabels.join(', ')})`
        : `Cross-script lexical: TF-IDF ${Math.round(wordCos * 100)}% · Char 3-gram ${Math.round(charCos * 100)}%`;
  } else {
    const rawOverall = 0.5 * wordCos + 0.4 * charCos + 0.1 * conceptResult.score;
    overallPct = Math.round(rawOverall * 100);
    if (overallPct >= 75 && wordCos >= 0.5 && charCos >= 0.5) {
      confidenceLevel = 'High';
    } else if (overallPct >= 55 && (wordCos >= 0.25 || charCos >= 0.3)) {
      confidenceLevel = 'Medium';
    } else {
      confidenceLevel = 'Low';
    }
    confidenceNote =
      'Calibrated from Word TF-IDF (50%), Character 3-gram (40%), and Domain Concept overlap (10%).';

    const parts: string[] = [];
    if (matchedTerms.length > 0) {
      parts.push(`shared terms: ${matchedTerms.slice(0, 4).join(', ')}`);
    }
    if (matchedConceptLabels.length > 0) {
      parts.push(`domain concepts: ${matchedConceptLabels.join(', ')}`);
    }
    evidenceSummary =
      parts.length > 0
        ? `TF-IDF ${Math.round(wordCos * 100)}% · Char 3-gram ${Math.round(charCos * 100)}% (${parts.join('; ')})`
        : `Char 3-gram similarity ${Math.round(charCos * 100)}%`;
  }

  return {
    overallPct,
    wordTfIdfPct: Math.round(wordCos * 100),
    charNgramPct: Math.round(charCos * 100),
    bilingualConceptPct: Math.round(conceptResult.score * 100),
    confidenceLevel,
    confidenceNote,
    isGlossaryOnly,
    matchedTerms,
    matchedConcepts: matchedConceptLabels,
    evidenceSummary,
  };
}

function areMetadataCompatible(
  rowA: CanonicalGrievanceRow,
  rowB: CanonicalGrievanceRow,
  enforceGuard: boolean
): boolean {
  if (!enforceGuard) return true;

  const deptA = rowA.department.trim().toLowerCase();
  const deptB = rowB.department.trim().toLowerCase();
  if (deptA && deptB && deptA !== deptB) {
    return false;
  }

  const catA = rowA.category.trim().toLowerCase();
  const catB = rowB.category.trim().toLowerCase();
  if (catA && catB && catA !== catB) {
    return false;
  }

  return true;
}

class DisjointSet {
  private parent: number[];
  constructor(size: number) {
    this.parent = Array.from({ length: size }, (_, i) => i);
  }
  find(x: number): number {
    let root = x;
    while (this.parent[root] !== root) {
      root = this.parent[root];
    }
    let curr = x;
    while (curr !== root) {
      const next = this.parent[curr];
      this.parent[curr] = root;
      curr = next;
    }
    return root;
  }
  union(a: number, b: number): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent[rb] = ra;
    }
  }
}

function toDuplicateItem(
  row: CanonicalGrievanceRow,
  similarityPct: number,
  matchReason: string
): DuplicateComplaintItem {
  return {
    rowIndex: row.rowIndex,
    complaint_id: row.complaint_id || `ROW-${row.rowIndex}`,
    complaint_text: row.complaint_text,
    department: row.department,
    category: row.category,
    district: row.district,
    location: row.location,
    submission_date: row.submission_date,
    status: row.status,
    is_reopened: row.is_reopened === true || row.status.toLowerCase().includes('reopen'),
    repeat_count: row.repeat_count ?? 1,
    similarityPct,
    matchReason,
  };
}

interface GroupRecurrenceStats {
  firstReportedDate: string;
  latestReportedDate: string;
  temporalSpanDays: number | null;
  reportingIntervalsDays: number[];
  distinctDateCount: number;
  affectedLocations: string[];
  reopenedCount: number;
  totalRepeatSignals: number;
}

function computeGroupRecurrenceStats(rows: CanonicalGrievanceRow[]): GroupRecurrenceStats {
  const datedMs: number[] = [];
  const dateIsoSet = new Set<string>();
  const locSet = new Set<string>();
  let reopenedCount = 0;
  let totalRepeatSignals = 0;

  for (const r of rows) {
    if (r.is_reopened === true || r.status.toLowerCase().includes('reopen')) {
      reopenedCount += 1;
    }
    totalRepeatSignals += r.repeat_count ?? 1;
    const locLabel = [r.district.trim(), r.location.trim()].filter(Boolean).join(' · ');
    if (locLabel) locSet.add(locLabel);

    const ms = parseCanonicalDateMs(r.submission_date);
    if (ms !== null) {
      datedMs.push(ms);
      dateIsoSet.add(formatDateIsoFromMs(ms));
    }
  }

  datedMs.sort((a, b) => a - b);
  const intervals: number[] = [];
  for (let i = 1; i < datedMs.length; i += 1) {
    intervals.push(Math.round(((datedMs[i] - datedMs[i - 1]) / 86400000) * 10) / 10);
  }

  const firstReportedDate = datedMs.length > 0 ? formatDateIsoFromMs(datedMs[0]) : 'No valid date';
  const latestReportedDate =
    datedMs.length > 0 ? formatDateIsoFromMs(datedMs[datedMs.length - 1]) : 'No valid date';
  const temporalSpanDays =
    datedMs.length >= 2
      ? Math.round(((datedMs[datedMs.length - 1] - datedMs[0]) / 86400000) * 10) / 10
      : datedMs.length === 1
        ? 0
        : null;

  return {
    firstReportedDate,
    latestReportedDate,
    temporalSpanDays,
    reportingIntervalsDays: intervals,
    distinctDateCount: dateIsoSet.size,
    affectedLocations: Array.from(locSet),
    reopenedCount,
    totalRepeatSignals,
  };
}

function getLocationBucketKey(row: CanonicalGrievanceRow): {
  key: string | null;
  hasSpecificLocation: boolean;
} {
  const loc = normalizeComplaintText(row.location);
  const dist = normalizeComplaintText(row.district);
  if (loc) {
    return { key: `loc:${dist || 'any'}::${loc}`, hasSpecificLocation: true };
  }
  if (dist) {
    return { key: `dist:${dist}`, hasSpecificLocation: false };
  }
  return { key: null, hasSpecificLocation: false };
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return Math.round(sorted[mid] * 10) / 10;
  }
  return Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
}

function buildGeoBreakdown(
  rows: CanonicalGrievanceRow[],
  field: 'district' | 'location'
): ClusterGeoBreakdownItem[] {
  const map = new Map<string, { count: number; reopenedCount: number }>();
  for (const row of rows) {
    const val = row[field].trim() || 'Unspecified';
    const entry = map.get(val) ?? { count: 0, reopenedCount: 0 };
    entry.count += 1;
    if (row.is_reopened === true || row.status.toLowerCase().includes('reopen')) {
      entry.reopenedCount += 1;
    }
    map.set(val, entry);
  }
  return Array.from(map.entries())
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function computeRecurrenceBuckets(
  rows: CanonicalGrievanceRow[],
  clusteredRowIndices: Set<number>,
  field: 'category' | 'department' | 'district' | 'location',
  limit?: number
): RecurrenceBucketItem[] {
  const buckets = new Map<
    string,
    { total: number; recurring: number; reopened: number; clusterHits: number }
  >();

  for (const row of rows) {
    const rawKey = row[field].trim();
    const key = rawKey || 'Unspecified';
    const entry = buckets.get(key) ?? {
      total: 0,
      recurring: 0,
      reopened: 0,
      clusterHits: 0,
    };

    entry.total += 1;
    const isReopened = row.is_reopened === true || row.status.toLowerCase().includes('reopen');
    const isClustered = clusteredRowIndices.has(row.rowIndex);
    const hasRepeatSignal = (row.repeat_count ?? 1) > 1;

    if (isReopened) entry.reopened += 1;
    if (isClustered) entry.clusterHits += 1;
    if (isReopened || hasRepeatSignal || isClustered) {
      entry.recurring += 1;
    }

    buckets.set(key, entry);
  }

  const list: RecurrenceBucketItem[] = Array.from(buckets.entries())
    .map(([name, stats]) => ({
      name,
      totalComplaints: stats.total,
      recurringComplaints: stats.recurring,
      reopenedComplaints: stats.reopened,
      clusterAppearances: stats.clusterHits,
      repeatSharePct: stats.total > 0 ? Math.round((stats.recurring / stats.total) * 100) : 0,
    }))
    .sort((a, b) => b.recurringComplaints - a.recurringComplaints || b.totalComplaints - a.totalComplaints);

  return limit ? list.slice(0, limit) : list;
}

export function analyzeDatasetPatterns(
  dataset: IngestedDataset,
  partialConfig?: Partial<PatternAnalysisConfig>
): PatternAnalysisResult {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const config: PatternAnalysisConfig = {
    ...DEFAULT_PATTERN_CONFIG,
    ...partialConfig,
  };

  const validRows = dataset.rows.filter(
    (r) => !r.isEmptyRow && (r.complaint_text.trim().length > 0 || r.complaint_id.trim().length > 0)
  );
  const districtExclusions = buildDistrictTokenExclusionSet(validRows);

  // 1. Group identical normalized texts into unique signatures (scales cleanly to thousands of rows)
  const signatureByNormText = new Map<string, TextSignature>();
  const signatures: TextSignature[] = [];
  const rowToSignatureIdx = new Map<number, number>();

  for (const row of validRows) {
    const norm = normalizeComplaintText(row.complaint_text);
    const existing = norm ? signatureByNormText.get(norm) : undefined;
    if (existing) {
      existing.rows.push(row);
      rowToSignatureIdx.set(row.rowIndex, existing.sigIndex);
    } else {
      const tokens = tokenizeComplaintText(norm, districtExclusions);
      const tokenSet = new Set(tokens);
      const concepts = new Set<string>();
      for (const tok of tokenSet) {
        const mapped = TERM_TO_CONCEPTS.get(tok);
        if (mapped) {
          for (const c of mapped) concepts.add(c);
        }
      }
      const sig: TextSignature = {
        sigIndex: signatures.length,
        normalizedText: norm,
        sampleOriginalText: row.complaint_text,
        tokens,
        tokenSet,
        concepts,
        wordTfIdf: new Map(),
        wordNorm: 0,
        charTfIdf: new Map(),
        charNorm: 0,
        rows: [row],
      };
      if (norm) {
        signatureByNormText.set(norm, sig);
      }
      signatures.push(sig);
      rowToSignatureIdx.set(row.rowIndex, sig.sigIndex);
    }
  }

  // 2. Build TF-IDF vectors over unique text signatures + inverted index for O(N*K) candidate generation
  const numSigs = Math.max(1, signatures.length);
  const wordDf = new Map<string, number>();
  const charDf = new Map<string, number>();
  const sigCharMaps: Array<Map<string, number>> = [];

  for (const sig of signatures) {
    for (const tok of sig.tokenSet) {
      wordDf.set(tok, (wordDf.get(tok) ?? 0) + 1);
    }
    const cMap = extractCharNgrams(sig.tokens, 3);
    sigCharMaps.push(cMap);
    for (const gram of cMap.keys()) {
      charDf.set(gram, (charDf.get(gram) ?? 0) + 1);
    }
  }

  const invertedIndex = new Map<string, number[]>();

  signatures.forEach((sig, sIdx) => {
    const wordCounts = new Map<string, number>();
    for (const tok of sig.tokens) {
      wordCounts.set(tok, (wordCounts.get(tok) ?? 0) + 1);
    }
    let wSqSum = 0;
    for (const [tok, tf] of wordCounts.entries()) {
      const df = wordDf.get(tok) ?? 1;
      const idf = Math.log((numSigs + 1) / (df + 1)) + 1;
      const weight = (1 + Math.log(tf)) * idf;
      sig.wordTfIdf.set(tok, weight);
      wSqSum += weight * weight;

      // Index discriminative terms (ignore ultra-broad tokens unless small corpus)
      if (numSigs <= 40 || df / numSigs <= 0.6) {
        const list = invertedIndex.get(`w:${tok}`) ?? [];
        list.push(sIdx);
        invertedIndex.set(`w:${tok}`, list);
      }
    }
    sig.wordNorm = Math.sqrt(wSqSum);

    for (const cKey of sig.concepts) {
      const list = invertedIndex.get(`c:${cKey}`) ?? [];
      list.push(sIdx);
      invertedIndex.set(`c:${cKey}`, list);
    }

    const cMap = sigCharMaps[sIdx];
    let cSqSum = 0;
    for (const [gram, tf] of cMap.entries()) {
      const df = charDf.get(gram) ?? 1;
      const idf = Math.log((numSigs + 1) / (df + 1)) + 1;
      const weight = (1 + Math.log(tf)) * idf;
      sig.charTfIdf.set(gram, weight);
      cSqSum += weight * weight;
    }
    sig.charNorm = Math.sqrt(cSqSum);
  });

  // 3. Evaluate candidate signature pairs via inverted index
  const candidatePairs = new Set<string>();
  const sigSimilarityCache = new Map<string, SimilarityScoreBreakdown>();

  for (const posting of invertedIndex.values()) {
    if (posting.length < 2) continue;
    // Cap ultra-dense single-token postings at 250 signatures to guarantee bounded runtime on huge CSVs
    const bounded = posting.length > 250 ? posting.slice(0, 250) : posting;
    for (let i = 0; i < bounded.length; i += 1) {
      for (let j = i + 1; j < bounded.length; j += 1) {
        const a = bounded[i];
        const b = bounded[j];
        const key = a < b ? `${a}|${b}` : `${b}|${a}`;
        candidatePairs.add(key);
      }
    }
  }

  for (const key of candidatePairs) {
    const [aStr, bStr] = key.split('|');
    const a = Number(aStr);
    const b = Number(bStr);
    const sigA = signatures[a];
    const sigB = signatures[b];
    if (!sigA.normalizedText || !sigB.normalizedText) continue;
    sigSimilarityCache.set(key, computeSignatureSimilarity(sigA, sigB));
  }

  const getSigBreakdown = (sigIdxA: number, sigIdxB: number): SimilarityScoreBreakdown => {
    if (sigIdxA === sigIdxB) {
      return computeSignatureSimilarity(signatures[sigIdxA], signatures[sigIdxB]);
    }
    const key = sigIdxA < sigIdxB ? `${sigIdxA}|${sigIdxB}` : `${sigIdxB}|${sigIdxA}`;
    const cached = sigSimilarityCache.get(key);
    if (cached) return cached;
    const computed = computeSignatureSimilarity(signatures[sigIdxA], signatures[sigIdxB]);
    sigSimilarityCache.set(key, computed);
    return computed;
  };

  // 4. Temporal & Geographic Duplicate Classification vs. Recurring Service Issue Candidates
  // Never deletes/merges records, and never claims same citizen when citizen identity is absent.
  const duplicateGroups: DuplicateGroup[] = [];
  const recurringTextCandidates: DuplicateGroup[] = [];
  const potentialDuplicateRowSet = new Set<number>();
  const recurringTextRowSet = new Set<number>();
  let dupGroupSeq = 1;
  let recGroupSeq = 1;
  const DAY_MS = 86400000;
  const windowMs = Math.max(0, config.duplicateTemporalWindowDays) * DAY_MS;

  // Build text-similar buckets (>= nearDuplicateThresholdPct) with department/category consistency
  const nearDsu = new DisjointSet(signatures.length);
  for (let i = 0; i < signatures.length; i += 1) {
    // Same normalized text stays in its own signature already
    if (!signatures[i].normalizedText) continue;
  }
  for (const [key, breakdown] of sigSimilarityCache.entries()) {
    if (breakdown.overallPct >= config.nearDuplicateThresholdPct && breakdown.overallPct < 100) {
      const [aStr, bStr] = key.split('|');
      const a = Number(aStr);
      const b = Number(bStr);
      if (
        areMetadataCompatible(
          signatures[a].rows[0],
          signatures[b].rows[0],
          config.enforceDepartmentCategoryGuard
        )
      ) {
        nearDsu.union(a, b);
      }
    }
  }

  const textBucketMap = new Map<number, number[]>();
  for (let sIdx = 0; sIdx < signatures.length; sIdx += 1) {
    if (!signatures[sIdx].normalizedText) continue;
    const root = nearDsu.find(sIdx);
    const list = textBucketMap.get(root) ?? [];
    list.push(sIdx);
    textBucketMap.set(root, list);
  }

  for (const sigIndices of textBucketMap.values()) {
    const allBucketRows = sigIndices
      .flatMap((idx) => signatures[idx].rows)
      .sort((a, b) => a.rowIndex - b.rowIndex);
    if (allBucketRows.length < 2) continue;

    // Sub-group by department + category for strict metadata consistency
    const metaBuckets = new Map<string, CanonicalGrievanceRow[]>();
    for (const r of allBucketRows) {
      const mKey = `${r.department.trim().toLowerCase()}::${r.category.trim().toLowerCase()}`;
      const list = metaBuckets.get(mKey) ?? [];
      list.push(r);
      metaBuckets.set(mKey, list);
    }

    for (const metaRows of metaBuckets.values()) {
      if (metaRows.length < 2) continue;

      // 4a. Potential Duplicate Submission: same text + consistent location + consistent metadata + within temporal window
      const locBuckets = new Map<
        string,
        { hasSpecificLocation: boolean; rows: CanonicalGrievanceRow[] }
      >();
      for (const r of metaRows) {
        const locInfo = getLocationBucketKey(r);
        if (!locInfo.key) continue;
        const entry = locBuckets.get(locInfo.key) ?? {
          hasSpecificLocation: locInfo.hasSpecificLocation,
          rows: [],
        };
        entry.rows.push(r);
        locBuckets.set(locInfo.key, entry);
      }

      const rowsFlaggedInSingleDupWindow = new Set<number>();

      for (const locEntry of locBuckets.values()) {
        if (locEntry.rows.length < 2) continue;

        const dated = locEntry.rows
          .map((r) => ({ row: r, ms: parseCanonicalDateMs(r.submission_date) }))
          .filter((d): d is { row: CanonicalGrievanceRow; ms: number } => d.ms !== null)
          .sort((a, b) => a.ms - b.ms || a.row.rowIndex - b.row.rowIndex);

        // Greedy window clustering anchored at earliest ungrouped dated record
        let idx = 0;
        while (idx < dated.length) {
          const anchor = dated[idx];
          const windowRows: CanonicalGrievanceRow[] = [anchor.row];
          let nextIdx = idx + 1;
          while (nextIdx < dated.length && dated[nextIdx].ms - anchor.ms <= windowMs) {
            windowRows.push(dated[nextIdx].row);
            nextIdx += 1;
          }

          if (windowRows.length >= 2) {
            const anchorRow = windowRows[0];
            const anchorSig = rowToSignatureIdx.get(anchorRow.rowIndex) ?? sigIndices[0];
            const dupItems: DuplicateComplaintItem[] = [];
            let pctSum = 0;

            windowRows.forEach((r) => {
              potentialDuplicateRowSet.add(r.rowIndex);
              rowsFlaggedInSingleDupWindow.add(r.rowIndex);
            });

            for (const r of windowRows.slice(1)) {
              const rSig = rowToSignatureIdx.get(r.rowIndex) ?? sigIndices[0];
              const bd = getSigBreakdown(anchorSig, rSig);
              pctSum += bd.overallPct;
              dupItems.push(
                toDuplicateItem(
                  r,
                  bd.overallPct,
                  bd.overallPct === 100
                    ? `100% text match, same location (${r.location || r.district}), within ${config.duplicateTemporalWindowDays}-day window`
                    : `${bd.overallPct}% near-exact text match, same location, within ${config.duplicateTemporalWindowDays}-day window`
                )
              );
            }

            const avgSim = Math.round(pctSum / dupItems.length);
            const stats = computeGroupRecurrenceStats(windowRows);
            const spanLabel = `${stats.temporalSpanDays ?? 0} day(s) apart (<= ${config.duplicateTemporalWindowDays}-day threshold)`;
            const locNote = locEntry.hasSpecificLocation
              ? `Exact location match: ${anchorRow.district} · ${anchorRow.location}`
              : `District match (${anchorRow.district}); specific location field missing — verification required`;

            const explanation: RelationshipExplanation = {
              matchedBecause: `${windowRows.length} records share ${avgSim}% normalized text similarity in ${anchorRow.department || 'same department'} (${anchorRow.category || 'same category'}) within ${config.duplicateTemporalWindowDays} days.`,
              algorithmContribution:
                avgSim === 100
                  ? 'Normalized Text Identity (100%)'
                  : `Word TF-IDF + Char 3-gram (${avgSim}% combined)`,
              matchingBasis: 'Text-Based',
              temporalCondition: `Satisfied: ${spanLabel}.`,
              geographicCondition: `Satisfied: ${locNote}.`,
              verificationReason:
                'No citizen identity or original ticket-source metadata exists in the CSV; cannot confirm same citizen without analyst review.',
            };

            duplicateGroups.push({
              groupId: `DUP-${String(dupGroupSeq++).padStart(3, '0')}`,
              matchType: 'Potential Duplicate Submission',
              original: toDuplicateItem(anchorRow, 100, 'Window anchor submission'),
              duplicates: dupItems,
              averageSimilarityPct: avgSim,
              temporalSpanDays: stats.temporalSpanDays,
              firstReportedDate: stats.firstReportedDate,
              latestReportedDate: stats.latestReportedDate,
              reportingIntervalsDays: stats.reportingIntervalsDays,
              affectedLocations: stats.affectedLocations,
              reopenedCount: stats.reopenedCount,
              totalRepeatSignals: stats.totalRepeatSignals,
              locationConsistent: true,
              metadataConsistent: true,
              classificationReason: `Potential Duplicate Submission: ${avgSim}% text match, ${locNote}, ${spanLabel}. Citizen identity unavailable in CSV.`,
              matchingEvidence: `${windowRows.length} records within ${spanLabel} · ${locNote}.`,
              explanation,
              requiresHumanVerification: true,
            });
          }
          idx = nextIdx;
        }
      }

      // 4b. Recurring Service Issue Candidates (repeated text across separated dates or multiple locations)
      const allStats = computeGroupRecurrenceStats(metaRows);
      const exceedsTemporalWindow =
        allStats.temporalSpanDays !== null &&
        allStats.temporalSpanDays > config.duplicateTemporalWindowDays;
      const spansMultipleLocations = allStats.affectedLocations.length >= 2;
      const hasUncoveredMultiRows = metaRows.some((r) => !rowsFlaggedInSingleDupWindow.has(r.rowIndex));

      if (exceedsTemporalWindow || spansMultipleLocations || (hasUncoveredMultiRows && metaRows.length >= 2)) {
        const sortedRows = [...metaRows].sort((a, b) => {
          const da = parseCanonicalDateMs(a.submission_date) ?? Number.MAX_SAFE_INTEGER;
          const db = parseCanonicalDateMs(b.submission_date) ?? Number.MAX_SAFE_INTEGER;
          return da - db || a.rowIndex - b.rowIndex;
        });

        const anchorRow = sortedRows[0];
        const anchorSig = rowToSignatureIdx.get(anchorRow.rowIndex) ?? sigIndices[0];
        const recItems: DuplicateComplaintItem[] = [];
        let pctSum = 0;

        sortedRows.forEach((r) => recurringTextRowSet.add(r.rowIndex));

        for (const r of sortedRows.slice(1)) {
          const rSig = rowToSignatureIdx.get(r.rowIndex) ?? sigIndices[0];
          const bd = getSigBreakdown(anchorSig, rSig);
          pctSum += bd.overallPct;
          recItems.push(
            toDuplicateItem(
              r,
              bd.overallPct,
              `Same service issue text (${bd.overallPct}%) reported on ${r.submission_date || 'undated'} at ${r.location || r.district || 'unspecified location'}`
            )
          );
        }

        const avgSim = Math.round(pctSum / recItems.length);
        const spanText =
          allStats.temporalSpanDays !== null
            ? `${allStats.temporalSpanDays} days across ${allStats.distinctDateCount} date(s)`
            : 'date metadata incomplete';
        const geoReason = spansMultipleLocations
          ? `Spans ${allStats.affectedLocations.length} district/location zones (${allStats.affectedLocations.slice(0, 3).join(', ')})`
          : `Repeated at ${allStats.affectedLocations[0] || 'same service zone'}`;

        const whyNotDuplicate = exceedsTemporalWindow
          ? `Reports span ${allStats.temporalSpanDays} days (> ${config.duplicateTemporalWindowDays}-day duplicate window) — classified as Recurring Service Issue rather than duplicate submission.`
          : spansMultipleLocations
            ? `Identical service complaint across ${allStats.affectedLocations.length} distinct locations — reflects widespread recurring service failure rather than duplicate entry.`
            : 'Missing/incomplete submission dates prevent confirming duplicate window; classified as recurring issue candidate for review.';

        recurringTextCandidates.push({
          groupId: `REC-${String(recGroupSeq++).padStart(3, '0')}`,
          matchType: 'Recurring Service Issue',
          original: toDuplicateItem(anchorRow, 100, 'Earliest reported occurrence'),
          duplicates: recItems,
          averageSimilarityPct: avgSim,
          temporalSpanDays: allStats.temporalSpanDays,
          firstReportedDate: allStats.firstReportedDate,
          latestReportedDate: allStats.latestReportedDate,
          reportingIntervalsDays: allStats.reportingIntervalsDays,
          affectedLocations: allStats.affectedLocations,
          reopenedCount: allStats.reopenedCount,
          totalRepeatSignals: allStats.totalRepeatSignals,
          locationConsistent: !spansMultipleLocations,
          metadataConsistent: true,
          classificationReason: whyNotDuplicate,
          matchingEvidence: `${sortedRows.length} related reports (${allStats.firstReportedDate} → ${allStats.latestReportedDate}, ${spanText}) · ${allStats.reopenedCount} reopened · ${geoReason}.`,
          explanation: {
            matchedBecause: `${sortedRows.length} records describe the same ${anchorRow.category || 'service'} problem in ${anchorRow.department || 'same department'} (${avgSim}% text match).`,
            algorithmContribution:
              avgSim === 100
                ? 'Normalized Text Identity (100%)'
                : `Word TF-IDF + Char 3-gram (${avgSim}%)`,
            matchingBasis: 'Text-Based',
            temporalCondition: exceedsTemporalWindow
              ? `Outside ${config.duplicateTemporalWindowDays}-day duplicate threshold (${spanText}).`
              : `Temporal check: ${spanText}.`,
            geographicCondition: geoReason,
            verificationReason:
              'Confirm whether repeated complaints reflect ongoing unresolved service failure or distinct local incidents.',
          },
          requiresHumanVerification: true,
        });
      }
    }
  }

  // 4c. Duplicate Complaint IDs (audit record integrity regardless of text/date)
  const rowsById = new Map<string, CanonicalGrievanceRow[]>();
  for (const row of validRows) {
    const key = row.complaint_id.trim().toLowerCase();
    if (!key) continue;
    const list = rowsById.get(key) ?? [];
    list.push(row);
    rowsById.set(key, list);
  }

  for (const idRows of rowsById.values()) {
    if (idRows.length < 2) continue;
    const sorted = [...idRows].sort((a, b) => a.rowIndex - b.rowIndex);
    const anchor = sorted[0];
    const anchorSig = rowToSignatureIdx.get(anchor.rowIndex);
    const dupItems = sorted.slice(1).map((r) => {
      const rSig = rowToSignatureIdx.get(r.rowIndex);
      const sim =
        anchorSig !== undefined && rSig !== undefined
          ? getSigBreakdown(anchorSig, rSig).overallPct
          : 0;
      potentialDuplicateRowSet.add(r.rowIndex);
      return toDuplicateItem(
        r,
        sim,
        `Identical complaint_id "${anchor.complaint_id}" (text similarity ${sim}%)`
      );
    });
    potentialDuplicateRowSet.add(anchor.rowIndex);

    const avgSim =
      dupItems.length > 0
        ? Math.round(dupItems.reduce((acc, d) => acc + d.similarityPct, 0) / dupItems.length)
        : 0;
    const stats = computeGroupRecurrenceStats(sorted);

    duplicateGroups.push({
      groupId: `DUP-${String(dupGroupSeq++).padStart(3, '0')}`,
      matchType: 'Duplicate Complaint ID',
      original: toDuplicateItem(anchor, 100, `First occurrence of ID ${anchor.complaint_id}`),
      duplicates: dupItems,
      averageSimilarityPct: avgSim,
      temporalSpanDays: stats.temporalSpanDays,
      firstReportedDate: stats.firstReportedDate,
      latestReportedDate: stats.latestReportedDate,
      reportingIntervalsDays: stats.reportingIntervalsDays,
      affectedLocations: stats.affectedLocations,
      reopenedCount: stats.reopenedCount,
      totalRepeatSignals: stats.totalRepeatSignals,
      locationConsistent: stats.affectedLocations.length <= 1,
      metadataConsistent: true,
      classificationReason: `Identical complaint_id "${anchor.complaint_id}" appears ${sorted.length} times in the CSV.`,
      matchingEvidence: `Duplicate complaint_id "${anchor.complaint_id}" appears ${sorted.length} times in CSV (preserved non-destructively for audit).`,
      explanation: {
        matchedBecause: `Exact primary identifier collision on complaint_id "${anchor.complaint_id}".`,
        algorithmContribution: `Identifier Match (100% ID collision · ${avgSim}% text similarity)`,
        matchingBasis: 'Identifier Match',
        temporalCondition:
          stats.temporalSpanDays !== null
            ? `Submissions span ${stats.temporalSpanDays} day(s) (${stats.firstReportedDate} → ${stats.latestReportedDate}).`
            : 'One or more rows lack valid submission dates.',
        geographicCondition: `Found across ${stats.affectedLocations.length} location(s): ${stats.affectedLocations.join(', ') || 'Unspecified'}.`,
        verificationReason:
          'Verify whether repeated ID reflects CSV export duplication or a ticket re-entry overwrite; original records preserved untouched.',
      },
      requiresHumanVerification: true,
    });
  }

  // 5. Multilingual Semantic Similarity & Honest Glossary-Only Concept Pairs
  const semanticPairs: SemanticSimilarityPair[] = [];
  let pairSeq = 1;

  for (const [key, breakdown] of sigSimilarityCache.entries()) {
    const [aStr, bStr] = key.split('|');
    const sigA = signatures[Number(aStr)];
    const sigB = signatures[Number(bStr)];
    const rowA = sigA.rows[0];
    const rowB = sigB.rows[0];

    if (!areMetadataCompatible(rowA, rowB, config.enforceDepartmentCategoryGuard)) {
      continue;
    }

    const meetsSemanticThreshold = breakdown.overallPct >= config.semanticThresholdPct;
    const isConceptMatchCandidate =
      breakdown.bilingualConceptPct >= 50 && breakdown.matchedConcepts.length > 0;

    if (!meetsSemanticThreshold && !isConceptMatchCandidate) {
      continue;
    }

    const aDev = /[\u0900-\u097F]/.test(sigA.normalizedText);
    const bDev = /[\u0900-\u097F]/.test(sigB.normalizedText);
    const isCrossScript = aDev !== bDev;

    const classification: SemanticSimilarityPair['classification'] =
      breakdown.isGlossaryOnly || (isCrossScript && breakdown.wordTfIdfPct < 15 && breakdown.charNgramPct < 15)
        ? 'Domain Concept Match – Requires Verification'
        : 'Related Semantic Complaint';

    const matchingBasis: RelationshipExplanation['matchingBasis'] = breakdown.isGlossaryOnly
      ? 'Glossary-Based (Concept Only)'
      : breakdown.matchedConcepts.length > 0
        ? 'Hybrid (Text + Domain Glossary)'
        : 'Text-Based';

    const dateA = parseCanonicalDateMs(rowA.submission_date);
    const dateB = parseCanonicalDateMs(rowB.submission_date);
    const temporalCondition =
      dateA !== null && dateB !== null
        ? `Reported ${Math.round(Math.abs(dateB - dateA) / DAY_MS)} day(s) apart (${rowA.submission_date} vs ${rowB.submission_date}).`
        : 'One or both records lack valid submission dates.';

    const sameDistrict =
      rowA.district.trim().toLowerCase() === rowB.district.trim().toLowerCase();
    const sameLocation =
      rowA.location.trim().toLowerCase() === rowB.location.trim().toLowerCase() &&
      rowA.location.trim().length > 0;
    const geographicCondition = sameLocation
      ? `Same location: ${rowA.district} · ${rowA.location}.`
      : sameDistrict
        ? `Same district (${rowA.district}), different/missing locations (${rowA.location || 'N/A'} vs ${rowB.location || 'N/A'}).`
        : `Different districts (${rowA.district || 'N/A'} vs ${rowB.district || 'N/A'}).`;

    const isNearThreshold = breakdown.overallPct < config.semanticThresholdPct + 12;
    const missingCat = !rowA.category.trim() || !rowB.category.trim();

    let verificationReason =
      'Distinct wording describing similar service issues — confirm whether both represent the same recurring problem.';
    if (breakdown.isGlossaryOnly) {
      verificationReason =
        'Matched exclusively via Hindi-English domain concept glossary with 0% lexical/character overlap; cannot be treated as independently verified semantic similarity.';
    } else if (isCrossScript) {
      verificationReason =
        'Cross-script Hindi/English pair with limited shared tokens; human review required to verify semantic equivalence.';
    } else if (missingCat) {
      verificationReason = 'One or more records missing category metadata — verify scope.';
    } else if (isNearThreshold) {
      verificationReason = 'Score near configured similarity threshold — human confirmation advised.';
    }

    semanticPairs.push({
      pairId: `SEM-${String(pairSeq++).padStart(3, '0')}`,
      classification,
      sourceRowIndex: rowA.rowIndex,
      sourceId: rowA.complaint_id || `ROW-${rowA.rowIndex}`,
      sourceText: rowA.complaint_text,
      sourceLanguage: rowA.detectedLanguage,
      sourceDepartment: rowA.department,
      sourceCategory: rowA.category || 'Unspecified',
      sourceDistrict: rowA.district || 'Unspecified',
      sourceLocation: rowA.location || 'Unspecified',
      sourceDate: rowA.submission_date,
      targetRowIndex: rowB.rowIndex,
      targetId: rowB.complaint_id || `ROW-${rowB.rowIndex}`,
      targetText: rowB.complaint_text,
      targetLanguage: rowB.detectedLanguage,
      targetDepartment: rowB.department,
      targetCategory: rowB.category || 'Unspecified',
      targetDistrict: rowB.district || 'Unspecified',
      targetLocation: rowB.location || 'Unspecified',
      targetDate: rowB.submission_date,
      breakdown,
      explanation: {
        matchedBecause: breakdown.isGlossaryOnly
          ? `Shared bilingual domain concept (${breakdown.matchedConcepts.join(', ')}) inside ${rowA.department || 'same department'}.`
          : `Shared lexical/character patterns${breakdown.matchedTerms.length > 0 ? ` (${breakdown.matchedTerms.slice(0, 4).join(', ')})` : ''}${breakdown.matchedConcepts.length > 0 ? ` and domain concept (${breakdown.matchedConcepts.join(', ')})` : ''}.`,
        algorithmContribution: `Word TF-IDF ${breakdown.wordTfIdfPct}% · Char 3-gram ${breakdown.charNgramPct}% · Concept ${breakdown.bilingualConceptPct}% → Combined ${breakdown.overallPct}% (${breakdown.confidenceLevel} confidence)`,
        matchingBasis,
        temporalCondition,
        geographicCondition,
        verificationReason,
      },
      requiresHumanVerification: true,
      verificationReason,
    });
  }

  // Sort lexical semantic matches first by combined score, then concept-only matches
  semanticPairs.sort(
    (a, b) =>
      Number(a.breakdown.isGlossaryOnly) - Number(b.breakdown.isGlossaryOnly) ||
      b.breakdown.overallPct - a.breakdown.overallPct ||
      b.breakdown.wordTfIdfPct - a.breakdown.wordTfIdfPct
  );

  // 6. Recurring Service Issue Clustering (Connected components respecting Dept & Category guards)
  interface RowNodeBucket {
    nodeId: number;
    sigIndex: number;
    department: string;
    category: string;
    rows: CanonicalGrievanceRow[];
  }

  const bucketMap = new Map<string, RowNodeBucket>();
  const buckets: RowNodeBucket[] = [];

  for (const row of validRows) {
    const sIdx = rowToSignatureIdx.get(row.rowIndex);
    if (sIdx === undefined) continue;
    const deptKey = config.enforceDepartmentCategoryGuard
      ? row.department.trim().toLowerCase()
      : 'any';
    const catKey = config.enforceDepartmentCategoryGuard
      ? row.category.trim().toLowerCase()
      : 'any';
    const bKey = `${sIdx}::${deptKey}::${catKey}`;
    const existing = bucketMap.get(bKey);
    if (existing) {
      existing.rows.push(row);
    } else {
      const node: RowNodeBucket = {
        nodeId: buckets.length,
        sigIndex: sIdx,
        department: row.department.trim(),
        category: row.category.trim(),
        rows: [row],
      };
      bucketMap.set(bKey, node);
      buckets.push(node);
    }
  }

  const clusterDsu = new DisjointSet(buckets.length);

  for (let i = 0; i < buckets.length; i += 1) {
    const bA = buckets[i];
    for (let j = i + 1; j < buckets.length; j += 1) {
      const bB = buckets[j];
      if (config.enforceDepartmentCategoryGuard) {
        if (bA.department && bB.department && bA.department.toLowerCase() !== bB.department.toLowerCase()) {
          continue;
        }
        if (bA.category && bB.category && bA.category.toLowerCase() !== bB.category.toLowerCase()) {
          continue;
        }
      }

      if (bA.sigIndex === bB.sigIndex) {
        if (signatures[bA.sigIndex].normalizedText.length > 0) {
          clusterDsu.union(i, j);
        }
        continue;
      }

      const bd = getSigBreakdown(bA.sigIndex, bB.sigIndex);
      const missingCat = !bA.category || !bB.category;
      const requiredPct = missingCat
        ? Math.max(config.semanticThresholdPct, 65)
        : config.semanticThresholdPct;

      const sameDeptAndCat =
        bA.department &&
        bB.department &&
        bA.department.toLowerCase() === bB.department.toLowerCase() &&
        bA.category &&
        bB.category &&
        bA.category.toLowerCase() === bB.category.toLowerCase();

      const hasCompatibleConceptBridge =
        sameDeptAndCat &&
        bd.bilingualConceptPct >= 50 &&
        bd.matchedConcepts.some((label) => {
          const rule = BILINGUAL_CONCEPT_RULES.find((r) => r.label === label);
          return rule ? isConceptCompatibleWithCategory(rule, bA.category, bA.department) : false;
        });

      if (bd.overallPct >= requiredPct || hasCompatibleConceptBridge) {
        clusterDsu.union(i, j);
      }
    }
  }

  const groupedBuckets = new Map<number, RowNodeBucket[]>();
  for (let i = 0; i < buckets.length; i += 1) {
    const root = clusterDsu.find(i);
    const list = groupedBuckets.get(root) ?? [];
    list.push(buckets[i]);
    groupedBuckets.set(root, list);
  }

  const clusters: DetectedCluster[] = [];
  const clusteredRowIndices = new Set<number>();
  const rowToClusterId = new Map<number, string>();
  const allClusterIntervals: number[] = [];

  let clusterSeq = 1;
  const rawComponents = Array.from(groupedBuckets.values())
    .map((nodeList) => {
      const rows = nodeList.flatMap((n) => n.rows).sort((a, b) => a.rowIndex - b.rowIndex);
      return { nodeList, rows };
    })
    .filter((c) => c.rows.length >= 2)
    .sort((a, b) => b.rows.length - a.rows.length || a.rows[0].rowIndex - b.rows[0].rowIndex);

  for (const comp of rawComponents) {
    const clusterId = `CLU-${String(clusterSeq++).padStart(3, '0')}`;
    const rows = comp.rows;
    rows.forEach((r) => {
      clusteredRowIndices.add(r.rowIndex);
      rowToClusterId.set(r.rowIndex, clusterId);
    });

    const catCounts = new Map<string, number>();
    const deptCounts = new Map<string, number>();
    const rawConceptCounts = new Map<string, number>();
    const uniqueNormTexts = new Set<string>();

    for (const r of rows) {
      if (r.category.trim()) {
        catCounts.set(r.category.trim(), (catCounts.get(r.category.trim()) ?? 0) + 1);
      }
      if (r.department.trim()) {
        deptCounts.set(r.department.trim(), (deptCounts.get(r.department.trim()) ?? 0) + 1);
      }
      const sIdx = rowToSignatureIdx.get(r.rowIndex);
      if (sIdx !== undefined) {
        const sig = signatures[sIdx];
        if (sig.normalizedText) uniqueNormTexts.add(sig.normalizedText);
        for (const cKey of sig.concepts) {
          rawConceptCounts.set(cKey, (rawConceptCounts.get(cKey) ?? 0) + 1);
        }
      }
    }

    const primaryCategory =
      Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Uncategorized';
    const department =
      Array.from(deptCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Unspecified';

    const commonKeywords = extractCleanDisplayKeywords(rows, 8);
    const anchorRow = rows[0];
    const anchorSigIdx = rowToSignatureIdx.get(anchorRow.rowIndex) ?? 0;

    let simSum = 0;
    let reopenedCount = 0;
    let totalRepeatSignals = 0;
    let hasCrossScript = false;
    let hasGlossaryBridge = false;
    let hasMissingCategory = false;

    const anchorDevanagari = /[\u0900-\u097F]/.test(anchorRow.complaint_text);

    const associatedComplaints: ClusterAssociatedComplaint[] = rows.map((r, idx) => {
      const rSigIdx = rowToSignatureIdx.get(r.rowIndex) ?? anchorSigIdx;
      const bd = getSigBreakdown(anchorSigIdx, rSigIdx);
      const isReopened = r.is_reopened === true || r.status.toLowerCase().includes('reopen');
      if (isReopened) reopenedCount += 1;
      const repCount = r.repeat_count ?? 1;
      totalRepeatSignals += repCount;
      if (!r.category.trim()) hasMissingCategory = true;
      const rCrossScript = /[\u0900-\u097F]/.test(r.complaint_text) !== anchorDevanagari;
      if (rCrossScript) hasCrossScript = true;
      if (bd.isGlossaryOnly) hasGlossaryBridge = true;
      simSum += bd.overallPct;

      let matchTypeLabel: ClusterAssociatedComplaint['matchTypeLabel'] = 'Semantic Match';
      if (idx === 0) matchTypeLabel = 'Anchor Record';
      else if (bd.overallPct === 100) matchTypeLabel = 'Exact Text Match';
      else if (bd.overallPct >= config.nearDuplicateThresholdPct) matchTypeLabel = 'Near-Exact Match';
      else if (bd.isGlossaryOnly || rCrossScript) matchTypeLabel = 'Domain Concept Match (Verify)';

      return {
        rowIndex: r.rowIndex,
        complaint_id: r.complaint_id || `ROW-${r.rowIndex}`,
        complaint_text: r.complaint_text,
        category: r.category || 'Unspecified',
        department: r.department || 'Unspecified',
        district: r.district || 'Unspecified',
        location: r.location || 'Unspecified',
        submission_date: r.submission_date,
        resolution_date: r.resolution_date,
        status: r.status || 'Unknown',
        is_reopened: isReopened,
        repeat_count: repCount,
        detectedLanguage: r.detectedLanguage,
        similarityToClusterPct: bd.overallPct,
        matchTypeLabel,
      };
    });

    const datedTimestamps: number[] = [];
    const timelineMap = new Map<string, { count: number; reopenedCount: number }>();
    for (const r of rows) {
      const ms = parseCanonicalDateMs(r.submission_date);
      if (ms === null) continue;
      datedTimestamps.push(ms);
      const iso = formatDateIsoFromMs(ms);
      const item = timelineMap.get(iso) ?? { count: 0, reopenedCount: 0 };
      item.count += 1;
      if (r.is_reopened === true || r.status.toLowerCase().includes('reopen')) {
        item.reopenedCount += 1;
      }
      timelineMap.set(iso, item);
    }

    datedTimestamps.sort((a, b) => a - b);
    const firstReportedDate =
      datedTimestamps.length > 0 ? formatDateIsoFromMs(datedTimestamps[0]) : 'No valid date';
    const latestReportedDate =
      datedTimestamps.length > 0
        ? formatDateIsoFromMs(datedTimestamps[datedTimestamps.length - 1])
        : 'No valid date';
    const spanDays =
      datedTimestamps.length >= 2
        ? Math.round(((datedTimestamps[datedTimestamps.length - 1] - datedTimestamps[0]) / DAY_MS) * 10) / 10
        : datedTimestamps.length === 1
          ? 0
          : null;

    const clusterIntervals: number[] = [];
    for (let i = 1; i < datedTimestamps.length; i += 1) {
      const diffDays = Math.round(((datedTimestamps[i] - datedTimestamps[i - 1]) / DAY_MS) * 10) / 10;
      clusterIntervals.push(diffDays);
      allClusterIntervals.push(diffDays);
    }

    const avgIntervalDays =
      clusterIntervals.length > 0
        ? Math.round((clusterIntervals.reduce((a, b) => a + b, 0) / clusterIntervals.length) * 10) / 10
        : null;
    const minIntervalDays =
      clusterIntervals.length > 0 ? Math.min(...clusterIntervals) : null;
    const maxIntervalDays =
      clusterIntervals.length > 0 ? Math.max(...clusterIntervals) : null;

    const timeline: ClusterTimelinePoint[] = Array.from(timelineMap.entries())
      .map(([date, stats]) => ({ date, ...stats }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const averageSimilarityPct = Math.round(simSum / rows.length);
    const compatibleConceptRules = Array.from(rawConceptCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([key]) => CONCEPT_BY_KEY.get(key))
      .filter(
        (rule): rule is BilingualConceptRule =>
          Boolean(rule) && isConceptCompatibleWithCategory(rule!, primaryCategory, department)
      );

    const matchedConcepts = compatibleConceptRules.map((r) => r.label);
    const categoryWords = new Set(
      normalizeComplaintText(primaryCategory)
        .split(' ')
        .filter((w) => w.length > 1)
    );
    const nonRedundantKeywords = commonKeywords.filter((kw) => !categoryWords.has(kw));
    const titleKeywords = (nonRedundantKeywords.length > 0 ? nonRedundantKeywords : commonKeywords)
      .slice(0, 3)
      .map(formatKeywordForTitle)
      .join(', ');

    const clusterName =
      compatibleConceptRules.length > 0
        ? `${primaryCategory}: ${compatibleConceptRules[0].subtitle}`
        : titleKeywords
          ? `${primaryCategory}: ${titleKeywords}`
          : `${primaryCategory} (${clusterId})`;

    const issueBasis: DetectedCluster['issueBasis'] =
      uniqueNormTexts.size <= 1 ? 'Repeated Text Across Dates' : 'Repeated Real-World Service Issue';

    const requiresHumanVerification =
      hasCrossScript || hasGlossaryBridge || hasMissingCategory || averageSimilarityPct < 75;

    const verificationNote = hasGlossaryBridge
      ? 'Includes cross-script Hindi/English complaints aligned via bilingual domain concepts (requires human verification).'
      : hasCrossScript
        ? 'Cluster combines Hindi & English records via hybrid token + domain concept alignment; analyst confirmation recommended.'
        : hasMissingCategory
          ? 'Includes record(s) with missing category metadata grouped above strict 65% threshold.'
          : 'Grouped within same department & category using deterministic TF-IDF + char 3-gram similarity.';

    const districtsGeo = buildGeoBreakdown(rows, 'district');
    const locationsGeo = buildGeoBreakdown(rows, 'location');

    const evidenceSummary = `Grouped ${rows.length} ${issueBasis.toLowerCase()} records in ${department} (${primaryCategory}) spanning ${firstReportedDate} → ${latestReportedDate}${
      matchedConcepts.length > 0 ? ` aligned on ${matchedConcepts.join(', ')}` : ''
    }. District tokens excluded from text similarity.`;

    const explanation: RelationshipExplanation = {
      matchedBecause: `${rows.length} reports in ${department} (${primaryCategory}) share ${
        uniqueNormTexts.size <= 1
          ? 'identical normalized grievance text across multiple reporting dates/locations'
          : 'similar lexical patterns and/or compatible domain concepts'
      }.`,
      algorithmContribution: hasCrossScript
        ? `Mean calibrated similarity ${averageSimilarityPct}% (TF-IDF + Char 3-gram + Bilingual Domain Concepts)`
        : `Mean text similarity ${averageSimilarityPct}% (Word TF-IDF + Char 3-gram)`,
      matchingBasis:
        hasGlossaryBridge || hasCrossScript
          ? 'Hybrid (Text + Domain Glossary)'
          : 'Text-Based',
      temporalCondition:
        spanDays !== null
          ? `Spans ${spanDays} day(s) (${firstReportedDate} → ${latestReportedDate}), mean gap ${avgIntervalDays ?? 'N/A'}d.`
          : 'Insufficient valid submission dates for interval calculation.',
      geographicCondition: `${districtsGeo.length} district(s) and ${locationsGeo.length} location(s) affected (top: ${locationsGeo.slice(0, 2).map((l) => l.name).join(', ') || 'Unspecified'}).`,
      verificationReason: verificationNote,
    };

    clusters.push({
      clusterId,
      classification: 'Recurring Service Issue',
      issueBasis,
      clusterName,
      primaryCategory,
      department,
      complaintCount: rows.length,
      affectedDistricts: districtsGeo,
      affectedLocations: locationsGeo,
      firstReportedDate,
      latestReportedDate,
      spanDays,
      reportingIntervalsDays: clusterIntervals,
      minIntervalDays,
      maxIntervalDays,
      reopenedCount,
      reopenRatePct: Math.round((reopenedCount / rows.length) * 100),
      totalRepeatSignals,
      avgRepeatCount: Math.round((totalRepeatSignals / rows.length) * 10) / 10,
      avgIntervalDays,
      averageSimilarityPct,
      commonKeywords,
      matchedConcepts,
      evidenceSummary,
      explanation,
      requiresHumanVerification,
      verificationNote,
      timeline,
      complaints: associatedComplaints,
    });
  }

  // 7. Recurrence Distributions & Timeline
  const byCategory = computeRecurrenceBuckets(validRows, clusteredRowIndices, 'category');
  const byDepartment = computeRecurrenceBuckets(validRows, clusteredRowIndices, 'department');
  const byDistrict = computeRecurrenceBuckets(validRows, clusteredRowIndices, 'district');
  const byLocation = computeRecurrenceBuckets(validRows, clusteredRowIndices, 'location', 15);

  const timelineTotals = new Map<
    string,
    { total: number; clustered: number; reopened: number; exactDuplicates: number }
  >();
  let reopenedComplaintCount = 0;

  for (const r of validRows) {
    const isReopened = r.is_reopened === true || r.status.toLowerCase().includes('reopen');
    if (isReopened) reopenedComplaintCount += 1;

    const ms = parseCanonicalDateMs(r.submission_date);
    if (ms === null) continue;
    const iso = formatDateIsoFromMs(ms);
    const entry = timelineTotals.get(iso) ?? {
      total: 0,
      clustered: 0,
      reopened: 0,
      exactDuplicates: 0,
    };
    entry.total += 1;
    if (clusteredRowIndices.has(r.rowIndex)) entry.clustered += 1;
    if (isReopened) entry.reopened += 1;
    if (potentialDuplicateRowSet.has(r.rowIndex)) entry.exactDuplicates += 1;
    timelineTotals.set(iso, entry);
  }

  const timeline: TimelineRecurrencePoint[] = Array.from(timelineTotals.entries())
    .map(([date, stats]) => ({ date, ...stats }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const sizeBucketsMap = new Map<string, { clusterCount: number; complaintCount: number }>([
    ['2–4 records', { clusterCount: 0, complaintCount: 0 }],
    ['5–9 records', { clusterCount: 0, complaintCount: 0 }],
    ['10–19 records', { clusterCount: 0, complaintCount: 0 }],
    ['20+ records', { clusterCount: 0, complaintCount: 0 }],
  ]);

  for (const c of clusters) {
    const bucketKey =
      c.complaintCount >= 20
        ? '20+ records'
        : c.complaintCount >= 10
          ? '10–19 records'
          : c.complaintCount >= 5
            ? '5–9 records'
            : '2–4 records';
    const b = sizeBucketsMap.get(bucketKey)!;
    b.clusterCount += 1;
    b.complaintCount += c.complaintCount;
  }

  const clusterSizes: ClusterSizeBucket[] = Array.from(sizeBucketsMap.entries()).map(
    ([bucket, stats]) => ({
      bucket,
      clusterCount: stats.clusterCount,
      complaintCount: stats.complaintCount,
    })
  );

  // 8. Emerging Pattern Detection (Period-over-Period over real submission dates)
  const datedRows: Array<{ row: CanonicalGrievanceRow; ms: number }> = [];
  const distinctDateSet = new Set<string>();
  for (const r of validRows) {
    const ms = parseCanonicalDateMs(r.submission_date);
    if (ms !== null) {
      datedRows.push({ row: r, ms });
      distinctDateSet.add(formatDateIsoFromMs(ms));
    }
  }

  let emerging: EmergingPatternAnalysis;
  if (datedRows.length < 4 || distinctDateSet.size < 2) {
    emerging = {
      hasSufficientHistory: false,
      insufficientReason:
        'Insufficient historical submission dates in the uploaded CSV (requires at least 4 valid dated records spanning 2 or more distinct dates to compare recent vs. earlier frequency).',
      previousPeriodLabel: 'N/A',
      recentPeriodLabel: 'N/A',
      datedRecordCount: datedRows.length,
      distinctDateCount: distinctDateSet.size,
      patterns: [],
    };
  } else {
    datedRows.sort((a, b) => a.ms - b.ms);
    const minMs = datedRows[0].ms;
    const maxMs = datedRows[datedRows.length - 1].ms;
    const spanDays = (maxMs - minMs) / (1000 * 60 * 60 * 24);

    if (spanDays < 2) {
      emerging = {
        hasSufficientHistory: false,
        insufficientReason:
          'Date span is narrower than 2 days; upload multi-day or multi-week grievance records to detect emerging period-over-period shifts.',
        previousPeriodLabel: formatDateIsoFromMs(minMs),
        recentPeriodLabel: formatDateIsoFromMs(maxMs),
        datedRecordCount: datedRows.length,
        distinctDateCount: distinctDateSet.size,
        patterns: [],
      };
    } else {
      const DAY_MS = 86400000;
      const totalSpanDays = Math.round((maxMs - minMs) / DAY_MS);
      const prevHalfDays = Math.floor(totalSpanDays / 2);
      const previousEndMs = minMs + prevHalfDays * DAY_MS;
      const recentStartMs = previousEndMs + DAY_MS;

      const previousPeriodLabel = `${formatDateIsoFromMs(minMs)} to ${formatDateIsoFromMs(previousEndMs)}`;
      const recentPeriodLabel = `${formatDateIsoFromMs(recentStartMs)} to ${formatDateIsoFromMs(maxMs)}`;

      interface EmergingAccumulator {
        issueName: string;
        department: string;
        category: string;
        totalClusterRecords: number;
        previousCount: number;
        recentCount: number;
        reopenedRecent: number;
        reopenedTotal: number;
        districtCounts: Map<string, number>;
        locationCounts: Map<string, number>;
        recentIds: string[];
        earlierIds: string[];
      }

      const accMap = new Map<string, EmergingAccumulator>();
      const clusterById = new Map(clusters.map((c) => [c.clusterId, c]));

      for (const { row, ms } of datedRows) {
        const cId = rowToClusterId.get(row.rowIndex);
        const cluster = cId ? clusterById.get(cId) : undefined;
        const groupKey = cluster
          ? `cluster:${cluster.clusterId}`
          : `meta:${row.department || 'Unspecified'}::${row.category || 'General'}`;

        const acc: EmergingAccumulator = accMap.get(groupKey) ?? {
          issueName: cluster
            ? cluster.clusterName
            : `${row.category || 'General'}: ${extractCleanDisplayKeywords([row], 3).map(formatKeywordForTitle).join(', ') || (row.department || 'Unspecified')}`,
          department: cluster ? cluster.department : row.department || 'Unspecified',
          category: cluster ? cluster.primaryCategory : row.category || 'Uncategorized',
          totalClusterRecords: cluster ? cluster.complaintCount : 0,
          previousCount: 0,
          recentCount: 0,
          reopenedRecent: 0,
          reopenedTotal: 0,
          districtCounts: new Map(),
          locationCounts: new Map(),
          recentIds: [],
          earlierIds: [],
        };

        const isReopened = row.is_reopened === true || row.status.toLowerCase().includes('reopen');
        if (isReopened) {
          acc.reopenedTotal += 1;
        }

        const evidenceId = row.complaint_id.trim() || `ROW-${row.rowIndex}`;
        if (ms <= previousEndMs) {
          acc.previousCount += 1;
          acc.earlierIds.push(evidenceId);
        } else {
          acc.recentCount += 1;
          if (isReopened) {
            acc.reopenedRecent += 1;
          }
          acc.recentIds.push(evidenceId);
        }

        if (row.district.trim()) {
          acc.districtCounts.set(
            row.district.trim(),
            (acc.districtCounts.get(row.district.trim()) ?? 0) + 1
          );
        }
        if (row.location.trim()) {
          acc.locationCounts.set(
            row.location.trim(),
            (acc.locationCounts.get(row.location.trim()) ?? 0) + 1
          );
        }

        accMap.set(groupKey, acc);
      }

      const emergingPatterns: EmergingPatternItem[] = [];
      let emSeq = 1;

      for (const acc of accMap.values()) {
        const absoluteIncrease = acc.recentCount - acc.previousCount;
        const isIncreasing = absoluteIncrease > 0;
        const isNewRecentSurge = acc.previousCount === 0 && acc.recentCount >= 2;
        if (!isIncreasing && !isNewRecentSurge) continue;

        const percentageChange =
          acc.previousCount > 0
            ? Math.round((absoluteIncrease / acc.previousCount) * 100)
            : null;
        const changeLabel =
          percentageChange !== null
            ? `+${percentageChange}% (+${absoluteIncrease})`
            : `New (+${acc.recentCount} recent)`;

        // Multi-factor priority scoring with minimum sample-size safeguards
        let priorityLevel: EmergingPatternItem['priorityLevel'];
        let priorityReason: string;

        if (acc.previousCount === 0 && acc.recentCount < 3) {
          priorityLevel = 'Insufficient Data';
          priorityReason = `Only ${acc.recentCount} recent complaint(s) with 0 earlier-period records; baseline too small to confirm sustained growth.`;
        } else if (
          acc.recentCount >= 8 &&
          absoluteIncrease >= 4 &&
          ((percentageChange !== null && percentageChange >= 40) || acc.reopenedRecent >= 3 || acc.recentCount >= 10)
        ) {
          priorityLevel = 'Critical';
          priorityReason = `Sustained high-volume surge: ${acc.previousCount} → ${acc.recentCount} (+${absoluteIncrease}, ${percentageChange !== null ? `+${percentageChange}%` : 'new surge'}) with ${acc.reopenedRecent} reopened in recent window.`;
        } else if (
          acc.recentCount >= 6 &&
          absoluteIncrease >= 3 &&
          acc.reopenedRecent >= 3 &&
          percentageChange !== null &&
          percentageChange >= 30
        ) {
          priorityLevel = 'Critical';
          priorityReason = `High reopen escalation (${acc.reopenedRecent} reopened) paired with +${absoluteIncrease} (${percentageChange}%) growth (${acc.previousCount} → ${acc.recentCount}).`;
        } else if (
          acc.recentCount >= 5 &&
          absoluteIncrease >= 2 &&
          ((percentageChange !== null && percentageChange >= 25) || acc.reopenedRecent >= 2 || acc.previousCount === 0)
        ) {
          priorityLevel = 'High';
          priorityReason = `Substantial increase (${acc.previousCount} → ${acc.recentCount}, +${absoluteIncrease}) with ${acc.reopenedRecent} reopened recent case(s).`;
        } else if (
          (acc.recentCount >= 4 && absoluteIncrease >= 2) ||
          (acc.recentCount >= 3 && absoluteIncrease >= 1 && (acc.reopenedRecent >= 1 || (percentageChange !== null && percentageChange >= 25 && acc.previousCount >= 3)))
        ) {
          priorityLevel = 'Medium';
          priorityReason = `Moderate growth (${acc.previousCount} → ${acc.recentCount}, +${absoluteIncrease}) meeting minimum volume threshold for monitoring.`;
        } else {
          priorityLevel = 'Low';
          priorityReason = `Small sample-size increase (${acc.previousCount} → ${acc.recentCount}, +${absoluteIncrease}${percentageChange !== null ? `, +${percentageChange}%` : ''}); capped at Low priority by minimum sample-size safeguard.`;
        }

        const topDistricts = Array.from(acc.districtCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 2)
          .map(([d]) => d);
        const topLocation = Array.from(acc.locationCounts.entries())
          .sort((a, b) => b[1] - a[1])[0]?.[0];

        const affectedDistrictLocation =
          topDistricts.length > 0
            ? `${topDistricts.join(', ')}${topLocation ? ` (${topLocation})` : ''}`
            : 'Multiple / Unspecified';

        const orderedEvidenceIds = Array.from(new Set([...acc.recentIds, ...acc.earlierIds]));
        const sampleComplaintIds = orderedEvidenceIds.slice(0, 5);
        const datedTotal = acc.previousCount + acc.recentCount;
        const undatedNote =
          acc.totalClusterRecords > datedTotal
            ? ` (${acc.totalClusterRecords - datedTotal} cluster record(s) with invalid/missing date excluded from window split)`
            : '';

        emergingPatterns.push({
          id: `EMG-${String(emSeq++).padStart(3, '0')}`,
          issueName: acc.issueName,
          department: acc.department,
          category: acc.category,
          affectedDistrictLocation,
          recentCount: acc.recentCount,
          previousCount: acc.previousCount,
          absoluteIncrease,
          reopenedRecentCount: acc.reopenedRecent,
          percentageChange,
          changeLabel,
          priorityLevel,
          priorityReason,
          supportingEvidence: `Recent (${recentPeriodLabel}): ${acc.recentCount} complaints (${acc.reopenedRecent} reopened) vs. Earlier (${previousPeriodLabel}): ${acc.previousCount} complaints.${undatedNote}`,
          sampleComplaintIds,
          totalEvidenceCount: orderedEvidenceIds.length,
        });
      }

      const priorityRank: Record<EmergingPatternItem['priorityLevel'], number> = {
        Critical: 5,
        High: 4,
        Medium: 3,
        Low: 2,
        'Insufficient Data': 1,
      };

      emergingPatterns.sort(
        (a, b) =>
          priorityRank[b.priorityLevel] - priorityRank[a.priorityLevel] ||
          b.absoluteIncrease - a.absoluteIncrease ||
          (b.percentageChange ?? 999) - (a.percentageChange ?? 999)
      );

      emerging = {
        hasSufficientHistory: true,
        insufficientReason: null,
        previousPeriodLabel,
        recentPeriodLabel,
        datedRecordCount: datedRows.length,
        distinctDateCount: distinctDateSet.size,
        patterns: emergingPatterns,
      };
    }
  }

  const potentialDuplicateGroups = duplicateGroups.filter(
    (g) => g.matchType === 'Potential Duplicate Submission'
  ).length;
  const duplicateIdGroups = duplicateGroups.filter(
    (g) => g.matchType === 'Duplicate Complaint ID'
  ).length;
  const recurringTextCandidateGroups = recurringTextCandidates.length;
  const glossaryConceptMatchGroups = semanticPairs.filter(
    (p) => p.classification === 'Domain Concept Match – Requires Verification'
  ).length;
  const relatedSemanticCount = semanticPairs.length - glossaryConceptMatchGroups;

  const averageDaysBetweenRepeats =
    allClusterIntervals.length > 0
      ? Math.round(
          (allClusterIntervals.reduce((a, b) => a + b, 0) / allClusterIntervals.length) * 10
        ) / 10
      : null;

  const shortestIntervalDays =
    allClusterIntervals.length > 0
      ? Math.round(Math.min(...allClusterIntervals) * 10) / 10
      : null;

  const finishedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    datasetId: dataset.id,
    datasetName: dataset.fileName,
    analyzedAt: new Date().toISOString(),
    processingTimeMs: Math.max(1, Math.round(finishedAt - startedAt)),
    totalRecordsAnalyzed: dataset.rows.length,
    validRecordsCount: validRows.length,
    config,
    kpis: {
      totalPatternsDetected:
        clusters.length +
        duplicateGroups.length +
        recurringTextCandidateGroups +
        emerging.patterns.length,
      potentialDuplicateGroups,
      duplicateIdGroups,
      recurringTextCandidateGroups,
      semanticSimilarityGroups: relatedSemanticCount,
      glossaryConceptMatchGroups,
      recurringIssueClusters: clusters.length,
      emergingIssuesCount: emerging.patterns.length,
      reopenedComplaintCount,
    },
    conceptDistinction: {
      potentialDuplicateRows: potentialDuplicateRowSet.size,
      recurringTextCandidateRows: recurringTextRowSet.size,
      semanticPairCount: relatedSemanticCount,
      glossaryConceptPairCount: glossaryConceptMatchGroups,
      reopenedComplaints: reopenedComplaintCount,
      recurringServiceClusterRows: clusteredRowIndices.size,
    },
    duplicateGroups,
    recurringTextCandidates,
    semanticPairs,
    clusters,
    distributions: {
      byCategory,
      byDepartment,
      byDistrict,
      byLocation,
      timeline,
      clusterSizes,
    },
    repeatIntervals: {
      clustersWithIntervals: clusters.filter((c) => c.avgIntervalDays !== null).length,
      averageDaysBetweenRepeats,
      medianDaysBetweenRepeats: computeMedian(allClusterIntervals),
      shortestIntervalDays,
    },
    emerging,
  };
}
