// nemlig.com has no public API. For now each shopping-list item links to a search on
// nemlig.com, and you add the product to your basket yourself.
// UNVERIFIED: the search URL format could not be checked from the build environment.
export const NEMLIG_SEARCH_URL = 'https://www.nemlig.com/?search=';

/** Strips words that hurt a product search, e.g. "finthakket", "evt.". */
export function searchTerm(name: string): string {
  return name
    .replace(/\b(evt\.?|eventuelt|fx|finthakket|grofthakket|i tern|i skiver|revet|presset|frisk(e)?|store?|små|lille)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim() || name;
}

export function nemligSearchUrl(name: string): string {
  return NEMLIG_SEARCH_URL + encodeURIComponent(searchTerm(name));
}
