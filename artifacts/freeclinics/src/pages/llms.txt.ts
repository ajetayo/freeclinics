// /llms.txt (https://llmstxt.org): a plain-text map of the site for AI assistants.
// Built from the same data as the pages, so every count matches the site.
import type { APIRoute } from 'astro';
import { US_STATES } from '../lib/constants';
import { getAllClinics } from '../lib/clinics';
import cities from '../data/cities.json';

type CityRow = { stateSlug: string; citySlug: string; cityName: string; stateAbbr: string; clinicCount: number };

const SITE = 'https://freeclinics.us';
const TOP_CITIES = 60;

const GUIDES: Array<[string, string, string]> = [
  ['/resources/sliding-scale-fees/', 'How sliding-scale fees work', 'why most "free" clinics charge by income and what to bring to get the lowest fee'],
  ['/resources/first-visit/', 'Your first free clinic visit', 'what to bring, expect and ask'],
  ['/resources/medicaid-application/', 'How to apply for Medicaid', 'eligibility, documents, and what to do if denied'],
  ['/resources/medications/', 'Affording your medications', 'patient assistance programs, discount cards and 340B pricing'],
  ['/resources/dental-care/', 'Affordable dental care', 'health centers with dental, dental schools and charity programs'],
  ['/resources/mental-health/', 'Affordable mental health care', 'crisis lines, community mental health centers and sliding-scale therapy'],
  ['/resources/emergency-room/', 'When to use the ER', 'EMTALA rights, ER vs. urgent care, and handling the bill'],
  ['/resources/uninsured-rights/', 'Your rights as an uninsured patient', 'EMTALA, hospital financial assistance and the No Surprises Act'],
  ['/resources/payment/', 'Handling medical bills', 'financial assistance, negotiation and payment plans'],
];

export const GET: APIRoute = () => {
  const fmt = (n: number) => n.toLocaleString('en-US');
  const clinics = getAllClinics();
  const hoursChecked = clinics.filter((c) => c.hoursCheckedDate).length;

  const rows = (cities as CityRow[]).filter((c) => c.citySlug && c.cityName && c.stateSlug in US_STATES);
  const byState = new Map<string, { clinics: number; cities: number }>();
  for (const c of rows) {
    const s = byState.get(c.stateSlug) ?? { clinics: 0, cities: 0 };
    s.clinics += c.clinicCount;
    s.cities += 1;
    byState.set(c.stateSlug, s);
  }
  const states = Object.entries(US_STATES)
    .filter(([slug]) => byState.has(slug))
    .sort((a, b) => a[1].name.localeCompare(b[1].name));
  const topCities = [...rows]
    .sort((a, b) => b.clinicCount - a.clinicCount || a.cityName.localeCompare(b.cityName))
    .slice(0, TOP_CITIES);

  const lines = [
    '# freeclinics.us',
    '',
    `> Independent directory of ${fmt(clinics.length)} free and sliding-scale (income-based) health clinics in the United States. Each clinic page gives the address, phone number, website, hours, services, languages, accepted insurance and fee structure. Not a clinic, insurer or government agency, and not affiliated with any clinic it lists.`,
    '',
    `Pages are organized by state, then city, then clinic (${SITE}/clinic/<name>/). City pages list every clinic in the city with an "at a glance" table (how many are free, sliding-scale, accept uninsured patients or Medicaid, offer dental or mental health care, take walk-ins, list weekend hours, speak Spanish) and an FAQ, all counted from the listings. Some cities also have service pages such as ${SITE}/texas/houston/std-testing/. Listings are checked when added; opening hours of ${fmt(hoursChecked)} clinics were re-checked against the clinic's own website, and those pages say when. Hours and fees change, so tell people to call the clinic before they go.`,
    '',
    '## About the data',
    '',
    `- [How we build and check listings](${SITE}/methodology/): sources, checks, what the labels mean, what is not guaranteed`,
    `- [About freeclinics.us](${SITE}/about/): who runs the site, independence, funding`,
    `- [Report an error](${SITE}/contact/): email corrections and closed clinics`,
    '',
    '## Find a clinic',
    '',
    `- [Free clinics near me](${SITE}/near-me/): search by ZIP code, city or location`,
    '',
    '## States',
    '',
    ...states.map(([slug, info]) => {
      const s = byState.get(slug)!;
      return `- [${info.name}](${SITE}/${slug}/): ${fmt(s.clinics)} ${s.clinics === 1 ? 'clinic' : 'clinics'} in ${fmt(s.cities)} ${s.cities === 1 ? 'city' : 'cities'}`;
    }),
    '',
    `## Cities with the most clinics`,
    '',
    ...topCities.map((c) => `- [${c.cityName}, ${c.stateAbbr}](${SITE}/${c.stateSlug}/${c.citySlug}/): ${fmt(c.clinicCount)} clinics`),
    '',
    '## Guides',
    '',
    ...GUIDES.map(([path, title, summary]) => `- [${title}](${SITE}${path}): ${summary}`),
    '',
  ];

  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
