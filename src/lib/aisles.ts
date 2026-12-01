import { ingredientKey } from './ingredients';

export interface Aisle {
  id: string;
  label: string;
  /** Word stems; an ingredient belongs here when one of its words starts with or ends with a stem. */
  words: string[];
}

// Order follows a typical walk through a Danish supermarket.
export const AISLES: Aisle[] = [
  {
    id: 'produce', label: 'Fruit & veg',
    words: ['løg', 'hvidløg', 'porre', 'gulerod', 'gulerød', 'kartof', 'tomat', 'agurk', 'salat', 'spinat', 'kål', 'broccoli', 'blomkål',
      'peberfrugt', 'squash', 'aubergine', 'champignon', 'svampe', 'citron', 'lime', 'æble', 'pære', 'banan', 'appelsin', 'bær',
      'ingefær', 'chili', 'persille', 'koriander', 'basilikum', 'dild', 'purløg', 'timian', 'rosmarin', 'mynte', 'avocado', 'selleri',
      'pastinak', 'rødbede', 'majs', 'ærter', 'bønnespirer', 'forårsløg', 'skalotte', 'rucola', 'fennikel', 'græskar', 'asparges', 'radise',
      'grønkål', 'spidskål', 'hokkaido', 'jordskok', 'frugt', 'urter', 'mango', 'ananas', 'vindrue', 'kiwi', 'melon'],
  },
  {
    id: 'meat', label: 'Meat & fish',
    words: ['kød', 'oksekød', 'svinekød', 'kylling', 'kalkun', 'bacon', 'skinke', 'pølse', 'medister', 'flæsk', 'mørbrad', 'filet', 'bryst',
      'lår', 'andebryst', 'lam', 'kalv', 'laks', 'torsk', 'rejer', 'tun', 'fisk', 'sej', 'rødspætte', 'makrel', 'sild', 'muslinger', 'chorizo',
      'spegepølse', 'hakket', 'culotte', 'entrecote', 'kotelet', 'ribben', 'frikadelle'],
  },
  {
    id: 'dairy', label: 'Dairy & eggs',
    words: ['mælk', 'fløde', 'smør', 'ost', 'parmesan', 'mozzarella', 'feta', 'yoghurt', 'skyr', 'creme', 'cremefraiche', 'æg', 'kvark',
      'mascarpone', 'ricotta', 'hytteost', 'flødeost', 'kærnemælk', 'piskefløde', 'madlavningsfløde', 'halloumi', 'cheddar'],
  },
  {
    id: 'bakery', label: 'Bread & bakery',
    words: ['brød', 'boller', 'rugbrød', 'tortilla', 'pitabrød', 'pita', 'baguette', 'naan', 'wraps', 'burgerboller', 'flutes', 'toast'],
  },
  {
    id: 'pantry', label: 'Pasta, rice & cans',
    words: ['pasta', 'spaghetti', 'penne', 'lasagne', 'nudler', 'ris', 'bulgur', 'couscous', 'quinoa', 'mel', 'hvedemel', 'sukker',
      'havregryn', 'dåse', 'kikærter', 'linser', 'bønner', 'kidneybønner', 'hakkede', 'passata', 'tomatpuré', 'kokosmælk', 'bouillon',
      'fond', 'nødder', 'mandler', 'cashew', 'rosiner', 'gær', 'bagepulver', 'kakao', 'chokolade', 'honning', 'sirup', 'majsstivelse',
      'rasp', 'tacoskaller', 'gnocchi', 'risotto', 'tortellini'],
  },
  {
    id: 'spices', label: 'Spices, oils & sauces',
    words: ['salt', 'peber', 'olie', 'olivenolie', 'rapsolie', 'eddike', 'balsamico', 'sojasauce', 'soja', 'ketchup', 'sennep', 'mayonnaise',
      'karry', 'karrypasta', 'paprika', 'spidskommen', 'kanel', 'oregano', 'krydderi', 'krydderier', 'kardemomme', 'muskat', 'gurkemeje',
      'laurbærblade', 'chiliflager', 'fiskesauce', 'worcestershire', 'pesto', 'tahin', 'sriracha', 'sambal', 'vanilje', 'garam', 'taco',
      'sauce', 'dressing'],
  },
  {
    id: 'frozen', label: 'Frozen',
    words: ['frosne', 'frossen', 'frost', 'is'],
  },
];

export const OTHER: Aisle = { id: 'other', label: 'Other', words: [] };

/**
 * The aisle for an ingredient. Words are checked from the last one (the noun in Danish:
 * "hakket oksekød", "frosne ærter"), and longer stems win over shorter ones.
 */
export function aisleFor(name: string): Aisle {
  const key = ingredientKey(name);
  if (/\b(hakkede|flåede) tomater\b|\bdåse\b/.test(key)) return AISLES.find((a) => a.id === 'pantry')!;
  const words = key.split(' ').filter(Boolean);
  if (words.some((w) => w === 'frosne' || w === 'frossen' || w === 'frost')) return AISLES.find((a) => a.id === 'frozen')!;
  for (const w of [...words].reverse()) {
    let best: { aisle: Aisle; len: number } | null = null;
    for (const a of AISLES) {
      for (const stem of a.words) {
        // Danish compounds end in their main noun ("rødløg"), so short stems only match at the end.
        const hit = w === stem || (stem.length >= 3 && w.endsWith(stem)) || (stem.length >= 4 && w.startsWith(stem));
        if (hit && (!best || stem.length > best.len)) best = { aisle: a, len: stem.length };
      }
    }
    if (best) return best.aisle;
  }
  return OTHER;
}
