import type { Recipe } from './types';

// Two hand-written examples so demo mode isn't empty.
export const SAMPLE_RECIPES: Recipe[] = [
  {
    id: 'sample-chili',
    title: 'Chili con carne',
    servings: 4,
    ingredients: [
      '500 g hakket oksekød', '1 løg', '2 fed hvidløg', '1 dåse hakkede tomater (400 g)',
      '1 dåse kidneybønner', '2 tsk spidskommen', '1 tsk chili', '2 dl ris', 'salt og peber',
    ],
    instructions: [
      'Brun kødet i en gryde med løg og hvidløg.',
      'Tilsæt krydderier, tomater og bønner, og lad det simre i 30 minutter.',
      'Kog risene og server.',
    ],
    totalTimeMinutes: 45,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'sample-pasta',
    title: 'Pasta with spinach and feta',
    servings: 2,
    ingredients: ['250 g pasta', '100 g babyspinat', '100 g feta', '1 fed hvidløg', '2 spsk olivenolie', '½ citron'],
    instructions: [
      'Cook the pasta.',
      'Fry the garlic in oil, add spinach until it wilts.',
      'Toss with pasta, crumble the feta over and finish with lemon.',
    ],
    totalTimeMinutes: 20,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
];
