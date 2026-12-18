import { getStoreCategory, STORE_CATEGORIES } from '../constants/storeCategories';
import type { StoreProductData, StoreSpecItem } from '../types';
import { normalizeSetSizeToken } from './storeUtils';

export interface CategoryRecommendation {
  handle: string;
  label: string;
  score: number;
  matchedTerms: string[];
  role: 'primary' | 'secondary';
  reason: string;
}

export interface SmartStoreSuggestion {
  primaryCategory: CategoryRecommendation | null;
  secondaryCategories: CategoryRecommendation[];
  recommendedHandles: string[];
  confidence: 'high' | 'medium' | 'low';
  explanation: string;
  colors: string[];
  materials: string;
  vendor: string;
  specs: StoreSpecItem[];
  detectedSizes: string[];
  isSetProduct: boolean;
  sku: string;
  badge: string;
  hasAnySuggestion: boolean;
}

function normalizeArabic(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/٠/g, '0')
    .replace(/١/g, '1')
    .replace(/٢/g, '2')
    .replace(/٣/g, '3')
    .replace(/٤/g, '4')
    .replace(/٥/g, '5')
    .replace(/٦/g, '6')
    .replace(/٧/g, '7')
    .replace(/٨/g, '8')
    .replace(/٩/g, '9')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Strips social contact footers (WhatsApp/Telegram/Facebook URLs & hashtags) before body analysis. */
export function stripSocialFooter(caption: string): string {
  const lines = caption.split(/\r?\n/);
  const kept: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      kept.push('');
      continue;
    }
    const norm = normalizeArabic(line);
    if (
      norm.includes('للتواصل والاستفسار') ||
      norm.includes('عن طريق رسائل الصفحه') ||
      norm.includes('عن طريق الواتساب') ||
      norm.startsWith('تليجرام:') ||
      norm.startsWith('واتساب:') ||
      norm.includes('https://') ||
      norm.includes('http://') ||
      norm.includes('t.me/') ||
      norm.includes('facebook.com/')
    ) {
      break;
    }
    if (/^#[^\s]+(\s+#[^\s]+)*$/.test(line)) {
      continue;
    }
    kept.push(raw);
  }
  return kept.join('\n').trim();
}

interface KeywordRule {
  pattern: string;
  display: string;
  weight: number;
}

const CATEGORY_RULES: Record<string, KeywordRule[]> = {
  'tasat-qalayat': [
    { pattern: 'قلاي', display: 'قلاية/قلايات', weight: 10 },
    { pattern: 'مقلا', display: 'مقلاة', weight: 10 },
    { pattern: 'طاسه', display: 'طاسة', weight: 10 },
    { pattern: 'طاسات', display: 'طاسات', weight: 10 },
    { pattern: 'جريل', display: 'جريل', weight: 9 },
    { pattern: 'ووك', display: 'ووك', weight: 9 },
    { pattern: 'كريب', display: 'طاسة كريب', weight: 8 },
    { pattern: 'شوايه', display: 'شواية', weight: 7 },
    { pattern: 'بان كيك', display: 'بان كيك', weight: 6 },
    { pattern: 'تحمير', display: 'تحمير', weight: 2 },
  ],
  'sawani-furn': [
    { pattern: 'صواني فرن', display: 'صواني فرن', weight: 13 },
    { pattern: 'صينيه فرن', display: 'صينية فرن', weight: 13 },
    { pattern: 'طواجن فرن', display: 'طواجن فرن', weight: 13 },
    { pattern: 'طاجن فرن', display: 'طاجن فرن', weight: 13 },
    { pattern: 'طواجن', display: 'طواجن', weight: 11 },
    { pattern: 'طاجن', display: 'طاجن', weight: 11 },
    { pattern: 'صواني', display: 'صواني', weight: 8 },
    { pattern: 'صينيه', display: 'صينية', weight: 8 },
    { pattern: 'بايركس', display: 'بايركس', weight: 9 },
    { pattern: 'قالب كيك', display: 'قالب كيك', weight: 10 },
    { pattern: 'قوالب كيك', display: 'قوالب كيك', weight: 10 },
    { pattern: 'كب كيك', display: 'كب كيك', weight: 9 },
    { pattern: 'قالب', display: 'قالب فرن', weight: 7 },
    { pattern: 'قوالب', display: 'قوالب فرن', weight: 7 },
    { pattern: 'بيتزا', display: 'صينية بيتزا', weight: 7 },
    { pattern: 'تارت', display: 'قالب تارت', weight: 7 },
    { pattern: 'صاج', display: 'صاج فرن', weight: 7 },
    { pattern: 'الفرن', display: 'للفرن', weight: 4 },
    { pattern: 'فرن', display: 'فرن', weight: 3 },
  ],
  'atsam-halal': [
    { pattern: 'طقم حلل', display: 'طقم حلل', weight: 13 },
    { pattern: 'حلل', display: 'حلل', weight: 11 },
    { pattern: 'حله ضغط', display: 'حلة ضغط', weight: 12 },
    { pattern: 'حله', display: 'حلة', weight: 10 },
    { pattern: 'كسرول', display: 'كسرولة', weight: 9 },
    { pattern: 'لبانه', display: 'لبانة', weight: 8 },
    { pattern: 'لبانات', display: 'لبانات', weight: 8 },
    { pattern: 'دماسه', display: 'دماسة', weight: 8 },
    { pattern: 'فواله', display: 'فوالة', weight: 8 },
    { pattern: 'طنجره', display: 'طنجرة', weight: 9 },
  ],
  taqdim: [
    { pattern: 'صينيه تقديم', display: 'صينية تقديم', weight: 13 },
    { pattern: 'صواني تقديم', display: 'صواني تقديم', weight: 13 },
    { pattern: 'طقم عشاء', display: 'طقم عشاء', weight: 13 },
    { pattern: 'طقم سفره', display: 'طقم سفرة', weight: 13 },
    { pattern: 'طقم تقديم', display: 'طقم تقديم', weight: 13 },
    { pattern: 'تقديم مباشر', display: 'تقديم مباشر', weight: 5 },
    { pattern: 'بورسلين', display: 'بورسلين', weight: 9 },
    { pattern: 'اركوبال', display: 'أركوبال', weight: 10 },
    { pattern: 'اركوبيركس', display: 'أركوبيركس', weight: 10 },
    { pattern: 'ميلامين', display: 'ميلامين', weight: 9 },
    { pattern: 'سرفيس', display: 'سرفيس', weight: 10 },
    { pattern: 'شياله', display: 'شيالة', weight: 10 },
    { pattern: 'شيالات', display: 'شيالات', weight: 10 },
    { pattern: 'بولات', display: 'بولات', weight: 8 },
    { pattern: 'بوله', display: 'بولة', weight: 8 },
    { pattern: 'اطباق', display: 'أطباق', weight: 8 },
    { pattern: 'سلطانيه', display: 'سلطانية', weight: 8 },
    { pattern: 'خشاف', display: 'طقم خشاف', weight: 9 },
    { pattern: 'جاتوه', display: 'طقم جاتوه', weight: 8 },
    { pattern: 'للتقديم', display: 'تقديم', weight: 4 },
    { pattern: 'سفرتك', display: 'السفرة', weight: 2 },
  ],
  kobayat: [
    { pattern: 'كوبايات', display: 'كوبايات', weight: 12 },
    { pattern: 'كوبايه', display: 'كوباية', weight: 12 },
    { pattern: 'كاسات', display: 'كاسات', weight: 11 },
    { pattern: 'كاس', display: 'كاس', weight: 8 },
    { pattern: 'مجات', display: 'مجات', weight: 12 },
    { pattern: 'مج حراري', display: 'مج حراري', weight: 12 },
    { pattern: 'فناجين', display: 'فناجين', weight: 12 },
    { pattern: 'فنجان', display: 'فنجان', weight: 11 },
    { pattern: 'ترامس', display: 'ترامس', weight: 11 },
    { pattern: 'ترمس', display: 'ترمس', weight: 11 },
    { pattern: 'براد', display: 'براد', weight: 10 },
    { pattern: 'كنكه', display: 'كنكة', weight: 10 },
    { pattern: 'كنك', display: 'كنك', weight: 10 },
    { pattern: 'دورق', display: 'دورق', weight: 10 },
    { pattern: 'شفشق', display: 'شفشق', weight: 10 },
    { pattern: 'زمزميه', display: 'زمزمية', weight: 10 },
    { pattern: 'قهوه', display: 'قهوة', weight: 5 },
    { pattern: 'شاي', display: 'شاي', weight: 5 },
    { pattern: 'عصير', display: 'عصير', weight: 4 },
  ],
  'maaleq-washok': [
    { pattern: 'شنطه معالق', display: 'شنطة معالق', weight: 14 },
    { pattern: 'معالق', display: 'معالق', weight: 12 },
    { pattern: 'ملاعق', display: 'ملاعق', weight: 12 },
    { pattern: 'شوك', display: 'شوك', weight: 11 },
    { pattern: 'طقم توزيع', display: 'طقم توزيع', weight: 13 },
    { pattern: 'مغرفه', display: 'مغرفة', weight: 10 },
    { pattern: 'مقصوصه', display: 'مقصوصة', weight: 10 },
  ],
  sakakin: [
    { pattern: 'طقم سكاكين', display: 'طقم سكاكين', weight: 14 },
    { pattern: 'سكاكين', display: 'سكاكين', weight: 13 },
    { pattern: 'سكين', display: 'سكين', weight: 12 },
    { pattern: 'ساطور', display: 'ساطور', weight: 12 },
    { pattern: 'مقص مطبخ', display: 'مقص مطبخ', weight: 11 },
    { pattern: 'مسن', display: 'مسن سكاكين', weight: 10 },
    { pattern: 'لوح تقطيع', display: 'لوح تقطيع', weight: 11 },
    { pattern: 'بلانشه', display: 'بلانشة تقطيع', weight: 11 },
  ],
  'tanzim-matbakh': [
    { pattern: 'رفايع', display: 'رفايع', weight: 10 },
    { pattern: 'منظمات', display: 'منظمات', weight: 12 },
    { pattern: 'منظم', display: 'منظم', weight: 11 },
    { pattern: 'تنظيم المطبخ', display: 'تنظيم المطبخ', weight: 12 },
    { pattern: 'علب ثلاجه', display: 'علب ثلاجة', weight: 12 },
    { pattern: 'علب حفظ', display: 'علب حفظ', weight: 12 },
    { pattern: 'لانش بوكس', display: 'لانش بوكس', weight: 11 },
    { pattern: 'برطمان', display: 'برطمانات', weight: 11 },
    { pattern: 'توابل', display: 'توابل', weight: 10 },
    { pattern: 'بهارات', display: 'بهارات', weight: 10 },
    { pattern: 'مبشره', display: 'مبشرة', weight: 11 },
    { pattern: 'قطاعه', display: 'قطاعة', weight: 10 },
    { pattern: 'مصفاه', display: 'مصفاة', weight: 10 },
    { pattern: 'صفايه', display: 'صفاية', weight: 10 },
    { pattern: 'سباتيولا', display: 'سباتيولا', weight: 9 },
    { pattern: 'حامل', display: 'حامل مطبخ', weight: 6 },
    { pattern: 'ادراج', display: 'تنظيم أدراج', weight: 8 },
  ],
};

interface ColorMatcher {
  canonical: string;
  variants: string[];
}

const COLOR_MATCHERS: ColorMatcher[] = [
  { canonical: 'روز جولد', variants: ['روز جولد', 'روزجولد', 'روز قولد', 'rose gold'] },
  { canonical: 'أوف وايت', variants: ['اوف وايت', 'اوفوايت', 'off white'] },
  { canonical: 'أسود', variants: ['اسود'] },
  { canonical: 'زيتي', variants: ['زيتي', 'زيتوني'] },
  { canonical: 'جرانيت', variants: ['لون جرانيت'] },
  { canonical: 'رمادي', variants: ['رمادي', 'جراي', 'رصاصي'] },
  { canonical: 'بيج', variants: ['بيج', 'كافيه', 'كابتشينو'] },
  { canonical: 'كريمي', variants: ['كريمي'] },
  { canonical: 'أبيض', variants: ['ابيض'] },
  { canonical: 'أحمر', variants: ['احمر'] },
  { canonical: 'نبيتي', variants: ['نبيتي', 'برجندي', 'عنابي'] },
  { canonical: 'كحلي', variants: ['كحلي'] },
  { canonical: 'أخضر', variants: ['اخضر', 'منت جرين', 'مينت'] },
  { canonical: 'ذهبي', variants: ['ذهبي', 'دهبي', 'جولد'] },
  { canonical: 'فضي', variants: ['فضي', 'سيلفر'] },
  { canonical: 'نحاسي', variants: ['نحاسي', 'كوبر'] },
  { canonical: 'بني', variants: ['بني', 'شوكولاته'] },
  { canonical: 'تركواز', variants: ['تركواز', 'بترولي', 'ازرق', 'سماوي'] },
  { canonical: 'بينك', variants: ['بينك', 'وردي', 'بمبي', 'كشمير'] },
  { canonical: 'موف', variants: ['موف', 'بنفسجي', 'لافندر'] },
];

const MATERIAL_MATCHERS: { canonical: string; patterns: string[] }[] = [
  { canonical: 'تيتانيوم', patterns: ['تيتانيوم', 'titanium'] },
  { canonical: 'جرانيت', patterns: ['جرانيت', 'granite'] },
  { canonical: 'استانلس ستيل', patterns: ['استانلس', 'ستانلس', 'stainless'] },
  { canonical: 'سيراميك', patterns: ['سيراميك', 'ceramic'] },
  { canonical: 'تيفال', patterns: ['تيفال', 'tefal', 'تيفلون'] },
  { canonical: 'بايركس', patterns: ['بايركس', 'pyrex'] },
  { canonical: 'بورسلين', patterns: ['بورسلين', 'porcelain'] },
  { canonical: 'أركوبال', patterns: ['اركوبال', 'arcopal'] },
  { canonical: 'زجاج حراري', patterns: ['زجاج حراري', 'زجاج'] },
  { canonical: 'سيليكون', patterns: ['سيليكون', 'silicone'] },
  { canonical: 'خشب طبيعي', patterns: ['خشب', 'بامبو', 'خيزران'] },
  { canonical: 'ألومنيوم', patterns: ['الومنيوم', 'المونيوم', 'الومينيوم'] },
  { canonical: 'فخار', patterns: ['فخار'] },
  { canonical: 'ميلامين', patterns: ['ميلامين'] },
  { canonical: 'أكريليك', patterns: ['اكريليك'] },
  { canonical: 'بلاستيك صحي', patterns: ['بلاستيك'] },
];

const BRAND_CODES: { patterns: string[]; code: string }[] = [
  { patterns: ['ارشيا', 'arshia'], code: 'AR' },
  { patterns: ['زهران', 'zahran'], code: 'ZH' },
  { patterns: ['نيوفلام', 'neoflam'], code: 'NF' },
  { patterns: ['تيفال', 'tefal'], code: 'TF' },
  { patterns: ['كوركماز', 'korkmaz'], code: 'KR' },
  { patterns: ['تروفال', 'trueval'], code: 'TV' },
  { patterns: ['سافلون', 'savlon'], code: 'SV' },
  { patterns: ['السيف', 'alsaif'], code: 'SF' },
  { patterns: ['باساباتشي', 'pasabahce'], code: 'PB' },
  { patterns: ['لومينارك', 'luminarc'], code: 'LM' },
  { patterns: ['بونيرا', 'bonera'], code: 'BN' },
  { patterns: ['لاينز', 'lines'], code: 'LN' },
];

function extractColors(text: string): string[] {
  const found: string[] = [];
  const addUnique = (c: string) => {
    if (!found.includes(c)) found.push(c);
  };

  // Priority 1: explicit "الألوان:" or "اللون:" line
  const colorLineMatch = text.match(/(?:^|\n)\s*(?:الألوان|الالوان|اللون)\s*[:：-]\s*([^\n]+)/);
  const targetText = colorLineMatch ? colorLineMatch[1] : '';

  const scanSegment = (segment: string) => {
    const norm = normalizeArabic(segment);
    // Avoid matching "جولد" standalone when "روز جولد" already matched
    let remaining = norm;
    for (const matcher of COLOR_MATCHERS) {
      for (const variant of matcher.variants) {
        const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // Allow optional leading Arabic conjunction "و" or "ال" (e.g. وزيتي، وروز جولد، الأسود)
        const re = new RegExp(`(^|[\\s،,/\\-+.])(?:و)?(?:ال)?${escaped}(?=$|[\\s،,/\\-+.])`, 'g');
        if (re.test(remaining)) {
          addUnique(matcher.canonical);
          remaining = remaining.replace(re, ' ');
          break;
        }
      }
    }
  };

  if (targetText) {
    scanSegment(targetText);
  }
  return found;
}

function extractMaterials(name: string, body: string): string {
  const matLine = body.match(/(?:^|\n)\s*(?:الخامة|الخامه|المادة|الماده)\s*[:：-]\s*([^\n]+)/);
  const searchPool = matLine ? `${matLine[1]} ${name}` : `${name} ${body}`;
  const norm = normalizeArabic(searchPool);

  const detected: string[] = [];
  for (const m of MATERIAL_MATCHERS) {
    if (m.patterns.some((p) => norm.includes(p))) {
      detected.push(m.canonical);
    }
  }
  if (detected.length > 0) {
    return detected.slice(0, 2).join('، ');
  }
  if (matLine && matLine[1].trim().length <= 45) {
    return matLine[1].trim();
  }
  return '';
}

function extractVendor(name: string, body: string): string {
  const brandLine = body.match(/(?:^|\n)\s*(?:الماركة|الماركه|العلامة التجارية|البراند)\s*[:：-]\s*([^\n]+)/);
  if (brandLine) {
    return brandLine[1]
      .replace(/\([^)]*\)/g, '')
      .replace(/الأصلي|الاصلي/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  const fromName = name.match(/(?:ماركة|ماركه|من)\s+([^\d\n]{3,28})/);
  if (fromName) {
    return fromName[1].replace(/\s+/g, ' ').trim();
  }
  return '';
}

const ALLOWED_SPEC_LABELS = [
  'الماركة',
  'الماركه',
  'الخامة',
  'الخامه',
  'السمك',
  'المقاسات',
  'المقاس',
  'العدد',
  'الضمان',
  'القاعدة',
  'القاعده',
  'السعة',
  'السعه',
  'المنشأ',
  'بلد الصنع',
  'الألوان',
  'الالوان',
  'الموديل',
];

function extractSpecs(body: string): StoreSpecItem[] {
  const specs: StoreSpecItem[] = [];
  const seen = new Set<string>();
  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine
      .replace(/^(?:[•\-–*]|\u2714\uFE0F?|\u2705|\u{1F4CC}|\u{1F48E}|\u{1F539})+\s*/u, '')
      .trim();
    const match = line.match(/^([^:：\n]{2,28})\s*[:：]\s*(.{2,160})$/);
    if (!match) continue;
    const label = match[1].trim();
    const value = match[2].trim();
    const normLabel = normalizeArabic(label);
    const isAllowed = ALLOWED_SPEC_LABELS.some((k) => normLabel === normalizeArabic(k));
    if (!isAllowed || seen.has(normLabel)) continue;
    seen.add(normLabel);
    specs.push({ label, value });
  }
  return specs;
}

function extractSizes(name: string, body: string): string[] {
  const combined = `${body}\n${name}`;
  const sizeLineMatch = combined.match(/(?:^|\n)\s*(?:المقاسات|المقاس|العدد)\s*[:：-]\s*([^\n]+)/);
  const source = sizeLineMatch ? sizeLineMatch[1] : combined;
  const norm = normalizeArabic(source);

  const sizes: string[] = [];
  const addSize = (s: string) => {
    if (!sizes.includes(s)) sizes.push(s);
  };

  // Match patterns like "20 و24 و28 سم" or "30 و35 سم" or "28، 30، 32 سم"
  const cmBlock = norm.match(/(\d{1,3}(?:\s*(?:و|،|,|\/|-|\+)\s*\d{1,3})+)\s*(?:سم|cm)/);
  if (cmBlock) {
    const nums = cmBlock[1].match(/\d{1,3}/g) ?? [];
    for (const n of nums) {
      const val = Number(n);
      if (val >= 8 && val <= 90) addSize(`مقاس ${val} سم`);
    }
  }

  // Also match individual "مقاس 24" or "24 سم"
  if (sizes.length === 0) {
    const individual = norm.matchAll(/(?:مقاس\s*(\d{1,3})|(\d{1,3})\s*(?:سم|cm))/g);
    for (const m of individual) {
      const val = Number(m[1] || m[2]);
      if (val >= 8 && val <= 90) addSize(`مقاس ${val} سم`);
    }
  }

  // Match liter sizes like "1 لتر", "2 لتر"
  if (sizes.length === 0) {
    const liters = norm.matchAll(/(\d+(?:\.\d+)?)\s*(?:لتر|مل)/g);
    for (const m of liters) {
      addSize(m[0].trim());
    }
  }

  return sizes.slice(0, 8);
}

function extractPieceCount(name: string, body: string): number | null {
  const norm = normalizeArabic(`${name} ${body}`);
  const m = norm.match(/(\d{1,2})\s*(?:قطعه|قطع)/);
  if (m) return Number(m[1]);
  if (norm.includes('قطعتين')) return 2;
  return null;
}

function generateSuggestedSku(
  primaryHandle: string | null,
  vendor: string,
  name: string,
  pieceCount: number | null,
): string {
  const cat = primaryHandle ? getStoreCategory(primaryHandle) : undefined;
  const prefix = cat?.skuPrefix ?? 'PRD';

  const normBrand = normalizeArabic(`${vendor} ${name}`);
  let brandCode = 'KZ';
  for (const b of BRAND_CODES) {
    if (b.patterns.some((p) => normBrand.includes(p))) {
      brandCode = b.code;
      break;
    }
  }
  if (brandCode === 'KZ') {
    // Deterministic 2-char suffix from product name
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = (hash * 31 + name.charCodeAt(i)) % 99;
    }
    brandCode = String(hash + 1).padStart(2, '0');
  }

  const piecePart = pieceCount && pieceCount > 1 ? String(pieceCount).padStart(2, '0') : '01';
  return `KZ-${prefix}-${brandCode}${piecePart}`;
}

export function analyzeProductForStore(
  productName: string,
  socialCaption: string,
  notes = '',
): SmartStoreSuggestion {
  const name = productName.trim();
  const cleanBody = stripSocialFooter(socialCaption);
  const normName = normalizeArabic(name);
  const normBody = normalizeArabic(`${cleanBody}\n${notes}`);

  const isSetProduct =
    normName.includes('طقم') ||
    normName.includes('مجموعه') ||
    normName.includes('شنطه معالق');

  const scored: CategoryRecommendation[] = [];

  for (const cat of STORE_CATEGORIES) {
    const rules = CATEGORY_RULES[cat.handle] ?? [];
    let score = 0;
    const matchedTerms: string[] = [];

    for (const rule of rules) {
      const inName = normName.includes(rule.pattern);
      const inBody = normBody.includes(rule.pattern);
      if (inName || inBody) {
        score += inName ? rule.weight * 3 : rule.weight;
        if (!matchedTerms.includes(rule.display)) {
          matchedTerms.push(rule.display);
        }
      }
    }

    // Disambiguation: if "صينيه تقديم" or "صواني تقديم" appears, reduce oven tray score
    if (
      cat.handle === 'sawani-furn' &&
      (normName.includes('صينيه تقديم') || normName.includes('صواني تقديم'))
    ) {
      score = Math.max(0, score - 25);
    }

    if (score > 0) {
      scored.push({
        handle: cat.handle,
        label: cat.label,
        score,
        matchedTerms: matchedTerms.slice(0, 4),
        role: 'primary',
        reason: `لوجود «${matchedTerms.slice(0, 3).join('، ')}» في بيانات المنتج`,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const primaryCategory = scored[0] ?? null;
  const secondaryCategories: CategoryRecommendation[] = [];

  // Optional second category only if genuinely strong (e.g., oven casseroles that also serve directly on table)
  if (primaryCategory && scored[1] && scored[1].score >= 8 && scored[1].score >= primaryCategory.score * 0.22) {
    secondaryCategories.push({
      ...scored[1],
      role: 'secondary',
      reason: `يصلح أيضاً كقسم إضافي لوجود «${scored[1].matchedTerms.slice(0, 2).join('، ')}»`,
    });
  }

  const confidence: 'high' | 'medium' | 'low' =
    !primaryCategory || primaryCategory.score < 8
      ? 'low'
      : primaryCategory.score >= 22
        ? 'high'
        : 'medium';

  let explanation = '';
  if (primaryCategory) {
    explanation = `الأنسب هو «${primaryCategory.label}» ${primaryCategory.reason}.`;
    if (secondaryCategories.length > 0) {
      const secNames = secondaryCategories.map((s) => `«${s.label}»`).join(' و');
      explanation += ` ويمكن إضافته أيضاً إلى ${secNames}.`;
    }
  } else {
    explanation =
      'لم أجد كلمات حاسمة بعد — اكتب اسم المنتج أو نص السوشيال، أو اختر المجموعة الأقرب من القائمة.';
  }

  const colors = extractColors(cleanBody);
  const materials = extractMaterials(name, cleanBody);
  const vendor = extractVendor(name, cleanBody);
  const specs = extractSpecs(cleanBody);
  const detectedSizes = extractSizes(name, cleanBody);
  const pieceCount = extractPieceCount(name, cleanBody);
  const sku = name ? generateSuggestedSku(primaryCategory?.handle ?? null, vendor, name, pieceCount) : '';

  let badge = '';
  if (normName.includes('جديد') || normBody.includes('وصل اخيرا') || normBody.includes('وصل حديثا')) {
    badge = 'جديد';
  } else if (normBody.includes('خصم') || normBody.includes('عرض خاص')) {
    badge = 'عرض خاص';
  }

  // Recommend the single best primary product category cleanly (secondary stays optional in advisor)
  const recommendedHandles: string[] = primaryCategory ? [primaryCategory.handle] : [];

  const hasAnySuggestion = Boolean(
    primaryCategory || colors.length > 0 || materials || vendor || sku || detectedSizes.length > 0,
  );

  return {
    primaryCategory,
    secondaryCategories,
    recommendedHandles,
    confidence,
    explanation,
    colors,
    materials,
    vendor,
    specs,
    detectedSizes,
    isSetProduct,
    sku,
    badge,
    hasAnySuggestion,
  };
}

/** Merges smart suggestions into empty fields of StoreProductData without overwriting user edits. */
export function applySmartSuggestionToStoreData(
  current: StoreProductData,
  suggestion: SmartStoreSuggestion,
  overwriteCategories = false,
): { next: StoreProductData; appliedFields: string[] } {
  const next: StoreProductData = { ...current };
  const appliedFields: string[] = [];

  if (
    suggestion.recommendedHandles.length > 0 &&
    (overwriteCategories || current.categoryHandles.length === 0)
  ) {
    next.categoryHandles = [...suggestion.recommendedHandles];
    appliedFields.push('المجموعة');
  }

  if (suggestion.colors.length > 0 && current.colors.length === 0) {
    next.colors = [...suggestion.colors];
    appliedFields.push('الألوان');
  }

  if (suggestion.materials && !current.materials?.trim()) {
    next.materials = suggestion.materials;
    appliedFields.push('الخامة');
  }

  if (suggestion.vendor && !current.vendor?.trim()) {
    next.vendor = suggestion.vendor;
    appliedFields.push('الماركة');
  }

  if (suggestion.specs.length > 0 && (!current.specs || current.specs.length === 0)) {
    next.specs = [...suggestion.specs];
    appliedFields.push('المواصفات');
  }

  if (
    suggestion.isSetProduct &&
    current.pricingMode === 'single' &&
    suggestion.detectedSizes.length > 0 &&
    (!current.setSizes || current.setSizes.length === 0)
  ) {
    const cleanedSizes = Array.from(
      new Set(suggestion.detectedSizes.map((s) => normalizeSetSizeToken(s)).filter(Boolean)),
    );
    if (cleanedSizes.length > 0) {
      next.setSizes = cleanedSizes;
      appliedFields.push('مقاسات الطقم');
    }
  }

  if (suggestion.sku && !current.sku?.trim()) {
    next.sku = suggestion.sku;
    appliedFields.push('كود SKU');
  }

  if (suggestion.badge && !current.badge?.trim()) {
    next.badge = suggestion.badge;
    appliedFields.push('الشارة');
  }

  return { next, appliedFields };
}

/** Builds a concise question the user can copy-paste into chat if they ever want AI advice on a tricky product. */
export function buildCategoryHelpPrompt(productName: string, caption: string): string {
  const categoriesList = STORE_CATEGORIES.map((c) => c.label).join(' | ');
  const snippet = stripSocialFooter(caption).slice(0, 260).trim();
  return [
    `ساعدني أختار المجموعة الأنسب لهذا المنتج في متجر Kazzameza:`,
    `• اسم المنتج: ${productName || 'غير محدد'}`,
    snippet ? `• وصف مختصر: ${snippet}` : '',
    `• المجموعات المتاحة: ${categoriesList}`,
  ]
    .filter(Boolean)
    .join('\n');
}
