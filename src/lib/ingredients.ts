// Parses Danish (and simple English) ingredient lines such as
//   "400 g hakket oksekød", "2 dl mælk", "½ tsk salt", "2-3 fed hvidløg",
//   "1 dåse hakkede tomater (400 g)", "salt og peber".

export type UnitFamily = 'mass' | 'volume' | 'count';

export interface Unit {
  key: string; // canonical key, e.g. "g", "dl", "stk"
  family: UnitFamily;
  /** Factor to the family's base unit (g for mass, ml for volume). Count units are 1. */
  toBase: number;
}

export interface ParsedIngredient {
  raw: string;
  quantity: number | null;
  unit: Unit | null;
  name: string;
  note?: string;
}

const UNITS: Record<string, Unit> = {};
function unit(key: string, family: UnitFamily, toBase: number, aliases: string[] = []) {
  const u: Unit = { key, family, toBase };
  for (const a of [key, ...aliases]) UNITS[a] = u;
}

unit('kg', 'mass', 1000, ['kilo']);
unit('g', 'mass', 1, ['gr', 'gram', 'grams']);
unit('l', 'volume', 1000, ['liter', 'litre', 'ltr']);
unit('dl', 'volume', 100);
unit('cl', 'volume', 10);
unit('ml', 'volume', 1);
unit('spsk', 'volume', 15, ['tbsp', 'ss']);
unit('tsk', 'volume', 5, ['tsp', 'ts']);
unit('knsp', 'volume', 0.5, ['knivspids']);
unit('stk', 'count', 1, ['stk.', 'styk', 'stykker', 'pcs']);
unit('fed', 'count', 1);
unit('dåse', 'count', 1, ['dåser', 'ds', 'ds.', 'can', 'cans']);
unit('pakke', 'count', 1, ['pakker', 'pk', 'pk.', 'pakning']);
unit('bdt', 'count', 1, ['bundt', 'bundter', 'bdt.']);
unit('glas', 'count', 1);
unit('skive', 'count', 1, ['skiver']);
unit('håndfuld', 'count', 1, ['håndfulde', 'hf']);
unit('nip', 'count', 1);
unit('stilk', 'count', 1, ['stilke']);
unit('blad', 'count', 1, ['blade']);
unit('bakke', 'count', 1, ['bakker']);
unit('pose', 'count', 1, ['poser']);
unit('stang', 'count', 1, ['stænger']);
unit('kop', 'volume', 240, ['cup', 'cups', 'kopper']);

const FRACTIONS: Record<string, number> = {
  '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125,
};

/** Parses "2", "1,5", "1.5", "½", "1½", "1 1/2", "3/4". Returns null if not a number. */
export function parseNumber(token: string): number | null {
  const t = token.trim();
  if (!t) return null;
  const mixedUnicode = t.match(/^(\d+)?\s*([½¼¾⅓⅔⅛])$/);
  if (mixedUnicode) return (mixedUnicode[1] ? Number(mixedUnicode[1]) : 0) + FRACTIONS[mixedUnicode[2]];
  const mixed = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = t.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  if (/^\d+([.,]\d+)?$/.test(t)) return Number(t.replace(',', '.'));
  return null;
}

const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d*[½¼¾⅓⅔⅛]|\d+(?:[.,]\d+)?)`;
// Leading quantity, optionally a range like "2-3" (we take the upper bound so you buy enough).
const QTY_RE = new RegExp(String.raw`^(${NUM})(?:\s*(?:-|–|til)\s*(${NUM}))?\s*`, 'i');

export function parseIngredient(line: string): ParsedIngredient {
  const raw = line.replace(/\s+/g, ' ').trim();
  let rest = raw;
  let quantity: number | null = null;
  let note: string | undefined;

  const q = rest.match(QTY_RE);
  if (q) {
    quantity = parseNumber(q[2] ?? q[1]);
    rest = rest.slice(q[0].length);
  }

  let parsedUnit: Unit | null = null;
  const u = rest.match(/^([\p{L}.]+)\s*/u);
  if (u) {
    const candidate = UNITS[u[1].toLowerCase()];
    // A unit word must be followed by something (otherwise "2 løg" -> unit "løg"? no: løg isn't a unit anyway).
    if (candidate && rest.slice(u[0].length).trim()) {
      parsedUnit = candidate;
      rest = rest.slice(u[0].length);
    }
  }

  // Bracketed notes: "(400 g)", and trailing ", finthakket".
  const paren = rest.match(/\s*\(([^)]*)\)\s*/);
  if (paren) {
    note = paren[1].trim();
    rest = (rest.slice(0, paren.index) + ' ' + rest.slice(paren.index! + paren[0].length)).trim();
  }
  const comma = rest.indexOf(',');
  if (comma > 0) {
    const after = rest.slice(comma + 1).trim();
    note = note ? `${note}; ${after}` : after;
    rest = rest.slice(0, comma).trim();
  }

  const name = rest.replace(/^(af|of)\s+/i, '').trim();
  return { raw, quantity, unit: parsedUnit, name: name || raw, note: note || undefined };
}

/** Normalised key used to merge the same ingredient across recipes. */
export function ingredientKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .replace(/\b(evt|eventuelt|fx|ca|optional)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatQuantity(n: number): string {
  if (Number.isInteger(n)) return String(n);
  const rounded = Math.round(n * 100) / 100;
  return String(rounded).replace('.', ',');
}
