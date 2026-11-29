// Per-clinic FAQ, answered only from that clinic's own listing. A question is
// asked only when the listing can answer it, and fee, eligibility and hours
// are quoted as listed rather than interpreted. Gives every clinic page text
// that is specific to it (Search Console showed ~5k clinic pages crawled but
// not indexed, with no data difference from indexed ones).

import type { Clinic, FAQ } from './types';
import { clinicShortName } from './titles';
import { hoursLabel, hasTimes } from './hours';

const list = (items: string[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

export function clinicFaqs(clinic: Clinic): FAQ[] {
  const name = clinicShortName(clinic);
  const faqs: FAQ[] = [];
  const insurance = new Set(clinic.insuranceAccepted.map((i) => i.toLowerCase()));

  if (clinic.feeStructure) {
    const elig = clinic.incomeEligibility ? ` Eligibility: ${clinic.incomeEligibility}.` : '';
    faqs.push({
      question: `How much does a visit to ${name} cost?`,
      answer: `The clinic lists its fee structure as "${clinic.feeStructure}".${elig} Call${clinic.phone ? ` ${clinic.phone}` : ''} to confirm what your visit will cost before you go.`,
    });
  }

  const uninsured = insurance.has('uninsured') || insurance.has('uninsured only');
  const plans = ['Medicaid', 'Medicare'].filter((p) => insurance.has(p.toLowerCase()));
  if (uninsured || plans.length > 0) {
    const parts = [
      uninsured ? `${name} lists uninsured patients as accepted` : null,
      plans.length > 0 ? `${uninsured ? 'and also lists' : `${name} lists`} ${list(plans)}` : null,
    ].filter(Boolean).join(' ');
    faqs.push({
      question: `Can I go to ${name} without insurance?`,
      answer: uninsured
        ? `Yes. ${parts}.`
        : `The listing does not mention uninsured patients. ${parts}. Call to ask about self-pay options.`,
    });
  }

  faqs.push({
    question: `What are ${name}'s hours?`,
    answer: hasTimes(clinic.hours)
      ? `Listed hours are ${hoursLabel(clinic.hours)}. Hours can change, so call ahead on holidays.`
      : `The listing shows "${hoursLabel(clinic.hours)}" without exact times.${clinic.phone ? ` Call ${clinic.phone} to confirm when the clinic is open.` : ''}`,
  });

  if (clinic.services.length > 0) {
    const shown = clinic.services.slice(0, 8);
    const more = clinic.services.length - shown.length;
    faqs.push({
      question: `What services does ${name} offer?`,
      answer: `The listing includes ${list(shown)}${more > 0 ? `, plus ${more} more listed on this page` : ''}.`,
    });
  }

  const otherLanguages = clinic.languages.filter((l) => !/^english$/i.test(l.trim()));
  if (otherLanguages.length > 0) {
    faqs.push({
      question: `Does ${name} have staff who speak languages other than English?`,
      answer: `Yes. Besides English, the listing shows ${list(otherLanguages)}.`,
    });
  }

  if (clinic.streetAddress) {
    faqs.push({
      question: `Where is ${name}?`,
      answer: `${clinic.streetAddress}, ${clinic.city}, ${clinic.stateAbbr}${clinic.postalCode ? ` ${clinic.postalCode}` : ''}.`,
    });
  }

  return faqs;
}
