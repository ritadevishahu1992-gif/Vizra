export type BlogLanguageRegion =
  | 'Asia'
  | 'Europe'
  | 'Africa'
  | 'North America'
  | 'South America'
  | 'Middle East'
  | 'Oceania';

export type WritingDirection = 'ltr' | 'rtl';

export interface BlogLanguageMeta {
  /** URL-safe canonical route segment (lowercase BCP-47, e.g. 'en', 'hi', 'zh-hans') */
  code: string;
  /** Standard BCP-47 tag for <html lang>, hreflang, and JSON-LD inLanguage */
  bcp47: string;
  /** OpenGraph og:locale format (e.g. 'en_US', 'hi_IN', 'ar_AR') */
  ogLocale: string;
  /** English name of the language */
  englishName: string;
  /** Native script name displayed in selectors */
  nativeName: string;
  /** Geographic macro-region */
  region: BlogLanguageRegion;
  /** Text direction for RTL/LTR rendering */
  dir: WritingDirection;
  /** Featured tier for top-of-selector quick access */
  featured?: boolean;
}

export const DEFAULT_BLOG_LANGUAGE = 'en';

export const BLOG_LANGUAGE_REGIONS: readonly BlogLanguageRegion[] = [
  'Asia',
  'Europe',
  'Middle East',
  'Africa',
  'North America',
  'South America',
  'Oceania',
] as const;

/**
 * Centrally managed registry of 105 supported world languages for VIZRA Blog.
 * Preserves BCP-47 compliance, native scripts, writing direction (LTR/RTL),
 * and OpenGraph locale identifiers across all 7 global regions.
 */
export const BLOG_LANGUAGES: readonly BlogLanguageMeta[] = [
  // Global & Americas / Major European Core (6)
  { code: 'en', bcp47: 'en', ogLocale: 'en_US', englishName: 'English', nativeName: 'English', region: 'North America', dir: 'ltr', featured: true },
  { code: 'es', bcp47: 'es', ogLocale: 'es_ES', englishName: 'Spanish', nativeName: 'Español', region: 'Europe', dir: 'ltr', featured: true },
  { code: 'pt', bcp47: 'pt', ogLocale: 'pt_BR', englishName: 'Portuguese', nativeName: 'Português', region: 'South America', dir: 'ltr', featured: true },
  { code: 'fr', bcp47: 'fr', ogLocale: 'fr_FR', englishName: 'French', nativeName: 'Français', region: 'Europe', dir: 'ltr', featured: true },
  { code: 'de', bcp47: 'de', ogLocale: 'de_DE', englishName: 'German', nativeName: 'Deutsch', region: 'Europe', dir: 'ltr', featured: true },
  { code: 'ru', bcp47: 'ru', ogLocale: 'ru_RU', englishName: 'Russian', nativeName: 'Русский', region: 'Europe', dir: 'ltr', featured: true },

  // Asia — South, East, Southeast & Central Asia (38)
  { code: 'hi', bcp47: 'hi', ogLocale: 'hi_IN', englishName: 'Hindi', nativeName: 'हिन्दी', region: 'Asia', dir: 'ltr', featured: true },
  { code: 'bn', bcp47: 'bn', ogLocale: 'bn_BD', englishName: 'Bengali', nativeName: 'বাংলা', region: 'Asia', dir: 'ltr', featured: true },
  { code: 'ur', bcp47: 'ur', ogLocale: 'ur_PK', englishName: 'Urdu', nativeName: 'اردو', region: 'Asia', dir: 'rtl', featured: true },
  { code: 'zh-hans', bcp47: 'zh-Hans', ogLocale: 'zh_CN', englishName: 'Chinese (Simplified)', nativeName: '简体中文', region: 'Asia', dir: 'ltr', featured: true },
  { code: 'zh-hant', bcp47: 'zh-Hant', ogLocale: 'zh_TW', englishName: 'Chinese (Traditional)', nativeName: '繁體中文', region: 'Asia', dir: 'ltr', featured: true },
  { code: 'ja', bcp47: 'ja', ogLocale: 'ja_JP', englishName: 'Japanese', nativeName: '日本語', region: 'Asia', dir: 'ltr', featured: true },
  { code: 'ko', bcp47: 'ko', ogLocale: 'ko_KR', englishName: 'Korean', nativeName: '한국어', region: 'Asia', dir: 'ltr', featured: true },
  { code: 'id', bcp47: 'id', ogLocale: 'id_ID', englishName: 'Indonesian', nativeName: 'Bahasa Indonesia', region: 'Asia', dir: 'ltr', featured: true },
  { code: 'vi', bcp47: 'vi', ogLocale: 'vi_VN', englishName: 'Vietnamese', nativeName: 'Tiếng Việt', region: 'Asia', dir: 'ltr', featured: true },
  { code: 'th', bcp47: 'th', ogLocale: 'th_TH', englishName: 'Thai', nativeName: 'ไทย', region: 'Asia', dir: 'ltr', featured: true },
  { code: 'ta', bcp47: 'ta', ogLocale: 'ta_IN', englishName: 'Tamil', nativeName: 'தமிழ்', region: 'Asia', dir: 'ltr' },
  { code: 'te', bcp47: 'te', ogLocale: 'te_IN', englishName: 'Telugu', nativeName: 'తెలుగు', region: 'Asia', dir: 'ltr' },
  { code: 'mr', bcp47: 'mr', ogLocale: 'mr_IN', englishName: 'Marathi', nativeName: 'मराठी', region: 'Asia', dir: 'ltr' },
  { code: 'gu', bcp47: 'gu', ogLocale: 'gu_IN', englishName: 'Gujarati', nativeName: 'ગુજરાતી', region: 'Asia', dir: 'ltr' },
  { code: 'kn', bcp47: 'kn', ogLocale: 'kn_IN', englishName: 'Kannada', nativeName: 'ಕನ್ನಡ', region: 'Asia', dir: 'ltr' },
  { code: 'ml', bcp47: 'ml', ogLocale: 'ml_IN', englishName: 'Malayalam', nativeName: 'മലയാളം', region: 'Asia', dir: 'ltr' },
  { code: 'pa', bcp47: 'pa', ogLocale: 'pa_IN', englishName: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', region: 'Asia', dir: 'ltr' },
  { code: 'or', bcp47: 'or', ogLocale: 'or_IN', englishName: 'Odia', nativeName: 'ଓଡ଼ିଆ', region: 'Asia', dir: 'ltr' },
  { code: 'as', bcp47: 'as', ogLocale: 'as_IN', englishName: 'Assamese', nativeName: 'অসমীয়া', region: 'Asia', dir: 'ltr' },
  { code: 'ne', bcp47: 'ne', ogLocale: 'ne_NP', englishName: 'Nepali', nativeName: 'नेपाली', region: 'Asia', dir: 'ltr' },
  { code: 'si', bcp47: 'si', ogLocale: 'si_LK', englishName: 'Sinhala', nativeName: 'සිංහල', region: 'Asia', dir: 'ltr' },
  { code: 'sd', bcp47: 'sd', ogLocale: 'sd_PK', englishName: 'Sindhi', nativeName: 'سنڌي', region: 'Asia', dir: 'rtl' },
  { code: 'ps', bcp47: 'ps', ogLocale: 'ps_AF', englishName: 'Pashto', nativeName: 'پښتو', region: 'Asia', dir: 'rtl' },
  { code: 'ms', bcp47: 'ms', ogLocale: 'ms_MY', englishName: 'Malay', nativeName: 'Bahasa Melayu', region: 'Asia', dir: 'ltr' },
  { code: 'tl', bcp47: 'fil', ogLocale: 'tl_PH', englishName: 'Filipino (Tagalog)', nativeName: 'Filipino', region: 'Asia', dir: 'ltr' },
  { code: 'ceb', bcp47: 'ceb', ogLocale: 'ceb_PH', englishName: 'Cebuano', nativeName: 'Cebuano', region: 'Asia', dir: 'ltr' },
  { code: 'jv', bcp47: 'jv', ogLocale: 'jv_ID', englishName: 'Javanese', nativeName: 'Basa Jawa', region: 'Asia', dir: 'ltr' },
  { code: 'su', bcp47: 'su', ogLocale: 'su_ID', englishName: 'Sundanese', nativeName: 'Basa Sunda', region: 'Asia', dir: 'ltr' },
  { code: 'my', bcp47: 'my', ogLocale: 'my_MM', englishName: 'Burmese', nativeName: 'မြန်မာဘာသာ', region: 'Asia', dir: 'ltr' },
  { code: 'km', bcp47: 'km', ogLocale: 'km_KH', englishName: 'Khmer', nativeName: 'ភាសាខ្មែរ', region: 'Asia', dir: 'ltr' },
  { code: 'lo', bcp47: 'lo', ogLocale: 'lo_LA', englishName: 'Lao', nativeName: 'ພາສາລາວ', region: 'Asia', dir: 'ltr' },
  { code: 'mn', bcp47: 'mn', ogLocale: 'mn_MN', englishName: 'Mongolian', nativeName: 'Монгол', region: 'Asia', dir: 'ltr' },
  { code: 'kk', bcp47: 'kk', ogLocale: 'kk_KZ', englishName: 'Kazakh', nativeName: 'Қазақ тілі', region: 'Asia', dir: 'ltr' },
  { code: 'uz', bcp47: 'uz', ogLocale: 'uz_UZ', englishName: 'Uzbek', nativeName: 'Oʻzbekcha', region: 'Asia', dir: 'ltr' },
  { code: 'ky', bcp47: 'ky', ogLocale: 'ky_KG', englishName: 'Kyrgyz', nativeName: 'Кыргызча', region: 'Asia', dir: 'ltr' },
  { code: 'tg', bcp47: 'tg', ogLocale: 'tg_TJ', englishName: 'Tajik', nativeName: 'Тоҷикӣ', region: 'Asia', dir: 'ltr' },
  { code: 'tk', bcp47: 'tk', ogLocale: 'tk_TM', englishName: 'Turkmen', nativeName: 'Türkmençe', region: 'Asia', dir: 'ltr' },
  { code: 'ug', bcp47: 'ug', ogLocale: 'ug_CN', englishName: 'Uyghur', nativeName: 'ئۇيغۇرچە', region: 'Asia', dir: 'rtl' },

  // Middle East & Caucasus (9)
  { code: 'ar', bcp47: 'ar', ogLocale: 'ar_AR', englishName: 'Arabic', nativeName: 'العربية', region: 'Middle East', dir: 'rtl', featured: true },
  { code: 'tr', bcp47: 'tr', ogLocale: 'tr_TR', englishName: 'Turkish', nativeName: 'Türkçe', region: 'Middle East', dir: 'ltr', featured: true },
  { code: 'fa', bcp47: 'fa', ogLocale: 'fa_IR', englishName: 'Persian', nativeName: 'فارسی', region: 'Middle East', dir: 'rtl' },
  { code: 'he', bcp47: 'he', ogLocale: 'he_IL', englishName: 'Hebrew', nativeName: 'עברית', region: 'Middle East', dir: 'rtl' },
  { code: 'ku', bcp47: 'ku', ogLocale: 'ku_TR', englishName: 'Kurdish (Kurmanji)', nativeName: 'Kurdî', region: 'Middle East', dir: 'ltr' },
  { code: 'ckb', bcp47: 'ckb', ogLocale: 'ckb_IQ', englishName: 'Kurdish (Sorani)', nativeName: 'کوردیی ناوەندی', region: 'Middle East', dir: 'rtl' },
  { code: 'az', bcp47: 'az', ogLocale: 'az_AZ', englishName: 'Azerbaijani', nativeName: 'Azərbaycan dili', region: 'Middle East', dir: 'ltr' },
  { code: 'hy', bcp47: 'hy', ogLocale: 'hy_AM', englishName: 'Armenian', nativeName: 'Հայերեն', region: 'Middle East', dir: 'ltr' },
  { code: 'ka', bcp47: 'ka', ogLocale: 'ka_GE', englishName: 'Georgian', nativeName: 'ქართული', region: 'Middle East', dir: 'ltr' },

  // Europe (33)
  { code: 'it', bcp47: 'it', ogLocale: 'it_IT', englishName: 'Italian', nativeName: 'Italiano', region: 'Europe', dir: 'ltr' },
  { code: 'nl', bcp47: 'nl', ogLocale: 'nl_NL', englishName: 'Dutch', nativeName: 'Nederlands', region: 'Europe', dir: 'ltr' },
  { code: 'pl', bcp47: 'pl', ogLocale: 'pl_PL', englishName: 'Polish', nativeName: 'Polski', region: 'Europe', dir: 'ltr' },
  { code: 'uk', bcp47: 'uk', ogLocale: 'uk_UA', englishName: 'Ukrainian', nativeName: 'Українська', region: 'Europe', dir: 'ltr' },
  { code: 'ro', bcp47: 'ro', ogLocale: 'ro_RO', englishName: 'Romanian', nativeName: 'Română', region: 'Europe', dir: 'ltr' },
  { code: 'el', bcp47: 'el', ogLocale: 'el_GR', englishName: 'Greek', nativeName: 'Ελληνικά', region: 'Europe', dir: 'ltr' },
  { code: 'cs', bcp47: 'cs', ogLocale: 'cs_CZ', englishName: 'Czech', nativeName: 'Čeština', region: 'Europe', dir: 'ltr' },
  { code: 'hu', bcp47: 'hu', ogLocale: 'hu_HU', englishName: 'Hungarian', nativeName: 'Magyar', region: 'Europe', dir: 'ltr' },
  { code: 'sv', bcp47: 'sv', ogLocale: 'sv_SE', englishName: 'Swedish', nativeName: 'Svenska', region: 'Europe', dir: 'ltr' },
  { code: 'da', bcp47: 'da', ogLocale: 'da_DK', englishName: 'Danish', nativeName: 'Dansk', region: 'Europe', dir: 'ltr' },
  { code: 'no', bcp47: 'nb', ogLocale: 'nb_NO', englishName: 'Norwegian', nativeName: 'Norsk', region: 'Europe', dir: 'ltr' },
  { code: 'fi', bcp47: 'fi', ogLocale: 'fi_FI', englishName: 'Finnish', nativeName: 'Suomi', region: 'Europe', dir: 'ltr' },
  { code: 'sk', bcp47: 'sk', ogLocale: 'sk_SK', englishName: 'Slovak', nativeName: 'Slovenčina', region: 'Europe', dir: 'ltr' },
  { code: 'bg', bcp47: 'bg', ogLocale: 'bg_BG', englishName: 'Bulgarian', nativeName: 'Български', region: 'Europe', dir: 'ltr' },
  { code: 'hr', bcp47: 'hr', ogLocale: 'hr_HR', englishName: 'Croatian', nativeName: 'Hrvatski', region: 'Europe', dir: 'ltr' },
  { code: 'sr', bcp47: 'sr', ogLocale: 'sr_RS', englishName: 'Serbian', nativeName: 'Српски', region: 'Europe', dir: 'ltr' },
  { code: 'bs', bcp47: 'bs', ogLocale: 'bs_BA', englishName: 'Bosnian', nativeName: 'Bosanski', region: 'Europe', dir: 'ltr' },
  { code: 'sl', bcp47: 'sl', ogLocale: 'sl_SI', englishName: 'Slovenian', nativeName: 'Slovenščina', region: 'Europe', dir: 'ltr' },
  { code: 'sq', bcp47: 'sq', ogLocale: 'sq_AL', englishName: 'Albanian', nativeName: 'Shqip', region: 'Europe', dir: 'ltr' },
  { code: 'mk', bcp47: 'mk', ogLocale: 'mk_MK', englishName: 'Macedonian', nativeName: 'Македонски', region: 'Europe', dir: 'ltr' },
  { code: 'lt', bcp47: 'lt', ogLocale: 'lt_LT', englishName: 'Lithuanian', nativeName: 'Lietuvių', region: 'Europe', dir: 'ltr' },
  { code: 'lv', bcp47: 'lv', ogLocale: 'lv_LV', englishName: 'Latvian', nativeName: 'Latviešu', region: 'Europe', dir: 'ltr' },
  { code: 'et', bcp47: 'et', ogLocale: 'et_EE', englishName: 'Estonian', nativeName: 'Eesti', region: 'Europe', dir: 'ltr' },
  { code: 'is', bcp47: 'is', ogLocale: 'is_IS', englishName: 'Icelandic', nativeName: 'Íslenska', region: 'Europe', dir: 'ltr' },
  { code: 'ga', bcp47: 'ga', ogLocale: 'ga_IE', englishName: 'Irish', nativeName: 'Gaeilge', region: 'Europe', dir: 'ltr' },
  { code: 'cy', bcp47: 'cy', ogLocale: 'cy_GB', englishName: 'Welsh', nativeName: 'Cymraeg', region: 'Europe', dir: 'ltr' },
  { code: 'ca', bcp47: 'ca', ogLocale: 'ca_ES', englishName: 'Catalan', nativeName: 'Català', region: 'Europe', dir: 'ltr' },
  { code: 'gl', bcp47: 'gl', ogLocale: 'gl_ES', englishName: 'Galician', nativeName: 'Galego', region: 'Europe', dir: 'ltr' },
  { code: 'eu', bcp47: 'eu', ogLocale: 'eu_ES', englishName: 'Basque', nativeName: 'Euskara', region: 'Europe', dir: 'ltr' },
  { code: 'mt', bcp47: 'mt', ogLocale: 'mt_MT', englishName: 'Maltese', nativeName: 'Malti', region: 'Europe', dir: 'ltr' },
  { code: 'be', bcp47: 'be', ogLocale: 'be_BY', englishName: 'Belarusian', nativeName: 'Беларуская', region: 'Europe', dir: 'ltr' },
  { code: 'lb', bcp47: 'lb', ogLocale: 'lb_LU', englishName: 'Luxembourgish', nativeName: 'Lëtzebuergesch', region: 'Europe', dir: 'ltr' },
  { code: 'yi', bcp47: 'yi', ogLocale: 'yi_US', englishName: 'Yiddish', nativeName: 'ייִדיש', region: 'Europe', dir: 'rtl' },

  // Africa (13)
  { code: 'sw', bcp47: 'sw', ogLocale: 'sw_KE', englishName: 'Swahili', nativeName: 'Kiswahili', region: 'Africa', dir: 'ltr' },
  { code: 'am', bcp47: 'am', ogLocale: 'am_ET', englishName: 'Amharic', nativeName: 'አማርኛ', region: 'Africa', dir: 'ltr' },
  { code: 'ha', bcp47: 'ha', ogLocale: 'ha_NG', englishName: 'Hausa', nativeName: 'Hausa', region: 'Africa', dir: 'ltr' },
  { code: 'yo', bcp47: 'yo', ogLocale: 'yo_NG', englishName: 'Yoruba', nativeName: 'Yorùbá', region: 'Africa', dir: 'ltr' },
  { code: 'ig', bcp47: 'ig', ogLocale: 'ig_NG', englishName: 'Igbo', nativeName: 'Igbo', region: 'Africa', dir: 'ltr' },
  { code: 'zu', bcp47: 'zu', ogLocale: 'zu_ZA', englishName: 'Zulu', nativeName: 'isiZulu', region: 'Africa', dir: 'ltr' },
  { code: 'xh', bcp47: 'xh', ogLocale: 'xh_ZA', englishName: 'Xhosa', nativeName: 'isiXhosa', region: 'Africa', dir: 'ltr' },
  { code: 'af', bcp47: 'af', ogLocale: 'af_ZA', englishName: 'Afrikaans', nativeName: 'Afrikaans', region: 'Africa', dir: 'ltr' },
  { code: 'so', bcp47: 'so', ogLocale: 'so_SO', englishName: 'Somali', nativeName: 'Soomaali', region: 'Africa', dir: 'ltr' },
  { code: 'rw', bcp47: 'rw', ogLocale: 'rw_RW', englishName: 'Kinyarwanda', nativeName: 'Ikinyarwanda', region: 'Africa', dir: 'ltr' },
  { code: 'mg', bcp47: 'mg', ogLocale: 'mg_MG', englishName: 'Malagasy', nativeName: 'Malagasy', region: 'Africa', dir: 'ltr' },
  { code: 'om', bcp47: 'om', ogLocale: 'om_ET', englishName: 'Oromo', nativeName: 'Afaan Oromoo', region: 'Africa', dir: 'ltr' },
  { code: 'sn', bcp47: 'sn', ogLocale: 'sn_ZW', englishName: 'Shona', nativeName: 'chiShona', region: 'Africa', dir: 'ltr' },

  // Americas Creoles/Indigenous & Oceania (6)
  { code: 'ht', bcp47: 'ht', ogLocale: 'ht_HT', englishName: 'Haitian Creole', nativeName: 'Kreyòl Ayisyen', region: 'North America', dir: 'ltr' },
  { code: 'qu', bcp47: 'qu', ogLocale: 'qu_PE', englishName: 'Quechua', nativeName: 'Runasimi', region: 'South America', dir: 'ltr' },
  { code: 'gn', bcp47: 'gn', ogLocale: 'gn_PY', englishName: 'Guarani', nativeName: "Avañe'ẽ", region: 'South America', dir: 'ltr' },
  { code: 'mi', bcp47: 'mi', ogLocale: 'mi_NZ', englishName: 'Maori', nativeName: 'Te Reo Māori', region: 'Oceania', dir: 'ltr' },
  { code: 'sm', bcp47: 'sm', ogLocale: 'sm_WS', englishName: 'Samoan', nativeName: 'Gagana Samoa', region: 'Oceania', dir: 'ltr' },
  { code: 'haw', bcp47: 'haw', ogLocale: 'haw_US', englishName: 'Hawaiian', nativeName: 'ʻŌlelo Hawaiʻi', region: 'Oceania', dir: 'ltr' },
] as const;

export const TOTAL_BLOG_LANGUAGES = BLOG_LANGUAGES.length;

const LANGUAGE_MAP = new Map<string, BlogLanguageMeta>();
for (const lang of BLOG_LANGUAGES) {
  LANGUAGE_MAP.set(lang.code.toLowerCase(), lang);
  LANGUAGE_MAP.set(lang.bcp47.toLowerCase(), lang);
}

/**
 * Common alias normalization (e.g. zh-cn -> zh-hans, zh-tw -> zh-hant, nb -> no, fil -> tl).
 */
const LANGUAGE_ALIASES: Record<string, string> = {
  'zh': 'zh-hans',
  'zh-cn': 'zh-hans',
  'zh-sg': 'zh-hans',
  'zh-tw': 'zh-hant',
  'zh-hk': 'zh-hant',
  'zh-mo': 'zh-hant',
  'nb': 'no',
  'fil': 'tl',
  'iw': 'he',
  'in': 'id',
};

export function normalizeBlogLanguageCode(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned || cleaned.length > 16) return null;
  const aliased = LANGUAGE_ALIASES[cleaned] || cleaned;
  const meta = LANGUAGE_MAP.get(aliased);
  return meta ? meta.code : null;
}

export function isValidBlogLanguage(raw?: string | null): boolean {
  return normalizeBlogLanguageCode(raw) !== null;
}

export function getBlogLanguage(raw?: string | null): BlogLanguageMeta | undefined {
  const normalized = normalizeBlogLanguageCode(raw);
  if (!normalized) return undefined;
  return LANGUAGE_MAP.get(normalized);
}

export function getBlogLanguageOrDefault(raw?: string | null): BlogLanguageMeta {
  return getBlogLanguage(raw) || LANGUAGE_MAP.get(DEFAULT_BLOG_LANGUAGE)!;
}

export function isRtlLanguage(raw?: string | null): boolean {
  return getBlogLanguage(raw)?.dir === 'rtl';
}

export function getTargetTranslationLanguages(sourceLanguage = DEFAULT_BLOG_LANGUAGE): BlogLanguageMeta[] {
  const normSource = normalizeBlogLanguageCode(sourceLanguage) || DEFAULT_BLOG_LANGUAGE;
  return BLOG_LANGUAGES.filter((l) => l.code !== normSource);
}

/**
 * Builds canonical URL path for a blog index or article in a given language.
 * English remains at /blog and /blog/:slug; non-English uses /blog/:lang and /blog/:lang/:slug.
 */
export function getLocalizedBlogPath(languageCode: string, slug?: string | null): string {
  const norm = normalizeBlogLanguageCode(languageCode) || DEFAULT_BLOG_LANGUAGE;
  const cleanSlug = slug ? slug.trim().replace(/^\/+|\/+$/g, '') : '';
  if (norm === DEFAULT_BLOG_LANGUAGE) {
    return cleanSlug ? `/blog/${cleanSlug}` : '/blog';
  }
  return cleanSlug ? `/blog/${norm}/${cleanSlug}` : `/blog/${norm}`;
}

/**
 * Parses a URL pathname under /blog into its language code and optional article slug.
 * Distinguishes /blog/:lang (language index) from /blog/:slug (English article) unambiguously
 * because every supported language code is short (2-7 chars) and none collide with article slugs.
 */
export function parseBlogRoutePath(pathname: string): {
  isBlogRoute: boolean;
  languageCode: string;
  isExplicitLanguageRoute: boolean;
  slug: string | null;
} {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/blog') {
    return {
      isBlogRoute: true,
      languageCode: DEFAULT_BLOG_LANGUAGE,
      isExplicitLanguageRoute: false,
      slug: null,
    };
  }
  if (!clean.startsWith('/blog/')) {
    return {
      isBlogRoute: false,
      languageCode: DEFAULT_BLOG_LANGUAGE,
      isExplicitLanguageRoute: false,
      slug: null,
    };
  }

  const segments = clean.slice('/blog/'.length).split('/').filter(Boolean);
  if (segments.length === 1) {
    const seg = segments[0];
    const maybeLang = normalizeBlogLanguageCode(seg);
    if (maybeLang) {
      return {
        isBlogRoute: true,
        languageCode: maybeLang,
        isExplicitLanguageRoute: true,
        slug: null,
      };
    }
    return {
      isBlogRoute: true,
      languageCode: DEFAULT_BLOG_LANGUAGE,
      isExplicitLanguageRoute: false,
      slug: seg,
    };
  }

  if (segments.length === 2) {
    const [first, second] = segments;
    const maybeLang = normalizeBlogLanguageCode(first);
    if (maybeLang) {
      return {
        isBlogRoute: true,
        languageCode: maybeLang,
        isExplicitLanguageRoute: true,
        slug: second,
      };
    }
  }

  return {
    isBlogRoute: false,
    languageCode: DEFAULT_BLOG_LANGUAGE,
    isExplicitLanguageRoute: false,
    slug: null,
  };
}
