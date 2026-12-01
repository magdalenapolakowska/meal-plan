// Extracts a schema.org Recipe from a page's JSON-LD.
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
      title: str(r.name) ?? 'Untitled recipe',
      imageUrl: image(r.image),
      servings: parseServings(r.recipeYield),
      ingredients,
      instructions: instructions(r.recipeInstructions),
      totalTimeMinutes: total,
    };
  }
  return null;
}
