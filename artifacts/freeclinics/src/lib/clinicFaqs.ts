// Per-clinic FAQ, answered only from that clinic's own listing. A question is
// asked only when the listing can answer it: a clinic with no hours on file
// gets no hours question, one with no fee line gets no cost question. Gives
// every clinic page text that is specific to it (Search Console showed ~5k
// clinic pages crawled but not indexed, with no data difference from indexed
// ones).

import type { Clinic, FAQ } from './types';
import { clinicShortName } from './titles';
import {
  feeKind, noOneTurnedAway, hoursKind, hoursProse, joinAnd, languageList, servicePhrases, realServiceCount, walkIns,
} from './clinicCopy';

export function clinicFaqs(clinic: Clinic): FAQ[] {
  const name = clinicShortName(clinic);
  const faqs: FAQ[] = [];
  const insurance = new Set(clinic.insuranceAccepted.map((i) => i.trim().toLowerCase()));
  const call = (what: string) => (clinic.phone ? `Call ${clinic.phone} ${what}.` : `Call ${what}.`);

  // Cost
  const kind = feeKind(clinic);
  const fee = (() => {
    switch (kind) {
      case 'sliding': return `${name} charges on a sliding scale, so what you pay depends on your household income and family size.`
        + (noOneTurnedAway(clinic) ? ' Its listing says no one is turned away for inability to pay.' : '');
      case 'free': return `${name} is listed as free, with no fee for visits.`;
      case 'free-or-low': return `${name} is listed as free or low cost.`;
      case 'donation': return `${name} does not list a set fee. Its listing says "${(clinic.feeStructure ?? '').trim().toLowerCase()}".`;
      case 'assistance': return `${name} offers financial assistance. Ask about it when you call or check in.`;
      case 'assistance-residents': return `${name} offers financial assistance to people who live in its service area.`;
      case 'low': return `${name} is listed as low cost.`;
      case 'under-50': return `${name} lists visits at $50 or less.`;
      default: return null;
    }
  })();
  if (fee) {
    const e = (clinic.incomeEligibility ?? '').trim();
    const fpl = e.match(/at or below (\d+)% federal poverty level/i);
    const eligibility = fpl ? ` To qualify, your household income must be at or below ${fpl[1]}% of the federal poverty level.`
      : /^all income levels/i.test(e) ? ' It accepts patients at all income levels.'
      : /^low\/no income$/i.test(e) ? ' It serves patients with low or no income.'
      : /^low income$/i.test(e) ? ' It serves low-income patients.'
      : /federal poverty level/i.test(e) ? ' Eligibility is based on the federal poverty level.'
      : '';
    faqs.push({
      question: `How much does a visit to ${name} cost?`,
      answer: `${fee}${eligibility} ${call(kind === 'free' ? 'to confirm before you go, because fees and eligibility can change' : 'to ask what your visit will cost')}`,
    });
  }

  // Insurance
  const plans = ['Medicaid', 'Medicare'].filter((p) => insurance.has(p.toLowerCase()));
  if (insurance.has('uninsured only')) {
    faqs.push({ question: `Can I go to ${name} without insurance?`, answer: 'Yes. The clinic sees only patients without insurance.' });
  } else if (insurance.has('uninsured')) {
    faqs.push({
      question: `Can I go to ${name} without insurance?`,
      answer: `Yes. The clinic sees patients without insurance.${plans.length > 0 ? ` It also takes ${joinAnd(plans)}.` : ''}`,
    });
  } else if (plans.length > 0) {
    faqs.push({
      question: `Does ${name} take ${plans.join(' or ')}?`,
      answer: `Yes. The clinic takes ${joinAnd(plans)}. The listing does not say whether it sees patients without insurance, so call to ask.`,
    });
  }

  // Hours: only when the listing has days or times.
  const hk = hoursKind(clinic);
  if (hk === 'times') {
    faqs.push({
      question: `What are ${name}'s hours?`,
      answer: `${name} is open ${hoursProse(clinic)}. Hours can change around holidays, so call ahead.`,
    });
  } else if (hk === 'days') {
    faqs.push({
      question: `What days is ${name} open?`,
      answer: `${name} is open ${(clinic.hours ?? '').trim().replace(/\s*-\s*/g, ' to ')}. The listing does not give opening times. ${call('to check before you go')}`,
    });
  } else if (hk === 'appointment') {
    faqs.push({
      question: `Do I need an appointment at ${name}?`,
      answer: `Yes. Visits are by appointment only. ${call('to book')}`,
    });
  }

  // Walk-ins: only when the listing says either way.
  const walk = walkIns(clinic);
  if (walk && hk !== 'appointment') {
    faqs.push({
      question: `Does ${name} take walk-ins?`,
      answer: walk === 'yes'
        ? 'Yes. Its listing says walk-ins are accepted. Call ahead if you can, since wait times vary.'
        : 'No. Its listing says walk-ins are not accepted, so call to make an appointment.',
    });
  }

  // Services
  const services = servicePhrases(clinic, 6);
  if (services.length > 0) {
    const total = realServiceCount(clinic);
    faqs.push({
      question: `What services does ${name} offer?`,
      answer: `The clinic offers ${joinAnd(services)}.${total >= services.length + 3 ? ` The full list of ${total} services is further up this page.` : ''}`,
    });
  }

  // Languages
  const languages = languageList(clinic).filter((l) => !/^english$/i.test(l));
  if (languages.length > 0) {
    const named = languages.filter((l) => !/translation service/i.test(l));
    const translation = named.length < languages.length;
    const answer = named.length > 0
      ? `Yes. Besides English, the listing shows ${joinAnd(named)}${translation ? ', with other languages through a translation service' : ''}.`
      : 'The listing shows English, with other languages through a translation service.';
    faqs.push({ question: `Does ${name} have staff who speak languages other than English?`, answer });
  }

  // Address
  if (clinic.streetAddress) {
    faqs.push({
      question: `Where is ${name}?`,
      answer: `${name} is at ${clinic.streetAddress.trim()}, ${clinic.city}, ${clinic.stateAbbr}${clinic.postalCode ? ` ${clinic.postalCode}` : ''}.`,
    });
  }

  return faqs.map((f) => ({ ...f, answer: f.answer.replace(/\.\.(?!\.)/g, '.') }));
}
