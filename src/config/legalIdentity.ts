import { SITE_URL } from './siteConfig';

function readEnv(key: string): string {
  try {
    const val = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env?.[key];
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

/**
 * Single source of truth for VIZRA operator, leadership, and contact disclosures.
 * Only verified repository facts and optional environment overrides are exposed.
 * No corporate registration, registered office address, DPO appointment, or
 * legal qualification is fabricated here.
 */
export const LEGAL_IDENTITY = {
  brandName: 'VIZRA',
  platformName: 'VIZRA AI Creative Studio',
  websiteUrl: SITE_URL,
  founder: 'Aditya',
  coFounder: 'Anish',
  contactEmail: 'studio@vizra.ai',
  contactPath: '/contact',
  privacyCenterPath: '/settings',
  /** Optional counsel-confirmed legal entity name from environment */
  legalEntityName: readEnv('VITE_LEGAL_ENTITY_NAME'),
  /** Display name used in footer copyright and public legal notices */
  operatorDisplayName: readEnv('VITE_LEGAL_ENTITY_NAME') || 'VIZRA AI Creative Studio',
  /** Optional counsel-confirmed registered office address */
  registeredAddress: readEnv('VITE_LEGAL_REGISTERED_ADDRESS'),
  /** Optional dedicated privacy/grievance email; falls back to verified studio contact */
  privacyEmail: readEnv('VITE_PRIVACY_EMAIL') || readEnv('VITE_DPO_EMAIL') || 'studio@vizra.ai',
  /** Explicit designated DPO email only when formally appointed and configured */
  dpoEmail: readEnv('VITE_DPO_EMAIL'),
  /** Optional counsel-confirmed governing law */
  governingLaw: readEnv('VITE_GOVERNING_LAW'),
} as const;
