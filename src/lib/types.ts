export interface Recipe {
  id: string;
  title: string;
  sourceUrl?: string;
  imageUrl?: string;
  /** How many portions the ingredient list is written for. */
  servings: number;
  ingredients: string[];
  instructions: string[];
  totalTimeMinutes?: number;
  favorite?: boolean;
  /** Shared household rating, 1 to 5 stars. */
  rating?: number;
  /** Note for next time, e.g. "more chili". */
  ratingNote?: string;
  createdAt: string;
}

export interface PlannedMeal {
  id: string;
  /** ISO date, e.g. "2026-12-07". */
  date: string;
  recipeId: string;
  servings: number;
  /** Set when this meal is leftovers from another planned meal; it adds nothing to the shopping list. */
  leftoverOf?: string;
}

/** Something always at home (fridge or pantry), left off the shopping list. Shared by the household. */
export interface PantryItem {
  id: string;
  text: string;
}

export interface ExtraItem {
  id: string;
  /** ISO week key, e.g. "2026-W50". */
  week: string;
  text: string;
}

export interface CheckedItem {
  week: string;
  key: string;
}
