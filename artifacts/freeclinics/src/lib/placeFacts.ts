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

/**
 * FAQ for a city hub. `place` is "Houston, TX"; `nearbyCount` is the number of
 * extra clinics within 25 miles that the page also lists (small towns only).
 */
export function cityFaqs(place: string, cityName: string, f: PlaceFacts, nearbyCount = 0): FAQ[] {
  const t = f.total;
  const faqs: FAQ[] = [];
  const clinicsWord = plural(t, 'clinic', 'clinics');

  const breakdown = [
    f.free.length > 0 ? `${f.free.length} ${isAre(f.free.length)} listed as free` : '',
    f.sliding.length > 0 ? `${f.sliding.length} charge${f.sliding.length === 1 ? 's' : ''} on a sliding scale based on income` : '',
  ].filter(Boolean);
  faqs.push({
    question: `How many free and low-cost clinics are in ${place}?`,
    answer: `freeclinics.us lists ${t} free and low-cost health ${clinicsWord} in ${place}.`
      + (breakdown.length > 0 ? ` Of ${t === 1 ? 'it' : 'these'}, ${breakdown.join(' and ')}.` : '')
      + (nearbyCount > 0 ? ` Another ${nearbyCount} ${plural(nearbyCount, 'clinic is', 'clinics are')} listed within 25 miles.` : ''),
  });

  if (f.free.length > 0) {
    faqs.push({
      question: `Are there free clinics in ${place}?`,
      answer: `Yes. ${f.free.length} of the ${t} ${clinicsWord} listed in ${cityName} ${isAre(f.free.length)} listed as free: ${nameList(f.free)}. Call ahead to confirm, because fees and eligibility can change.`,
    });
  } else if (f.sliding.length > 0) {
    faqs.push({
      question: `Are there free clinics in ${place}?`,
      answer: `None of the ${t} ${clinicsWord} listed in ${cityName} ${plural(t, 'is', 'are')} listed as completely free, but ${f.sliding.length} charge${f.sliding.length === 1 ? 's' : ''} on a sliding scale, where what you pay depends on your household income.`,
    });
  }

  if (f.uninsured.length > 0) {
    faqs.push({
      question: `Can I get care in ${cityName} without insurance?`,
      answer: `Yes. ${f.uninsured.length} of the ${t} ${clinicsWord} listed in ${cityName} accept${f.uninsured.length === 1 ? 's' : ''} uninsured patients`
        + (f.medicaid.length > 0 ? `, and ${f.medicaid.length} accept${f.medicaid.length === 1 ? 's' : ''} Medicaid` : '')
        + '.',
    });
  }

  if (f.dental.length > 0) {
    faqs.push({
      question: `Where can I get low-cost dental care in ${place}?`,
      answer: `${f.dental.length} ${plural(f.dental.length, 'clinic', 'clinics')} listed in ${cityName} ${plural(f.dental.length, 'offers', 'offer')} dental care: ${nameList(f.dental)}.`,
    });
  }

  if (f.weekend.length > 0) {
    faqs.push({
      question: `Are any clinics in ${cityName} open on weekends?`,
      answer: `${f.weekend.length} ${plural(f.weekend.length, 'clinic', 'clinics')} in ${cityName} ${plural(f.weekend.length, 'lists', 'list')} Saturday or Sunday hours: ${nameList(f.weekend)}. Hours change, so call before you go.`,
    });
  }

  if (f.spanish.length > 0 && faqs.length < 6) {
    faqs.push({
      question: `Do clinics in ${cityName} have Spanish-speaking staff?`,
      answer: `${f.spanish.length} of the ${t} ${clinicsWord} listed in ${cityName} ${plural(f.spanish.length, 'lists', 'list')} Spanish as a language spoken: ${nameList(f.spanish)}.`,
    });
  }

  return faqs;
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
      answer: `Yes. ${f.uninsured.length.toLocaleString('en-US')} of the ${t.toLocaleString('en-US')} clinics listed in ${stateName} accept uninsured patients`
        + (f.medicaid.length > 0 ? `, and ${f.medicaid.length.toLocaleString('en-US')} accept Medicaid` : '')
        + '. Pick your city on this page to see them.',
    });
  }
  return faqs;
}
