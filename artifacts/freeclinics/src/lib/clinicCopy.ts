// Plain-English wording for a clinic, built only from that clinic's listing.
//
// The listing fields are short database labels ("Sliding scale available",
// "Counseling/Mental Health", "Monday - Friday"). These helpers turn them into
// sentences for the clinic page's opening paragraph, search description and
// FAQ. Nothing is inferred: a clause is written only when the listing has the
// matching value, and unknown values are left out rather than guessed.

import type { Clinic } from './types';
import { hoursLabel, hasTimes } from './hours';

export const joinAnd = (items: string[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

// ---------------------------------------------------------------------------
// Fees
// ---------------------------------------------------------------------------
export type FeeKind = 'free' | 'free-or-low' | 'donation' | 'sliding' | 'assistance' | 'assistance-residents' | 'low' | 'under-50' | null;

export function feeKind(clinic: Clinic): FeeKind {
  const fs = (clinic.feeStructure ?? '').toLowerCase();
  if (!fs) return null;
  if (fs.includes('free or low')) return 'free-or-low';
  if (fs.includes('donation')) return 'donation';
  if (fs.includes('free') || fs.includes('no fee')) return 'free';
  if (fs.includes('sliding')) return 'sliding';
  if (fs.includes('residents of service area')) return 'assistance-residents';
  if (fs.includes('financial assistance')) return 'assistance';
  if (fs.includes('low cost')) return 'low';
  if (fs.includes('$50 or less')) return 'under-50';
  return null;
}

/** True when the listing's fee line says nobody is turned away for inability to pay. */
export const noOneTurnedAway = (clinic: Clinic) => /no one turned away/i.test(clinic.feeStructure ?? '');

// ---------------------------------------------------------------------------
// Insurance and languages (display forms of the raw labels)
// ---------------------------------------------------------------------------
const INSURANCE_LABELS: Record<string, string> = {
  uninsured: 'Uninsured',
  'uninsured only': 'Uninsured patients only',
  underinsured: 'Underinsured',
  insurance: 'Private insurance',
  medicare: 'Medicare',
  medicaid: 'Medicaid',
  'no insurance guidelines': 'No insurance requirements',
  'call for insurance guidelines': 'Call for insurance guidelines',
  employed: 'Employed patients',
  'no insurance accepted': 'No insurance accepted',
};

/** Insurance values as shown on the page: "Insurance" → "Private insurance", duplicates removed. */
export function insuranceLabels(clinic: Clinic): string[] {
  const out: string[] = [];
  for (const raw of clinic.insuranceAccepted) {
    const label = INSURANCE_LABELS[raw.trim().toLowerCase()] ?? raw.trim();
    if (label && !out.includes(label)) out.push(label);
  }
  return out;
}

const insuranceSet = (clinic: Clinic) => new Set(clinic.insuranceAccepted.map((i) => i.trim().toLowerCase()));

/**
 * Languages as separate names. Some source rows run several together
 * ("EnglishSpanish"); those are split where a lower-case letter meets a capital.
 */
export function languageList(clinic: Clinic): string[] {
  const out: string[] = [];
  for (const raw of clinic.languages) {
    for (const part of raw.split(/(?<=[a-z])(?=[A-Z])/)) {
      const name = part.trim();
      if (name && !out.some((o) => o.toLowerCase() === name.toLowerCase())) out.push(name);
    }
  }
  return out;
}

const isTranslationService = (l: string) => /translation service/i.test(l);

/** Languages for display, with the translation-service entry written out. */
export function languageLabels(clinic: Clinic): string[] {
  return languageList(clinic).map((l) => (isTranslationService(l) ? 'other languages by translation service' : l));
}

// ---------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------
// Listing service labels → how a person would say it, in the order they are
// mentioned. Only labels that appear verbatim in the listing are used.
const SERVICE_PHRASES: Array<[string[], string]> = [
  [['Primary Care', 'Family Medicine', 'Internal Medicine'], 'primary care'],
  [['Urgent Care'], 'urgent care'],
  [['Pediatric'], "children's care"],
  [['Dental'], 'dental care'],
  [['Counseling/Mental Health'], 'mental health care'],
  [["Women's Health", 'OB/GYN'], "women's health care"],
  [['Vision'], 'vision care'],
  [['Pharmacy'], 'a pharmacy'],
  [['Substance Abuse/Addiction', 'Medication Assisted Treatment'], 'substance use treatment'],
  [['Family Planning'], 'family planning'],
  [['Sexually Transmitted Diseases (STD) Testing'], 'STD testing'],
  [['HIV/AIDS Testing'], 'HIV testing'],
  [['Immunizations'], 'immunizations'],
  [['WIC'], 'WIC services'],
  [['Lab'], 'lab work'],
  [['Telemedicine'], 'telehealth visits'],
];

// Labels that describe the listing rather than a service a patient would ask for.
const NOT_A_SERVICE = new Set([
  'Medical', 'Medical Services', 'Adults', 'Specialists', 'Visitor restrictions in place',
  'Contact clinic for details', 'Walk-ins Accepted', 'Walk-ins Not Accepted',
]);

/** Up to `max` services in plain words, most asked-for first. */
export function servicePhrases(clinic: Clinic, max = 4): string[] {
  const have = new Set(clinic.services);
  const out: string[] = [];
  for (const [labels, phrase] of SERVICE_PHRASES) {
    if (labels.some((l) => have.has(l))) out.push(phrase);
    if (out.length === max) return out;
  }
  if (out.length === 0) {
    // Nothing from the common list: use the listing's own labels as written.
    for (const s of clinic.services) {
      if (!NOT_A_SERVICE.has(s)) out.push(s);
      if (out.length === max) break;
    }
  }
  return out;
}

/** Number of listed services a patient would recognise as services. */
export const realServiceCount = (clinic: Clinic) => clinic.services.filter((s) => !NOT_A_SERVICE.has(s)).length;

export const walkIns = (clinic: Clinic): 'yes' | 'no' | null =>
  clinic.services.includes('Walk-ins Accepted') ? 'yes' : clinic.services.includes('Walk-ins Not Accepted') ? 'no' : null;

// ---------------------------------------------------------------------------
// Hours
// ---------------------------------------------------------------------------
export type HoursKind = 'times' | 'days' | 'appointment' | 'unknown';

export function hoursKind(clinic: Clinic): HoursKind {
  const h = (clinic.hours ?? '').trim();
  if (hasTimes(h)) return 'times';
  if (/appointment/i.test(h)) return 'appointment';
  if (/^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(h)) return 'days';
  return 'unknown';
}

/** "Monday to Friday" from "Monday - Friday". */
const dayRange = (clinic: Clinic) => (clinic.hours ?? '').trim().replace(/\s*-\s*/g, ' to ');

/** Hours with times as prose: "Monday to Friday, 8:00 AM to 5:00 PM; Saturday, 9:00 AM to 1:00 PM". */
export const hoursProse = (clinic: Clinic) =>
  hoursLabel(clinic.hours)
    .split('; ')
    .map((line) => line.replace(/ – /g, ' to ').replace(/^([A-Za-z ]+?) (\d)/, '$1, $2'))
    .join('; ');

const callFor = (clinic: Clinic, what: string) => (clinic.phone ? `call ${clinic.phone} ${what}` : `call ${what}`);

// ---------------------------------------------------------------------------
// Opening paragraph
// ---------------------------------------------------------------------------
const FEE_ADJECTIVE: Partial<Record<NonNullable<FeeKind>, string>> = {
  free: 'a free clinic',
  'free-or-low': 'a free or low-cost clinic',
  sliding: 'a sliding-scale clinic',
  low: 'a low-cost clinic',
};

const street = (clinic: Clinic) => {
  const s = (clinic.streetAddress ?? '').trim();
  return /^\d/.test(s) ? ` at ${s}` : '';
};

function insuranceSentence(clinic: Clinic): string {
  const ins = insuranceSet(clinic);
  const plans = ['Medicaid', 'Medicare'].filter((p) => ins.has(p.toLowerCase()));
  if (ins.has('uninsured only')) return 'It sees only patients without insurance.';
  if (ins.has('uninsured')) {
    return plans.length > 0
      ? `It sees patients without insurance and takes ${joinAnd(plans)}.`
      : 'It sees patients without insurance.';
  }
  return plans.length > 0 ? `It takes ${joinAnd(plans)}.` : '';
}

function eligibilitySentence(clinic: Clinic): string {
  const e = (clinic.incomeEligibility ?? '').trim();
  const fpl = e.match(/at or below (\d+)% federal poverty level/i);
  if (fpl) return `To qualify, household income must be at or below ${fpl[1]}% of the federal poverty level.`;
  if (/^low\/no income$/i.test(e)) return 'It serves patients with low or no income.';
  if (/^low income$/i.test(e)) return 'It serves low-income patients.';
  return '';
}

function hoursSentence(clinic: Clinic): string {
  switch (hoursKind(clinic)) {
    case 'times': {
      const segments = (clinic.hours ?? '').split(';').filter((s) => s.trim());
      return segments.length <= 2 ? `Listed hours are ${hoursProse(clinic)}.` : 'Opening hours for each day are listed below.';
    }
    case 'days':
      return `It is open ${dayRange(clinic)}; ${callFor(clinic, 'for exact times')}.`;
    case 'appointment':
      return 'Visits are by appointment only.';
    default:
      return '';
  }
}

/** Opening paragraph for a clinic page. `stateName` is the full state name. */
export function clinicLede(clinic: Clinic, stateName: string): string {
  const kind = feeKind(clinic);
  const where = `${street(clinic)} in ${clinic.city}, ${stateName}`;
  const name = clinic.name.replace(/\s+/g, ' ').trim().replace(/\s+-(?=\S)/g, ' - ').replace(/(?<=\S)-\s+/g, ' - ');
  const sentences: string[] = [];

  const adjective = kind ? FEE_ADJECTIVE[kind] : undefined;
  if (adjective) sentences.push(`${name} is ${adjective}${where}.`);
  else if (kind === 'donation') sentences.push(`${name} is a clinic${where}. Its listing says "${(clinic.feeStructure ?? '').trim().toLowerCase()}" in place of a fee.`);
  else if (kind === 'assistance') sentences.push(`${name} is a clinic${where} that offers financial assistance.`);
  else if (kind === 'assistance-residents') sentences.push(`${name} is a clinic${where} that offers financial assistance to residents of its service area.`);
  else if (kind === 'under-50') sentences.push(`${name} is a clinic${where} that lists visits at $50 or less.`);
  else sentences.push(`${name} is a clinic${where}.`);

  const services = servicePhrases(clinic);
  if (services.length > 0) sentences.push(`Services include ${joinAnd(services)}.`);

  const insurance = insuranceSentence(clinic);
  if (insurance) sentences.push(insurance);
  if (noOneTurnedAway(clinic)) sentences.push('Its listing says no one is turned away for inability to pay.');
  const eligibility = eligibilitySentence(clinic);
  if (eligibility) sentences.push(eligibility);

  const hours = hoursSentence(clinic);
  sentences.push(hours || `${callFor(clinic, 'to check opening hours before you go').replace(/^c/, 'C')}.`);

  return sentences.join(' ').replace(/\.\.(?!\.)/g, '.');
}

/** Hours clause for the search description, or null when the listing has no hours. */
export function hoursForDescription(clinic: Clinic): string | null {
  switch (hoursKind(clinic)) {
    case 'times': return `Hours: ${hoursLabel(clinic.hours)}.`;
    case 'days': return `Open ${dayRange(clinic)}.`;
    case 'appointment': return 'By appointment only.';
    default: return null;
  }
}
