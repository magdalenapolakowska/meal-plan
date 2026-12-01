// Extracts a schema.org Recipe from a page's JSON-LD, or from microdata (itemprop) as a fallback.
// Pure TypeScript with no dependencies, so it runs in the Supabase Edge Function (Deno)
// and in the app's unit tests (Node).

export interface ImportedRecipe {
  title: string;
  imageUrl?: string;
  servings: number;
  ingredients: string[];
  instructions: string[];
  totalTimeMinutes?: number;
  sourceUrl?: string;
}

type Json = unknown;

export function extractJsonLdBlocks(html: string): Json[] {
  const out: Json[] = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const text = m[1].trim().replace(/^<!\[CDATA\[|\]\]>$/g, '');
    try {
      out.push(JSON.parse(text));
    } catch {
      // Some sites put invalid control characters in JSON-LD; try once more without them.
      try {
        out.push(JSON.parse(text.replace(/[\u0000-\u001f]+/g, ' ')));
      } catch {
        /* ignore broken block */
      }
    }
  }
  return out;
}

function isRecipe(node: Json): node is Record<string, Json> {
  if (!node || typeof node !== 'object') return false;
  const t = (node as Record<string, Json>)['@type'];
  return t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'));
}

function findRecipe(node: Json): Record<string, Json> | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipe(n);
      if (r) return r;
    }
    return null;
  }
  if (!node || typeof node !== 'object') return null;
  if (isRecipe(node)) return node;
  const obj = node as Record<string, Json>;
  if (obj['@graph']) return findRecipe(obj['@graph']);
  if (obj.mainEntity) return findRecipe(obj.mainEntity);
  return null;
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  aelig: 'æ', AElig: 'Æ', oslash: 'ø', Oslash: 'Ø', aring: 'å', Aring: 'Å',
  eacute: 'é', frac12: '½', frac14: '¼', frac34: '¾',
};

export function cleanText(s: string): string {
  return s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

function str(v: Json): string | undefined {
  if (typeof v === 'string') return cleanText(v);
  if (typeof v === 'number') return String(v);
  return undefined;
}

function image(v: Json): string | undefined {
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return image(v[0]);
  if (v && typeof v === 'object') return str((v as Record<string, Json>).url);
  return undefined;
}

function instructions(v: Json): string[] {
  if (typeof v === 'string') {
    return v.split(/\n+|<br\s*\/?>|<\/p>/i).map(cleanText).filter(Boolean);
  }
  if (Array.isArray(v)) return v.flatMap(instructions);
  if (v && typeof v === 'object') {
    const o = v as Record<string, Json>;
    if (o['@type'] === 'HowToSection' && o.itemListElement) return instructions(o.itemListElement);
    const t = str(o.text) ?? str(o.name);
    return t ? [t] : [];
  }
  return [];
}

export function parseServings(v: Json): number {
  const s = Array.isArray(v) ? v.map((x) => String(x)).join(' ') : String(v ?? '');
  const m = s.match(/\d+/);
  const n = m ? Number(m[0]) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 4;
}

/** ISO-8601 duration ("PT1H30M") to minutes. */
export function parseDuration(v: Json): number | undefined {
  if (typeof v !== 'string') return undefined;
  const m = v.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/i);
  if (!m || (!m[1] && !m[2] && !m[3])) return undefined;
  return Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

function attr(attrs: string, name: string): string | undefined {
  const m = attrs.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? m[1] ?? m[2] : undefined;
}

/** Inner HTML of the element whose opening tag ends at `start`, balancing nested tags of the same name. */
function innerHtml(html: string, tag: string, start: number): string {
  if (/^(img|meta|link|source|br|hr|input)$/i.test(tag)) return '';
  const re = new RegExp(`<(/?)${tag}\\b[^>]*?(/?)>`, 'gi');
  re.lastIndex = start;
  let depth = 1;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[1]) depth--;
    else if (!m[2]) depth++;
    if (depth === 0) return html.slice(start, m.index);
  }
  return html.slice(start);
}

/** Splits an HTML blob into lines at list items, paragraphs and line breaks. */
function htmlLines(s: string): string[] {
  return s.split(/<\/?(?:li|p|ol|ul|div|h\d)\b[^>]*>|<br\s*\/?>|\n+/i).map(cleanText).filter(Boolean);
}

function metaContent(html: string, prop: string): string | undefined {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  return tag ? attr(tag, 'content') : undefined;
}

/**
 * The recipe's title. Falls back to the page's own title when the markup only names the site
 * (some sites put the publisher's name first), trimming a trailing " - Site name".
 */
export function pageTitle(html: string, found?: string): string | undefined {
  const site = cleanText(metaContent(html, 'og:site_name') ?? '').toLowerCase();
  const isSite = (t?: string) => !t || (!!site && t.toLowerCase() === site);
  if (!isSite(found)) return found;
  const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  const candidates = [metaContent(html, 'og:title'), h1 && cleanText(h1), html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]];
  for (const c of candidates) {
    if (!c) continue;
    let t = cleanText(c);
    if (site) t = t.replace(new RegExp(`\\s*[-|–—:·]\\s*${site.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i'), '').trim();
    if (!isSite(t)) return t;
  }
  return found;
}

/** Reads schema.org Recipe microdata (itemscope/itemprop attributes in the page's HTML). */
export function recipeFromMicrodata(html: string): ImportedRecipe | null {
  const scope = html.search(/itemtype\s*=\s*["']https?:\/\/schema\.org\/Recipe\/?["']/i);
  if (scope < 0) return null;
  const props: Record<string, string[]> = {};
  const lines: Record<string, string[][]> = {};
  const ingredientValues: string[] = [];
  /** Props of the recipe itself, not of nested items such as the author, publisher or rating. */
  const own: Record<string, string[]> = {};
  const nested: Array<[number, number]> = [];
  const re = /<([a-z][a-z0-9]*)\b([^>]*\bitemprop\s*=\s*["']([^"']+)["'][^>]*)>/gi;
  re.lastIndex = scope;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const [, tag, attrs, names] = m;
    const lower = tag.toLowerCase();
    const inner = innerHtml(html, lower, re.lastIndex);
    const inNested = nested.some(([a, b]) => m!.index > a && m!.index < b);
    if (/\bitemscope\b/i.test(attrs)) nested.push([m.index, re.lastIndex + inner.length]);
    const value =
      attr(attrs, 'content') ??
      (lower === 'img' || lower === 'source' ? attr(attrs, 'data-lazy-src') ?? attr(attrs, 'data-src') ?? attr(attrs, 'src') : undefined) ??
      (lower === 'a' || lower === 'link' ? attr(attrs, 'href') : undefined) ??
      (lower === 'time' ? attr(attrs, 'datetime') : undefined) ??
      inner;
    for (const name of names.trim().split(/\s+/)) {
      (props[name] ??= []).push(value);
      if (!inNested) (own[name] ??= []).push(value);
      if (name === 'recipeIngredient' || name === 'ingredients') ingredientValues.push(value);
      (lines[name] ??= []).push(attr(attrs, 'content') != null ? [cleanText(value)] : htmlLines(inner));
    }
  }
  const first = (k: string) => (own[k] ?? props[k])?.map(cleanText).find(Boolean);
  const title = pageTitle(html, first('name'));
  const ingredients = ingredientValues.map(cleanText).filter(Boolean);
  if (!title || !ingredients.length) return null;
  const imageUrl = (own.image ?? props.image)?.map((v) => v.trim()).find((v) => /^https?:\/\//i.test(v));
  const total = parseDuration(first('totalTime')) ??
    (() => {
      const p = parseDuration(first('prepTime')), c = parseDuration(first('cookTime'));
      return p != null || c != null ? (p ?? 0) + (c ?? 0) : undefined;
    })();
  // Steps nested as HowToStep items expose their own "text" props; otherwise split the instruction blocks.
  const steps = props.recipeInstructions ? (lines.recipeInstructions ?? []).flat() : [];
  return {
    title,
    imageUrl,
    servings: parseServings(first('recipeYield')),
    ingredients,
    instructions: steps.length ? steps : (lines.text ?? []).flat(),
    totalTimeMinutes: total,
  };
}

export function recipeFromHtml(html: string): ImportedRecipe | null {
  for (const block of extractJsonLdBlocks(html)) {
    const r = findRecipe(block);
    if (!r) continue;
    const ingredients = (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : r.ingredients ? [r.ingredients].flat() : [])
      .map((x) => str(x))
      .filter((x): x is string => !!x);
    const total = parseDuration(r.totalTime) ??
      (() => {
        const p = parseDuration(r.prepTime), c = parseDuration(r.cookTime);
        return p != null || c != null ? (p ?? 0) + (c ?? 0) : undefined;
      })();
    return {
      title: pageTitle(html, str(r.name)) ?? 'Untitled recipe',
      imageUrl: image(r.image),
      servings: parseServings(r.recipeYield),
      ingredients,
      instructions: instructions(r.recipeInstructions),
      totalTimeMinutes: total,
    };
  }
  return recipeFromMicrodata(html);
}
