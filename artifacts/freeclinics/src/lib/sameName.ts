// Bigger cities that share this city's name in another state. Search engines
// sometimes show a small town's page for a search that means the big city
// ("std testing austin" → Austin, NV); a link near the top sends those
// visitors to the page they wanted.

import cities from '../data/cities.json';
import { getClinicsByCityState } from './clinics';
import { getState, US_STATES } from './constants';
import { getServicePagesForCity } from './servicePages';

export interface SameNameCity {
  cityName: string;
  stateAbbr: string;
  href: string;
  clinicCount: number;
}

const BY_SLUG: Map<string, Array<{ stateSlug: string; citySlug: string; cityName: string }>> = (() => {
  const map = new Map<string, Array<{ stateSlug: string; citySlug: string; cityName: string }>>();
  for (const c of cities as Array<{ stateSlug: string; citySlug: string; cityName: string }>) {
    if (!(c.stateSlug in US_STATES)) continue;
    map.set(c.citySlug, [...(map.get(c.citySlug) ?? []), c]);
  }
  return map;
})();

/**
 * Up to two same-named cities in other states with at least twice as many
 * listed clinics (and 5 or more). With `serviceSlug`, only cities that have
 * that service page, linking to it.
 */
export function biggerSameNameCities(stateSlug: string, citySlug: string, serviceSlug?: string): SameNameCity[] {
  const own = getClinicsByCityState(stateSlug, citySlug).length;
  return (BY_SLUG.get(citySlug) ?? [])
    .filter((c) => c.stateSlug !== stateSlug)
    .filter((c) => !serviceSlug || getServicePagesForCity(c.stateSlug, c.citySlug).includes(serviceSlug))
    .map((c) => ({
      cityName: c.cityName,
      stateAbbr: getState(c.stateSlug)?.abbr ?? c.stateSlug.toUpperCase(),
      href: `/${c.stateSlug}/${c.citySlug}/${serviceSlug ? `${serviceSlug}/` : ''}`,
      clinicCount: getClinicsByCityState(c.stateSlug, c.citySlug).length,
    }))
    .filter((c) => c.clinicCount >= 5 && c.clinicCount >= own * 2)
    .sort((a, b) => b.clinicCount - a.clinicCount)
    .slice(0, 2);
}
