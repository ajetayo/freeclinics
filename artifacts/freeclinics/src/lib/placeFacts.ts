// "At a glance" counts and FAQ answers for city and state hubs.
//
// Every number and name comes from the listings themselves (clinics.json),
// using the same rules as the clinic badges and city filters, so the summary
// always matches what the page lists. Nothing here is estimated: a clinic is
// only counted when its own listing says so, and a question is only asked
// when the listings can answer it.

import type { Clinic, FAQ } from './types';
import { CLINIC_FILTERS } from './filters';

const filter = (key: string) => CLINIC_FILTERS.find((f) => f.key === key)!.matches;
const isFree      = filter('free');
const isSliding   = filter('sliding');
const hasDental   = filter('dental');
const hasMental   = filter('mental');
const hasWalkins  = filter('walkin');
// The city filter labelled "Open Saturday" matches Saturday, Sunday or "7 days"
// in the listed hours, so the summary calls it weekend hours.
const hasWeekend  = filter('saturday');
const hasSpanish  = filter('spanish');
const insurance   = (c: Clinic) => new Set(c.insuranceAccepted.map((i) => i.toLowerCase()));
const uninsuredOk = (c: Clinic) => { const s = insurance(c); return s.has('uninsured') || s.has('uninsured only'); };
const medicaidOk  = (c: Clinic) => insurance(c).has('medicaid');

export interface PlaceFacts {
  total: number;
  /** Every clinic in the place, sorted by name. */
  clinics: Clinic[];
  free: Clinic[];
  sliding: Clinic[];
  uninsured: Clinic[];
  medicaid: Clinic[];
  dental: Clinic[];
  mental: Clinic[];
  walkins: Clinic[];
  weekend: Clinic[];
  spanish: Clinic[];
  hoursChecked: Clinic[];
  /** "October 2026": month of the most recent hours check, if any. */
  hoursCheckedMonth: string | null;
}

export function placeFacts(clinics: Clinic[]): PlaceFacts {
  const sorted = [...clinics].sort((a, b) => a.name.localeCompare(b.name));
  const hoursChecked = sorted.filter((c) => c.hoursCheckedDate);
  const latest = hoursChecked.map((c) => c.hoursCheckedDate!).sort().at(-1);
  return {
    total: clinics.length,
    clinics: sorted,
    free: sorted.filter(isFree),
    sliding: sorted.filter(isSliding),
    uninsured: sorted.filter(uninsuredOk),
    medicaid: sorted.filter(medicaidOk),
    dental: sorted.filter(hasDental),
    mental: sorted.filter(hasMental),
    walkins: sorted.filter(hasWalkins),
    weekend: sorted.filter(hasWeekend),
    spanish: sorted.filter(hasSpanish),
    hoursChecked,
    hoursCheckedMonth: latest
      ? new Date(`${latest}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
      : null,
  };
}

/** Rows for the "At a glance" table; rows with a zero count are left out. */
export function factRows(f: PlaceFacts): Array<{ label: string; value: string }> {
  const n = (list: Clinic[]) => list.length.toLocaleString('en-US');
  const rows: Array<{ label: string; value: string; count: number }> = [
    { label: 'Clinics listed', value: f.total.toLocaleString('en-US'), count: f.total },
    { label: 'Listed as free', value: n(f.free), count: f.free.length },
    { label: 'Sliding-scale fees (by income)', value: n(f.sliding), count: f.sliding.length },
    { label: 'Accept uninsured patients', value: n(f.uninsured), count: f.uninsured.length },
    { label: 'Accept Medicaid', value: n(f.medicaid), count: f.medicaid.length },
    { label: 'Offer dental care', value: n(f.dental), count: f.dental.length },
    { label: 'Offer mental health care', value: n(f.mental), count: f.mental.length },
    { label: 'Accept walk-ins', value: n(f.walkins), count: f.walkins.length },
    { label: 'List weekend hours', value: n(f.weekend), count: f.weekend.length },
    { label: 'Spanish spoken', value: n(f.spanish), count: f.spanish.length },
    {
      label: "Hours checked on the clinic's own website",
      value: `${n(f.hoursChecked)}${f.hoursCheckedMonth ? ` (${f.hoursCheckedMonth})` : ''}`,
      count: f.hoursChecked.length,
    },
  ];
  return rows.filter((r) => r.count > 0).map(({ label, value }) => ({ label, value }));
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);
const isAre = (count: number) => plural(count, 'is', 'are');

/** "A, B and C" or "A, B, C, D, E and 3 more". */
function nameList(clinics: Clinic[], max = 5): string {
  const names = clinics.slice(0, max).map((c) => c.name);
  const rest = clinics.length - names.length;
  if (rest > 0) return `${names.join(', ')} and ${rest} more`;
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
/** Small numbers as words ("two"), larger ones as digits ("14"). */
const num = (n: number) => (n >= 0 && n < 10 ? WORDS[n] : n.toLocaleString('en-US'));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const joinAnd = (parts: string[]) =>
  parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
/** "at 301 S Broadway" when the listing has a real street address. */
const atStreet = (c: Clinic) => (c.streetAddress && /^\d/.test(c.streetAddress.trim()) ? ` at ${c.streetAddress.trim()}` : '');

/**
 * Opening paragraph for a city hub, written from the city's own listings so
 * each city reads differently. Every clause is a count or a name taken from
 * the listings; clauses with nothing to report are left out.
 */
export function cityLede(cityName: string, f: PlaceFacts, nearbyCount = 0): string {
  const t = f.total;
  // The nearby list is capped at 8, so at the cap we say "nearest" rather than imply a total.
  const nearby = nearbyCount >= 8
    ? ` The ${num(nearbyCount)} nearest clinics outside ${cityName}, all within 25 miles, are listed further down.`
    : nearbyCount > 0
      ? ` ${cap(num(nearbyCount))} more ${plural(nearbyCount, 'clinic is', 'clinics are')} within 25 miles and listed further down.`
      : '';

  if (t === 1) {
    const c = f.clinics[0];
    const fee = f.free.length ? 'is listed as free' : f.sliding.length ? 'charges by income on a sliding scale' : '';
    const detail = [fee, f.uninsured.length ? 'sees patients without insurance' : '', f.medicaid.length ? 'takes Medicaid' : ''].filter(Boolean);
    const first = c
      ? `${cityName} has one clinic in our directory: ${c.name}${atStreet(c)}.`
      : `${cityName} has one clinic in our directory.`;
    return (first + (detail.length ? ` It ${joinAnd(detail)}.` : '') + nearby).replace(/\.\.(?!\.)/g, '.');
  }

  const sentences = [`${cityName} has ${num(t)} free and low-cost clinics in our directory.`];

  const fr = f.free.length, sl = f.sliding.length;
  if (fr > 0 && sl > 0) {
    sentences.push(`${cap(num(fr))} ${isAre(fr)} listed as free and ${num(sl)} charge${sl === 1 ? 's' : ''} by income on a sliding scale.`);
  } else if (sl === t) {
    sentences.push(`${t === 2 ? 'Both' : `All ${num(t)}`} charge by income on a sliding scale.`);
  } else if (sl > 0) {
    sentences.push(`${cap(num(sl))} charge${sl === 1 ? 's' : ''} by income on a sliding scale.`);
  } else if (fr > 0) {
    sentences.push(fr === t ? `${t === 2 ? 'Both' : `All ${num(t)}`} are listed as free.` : `${cap(num(fr))} ${isAre(fr)} listed as free.`);
  }

  const all = (n: number) => (n === t ? (t === 2 ? 'both' : `all ${num(t)}`) : num(n));
  const verb = (n: number, one: string, many: string) => (n === 1 && n !== t ? one : many);
  const parts: string[] = [];
  const u = f.uninsured.length;
  if (u > 0) parts.push(`${all(u)} ${verb(u, 'sees', 'see')} patients without insurance`);
  const extras: Array<[number, string, string]> = [
    [f.dental.length, 'offers dental care', 'offer dental care'],
    [f.mental.length, 'offers mental health care', 'offer mental health care'],
    [f.weekend.length, 'lists weekend hours', 'list weekend hours'],
    [f.walkins.length, 'takes walk-ins', 'take walk-ins'],
    [f.spanish.length, 'has Spanish-speaking staff listed', 'have Spanish-speaking staff listed'],
  ];
  for (const [n, one, many] of extras) {
    if (n > 0 && parts.length < 3) parts.push(`${all(n)} ${verb(n, one, many)}`);
  }
  if (parts.length > 0) sentences.push(`${cap(joinAnd(parts))}.`);

  return (sentences.join(' ') + nearby).replace(/\.\.(?!\.)/g, '.');
}

/**
 * FAQ for a city hub. `place` is "Houston, TX"; `nearbyCount` is the number of
 * extra clinics within 25 miles that the page also lists (small towns only).
 */
export function cityFaqs(place: string, cityName: string, f: PlaceFacts, nearbyCount = 0): FAQ[] {
  const t = f.total;
  const faqs: FAQ[] = [];
  const clinicsWord = plural(t, 'clinic', 'clinics');
  const only = (list: Clinic[]) => list[0]?.name ?? 'The clinic';
  /** "3 of the 9 clinics in X", "All 4 clinics in X", "Both clinics in X". */
  const share = (n: number) =>
    n === t ? (t === 2 ? `Both clinics in ${cityName}` : `All ${t} clinics in ${cityName}`) : `${cap(num(n))} of the ${t} clinics in ${cityName}`;
  const s = (n: number) => (n === 1 && n !== t ? 's' : '');

  const allOf = (n: number) => (n === t ? (t === 2 ? 'both' : `all ${t}`) : num(n));
  const breakdown = [
    f.free.length > 0 ? `${allOf(f.free.length)} ${isAre(f.free.length === t ? 2 : f.free.length)} listed as free` : '',
    f.sliding.length > 0 ? `${allOf(f.sliding.length)} charge${s(f.sliding.length)} on a sliding scale based on income` : '',
  ].filter(Boolean);
  const oneFee = f.free.length ? ' It is listed as free.' : f.sliding.length ? ' It charges on a sliding scale based on income.' : '';
  faqs.push({
    question: `How many free and low-cost clinics are in ${place}?`,
    answer: (t === 1
      ? `freeclinics.us lists one clinic in ${place}: ${only(f.clinics)}.${oneFee}`
      : `freeclinics.us lists ${t} free and low-cost health clinics in ${place}.`
        + (breakdown.length > 0 ? ` Of these, ${breakdown.join(' and ')}.` : ''))
      + (nearbyCount === 1 ? ' One more clinic is listed within 25 miles.' : nearbyCount > 1 ? ` Another ${nearbyCount} clinics within 25 miles are listed on this page.` : ''),
  });

  if (f.free.length > 0) {
    faqs.push({
      question: `Are there free clinics in ${place}?`,
      answer: (t === 1
        ? `Yes. ${only(f.free)} is listed as free.`
        : `Yes. ${share(f.free.length)} ${isAre(f.free.length === t ? 2 : f.free.length)} listed as free: ${nameList(f.free)}.`)
        + ' Call ahead to confirm, because fees and eligibility can change.',
    });
  } else if (f.sliding.length > 0) {
    faqs.push({
      question: `Are there free clinics in ${place}?`,
      answer: t === 1
        ? `${only(f.sliding)} is not listed as completely free, but it charges on a sliding scale, where what you pay depends on your household income.`
        : `${t === 2 ? 'Neither of the two clinics' : `None of the ${t} clinics`} in ${cityName} is listed as completely free, but ${f.sliding.length === t && t > 2 ? `all ${t}` : num(f.sliding.length)} charge${s(f.sliding.length)} on a sliding scale, where what you pay depends on your household income.`,
    });
  }

  if (f.uninsured.length > 0) {
    const m = f.medicaid.length;
    faqs.push({
      question: `Can I get care in ${cityName} without insurance?`,
      answer: t === 1
        ? `Yes. ${only(f.uninsured)} accepts uninsured patients${m > 0 ? ' and Medicaid' : ''}.`
        : `Yes. ${share(f.uninsured.length)} accept${s(f.uninsured.length)} uninsured patients`
          + (m > 0 ? `, and ${m === t ? (t === 2 ? 'both' : 'all') : num(m)} accept${s(m)} Medicaid` : '')
          + '.',
    });
  }

  if (f.dental.length > 0) {
    faqs.push({
      question: `Where can I get low-cost dental care in ${place}?`,
      answer: t === 1
        ? `${only(f.dental)} lists dental care among its services.`
        : `${cap(num(f.dental.length))} ${plural(f.dental.length, 'clinic', 'clinics')} in ${cityName} ${plural(f.dental.length, 'offers', 'offer')} dental care: ${nameList(f.dental)}.`,
    });
  }

  if (f.weekend.length > 0) {
    faqs.push({
      question: `Are any clinics in ${cityName} open on weekends?`,
      answer: (t === 1
        ? `${only(f.weekend)} lists Saturday or Sunday hours.`
        : `${cap(num(f.weekend.length))} ${plural(f.weekend.length, 'clinic', 'clinics')} in ${cityName} ${plural(f.weekend.length, 'lists', 'list')} Saturday or Sunday hours: ${nameList(f.weekend)}.`)
        + ' Hours change, so call before you go.',
    });
  }

  if (f.spanish.length > 0 && faqs.length < 6) {
    faqs.push({
      question: `Do clinics in ${cityName} have Spanish-speaking staff?`,
      answer: t === 1
        ? `${only(f.spanish)} lists Spanish as a language spoken.`
        : `${share(f.spanish.length)} list${s(f.spanish.length)} Spanish as a language spoken: ${nameList(f.spanish)}.`,
    });
  }

  // Clinic names that end in a period ("..., Inc.") would otherwise double it.
  return faqs.map((f) => ({ ...f, answer: f.answer.replace(/\.\.(?!\.)/g, '.') }));
}

/** FAQ for a state hub. `topCities` is sorted by clinic count, largest first. */
export function stateFaqs(
  stateName: string,
  cityCount: number,
  f: PlaceFacts,
  topCities: Array<{ cityName: string; clinicCount: number }>,
): FAQ[] {
  const t = f.total;
  const fmt = (x: number) => x.toLocaleString('en-US');
  const breakdown = [
    f.free.length > 0 ? `${fmt(f.free.length)} ${isAre(f.free.length)} listed as free` : '',
    f.sliding.length > 0 ? `${fmt(f.sliding.length)} charge${f.sliding.length === 1 ? 's' : ''} on a sliding scale based on income` : '',
  ].filter(Boolean);
  const faqs: FAQ[] = [
    {
      question: `How many free and low-cost clinics are in ${stateName}?`,
      answer: `freeclinics.us lists ${fmt(t)} free and low-cost health ${plural(t, 'clinic', 'clinics')} in ${fmt(cityCount)} ${plural(cityCount, 'city', 'cities')} in ${stateName}.`
        + (breakdown.length > 0 ? ` Of ${t === 1 ? 'it' : 'these'}, ${breakdown.join(' and ')}.` : ''),
    },
  ];
  if (cityCount > 1 && topCities.length > 0) {
    const top = topCities.slice(0, 5).map((c) => `${c.cityName} (${c.clinicCount})`);
    faqs.push({
      question: `Which cities in ${stateName} have the most free and low-cost clinics?`,
      answer: `By number of clinics listed: ${top.length === 1 ? top[0] : `${top.slice(0, -1).join(', ')} and ${top.at(-1)}`}.`,
    });
  }
  if (f.uninsured.length > 0) {
    faqs.push({
      question: `Can I get care in ${stateName} without insurance?`,
      answer: (t === 1
        ? `Yes. The one clinic listed in ${stateName} accepts uninsured patients`
        : `Yes. ${f.uninsured.length.toLocaleString('en-US')} of the ${t.toLocaleString('en-US')} clinics listed in ${stateName} accept uninsured patients`)
        + (f.medicaid.length > 0 ? (t === 1 ? ' and Medicaid' : `, and ${f.medicaid.length.toLocaleString('en-US')} accept Medicaid`) : '')
        + (t === 1 ? '.' : '. Pick your city on this page to see them.'),
    });
  }
  return faqs;
}
