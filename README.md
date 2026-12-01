# Meal plan

A shared weekly meal planner for two. Plan dinners for the coming weeks, import recipes from
Danish recipe sites, and get one shopping list for the week with links to nemlig.com.

- **Plan:** pick a recipe for each day and set how many people it's for.
- **Recipes:** paste a link (Valdemarsro, Arla, dk-kogebogen and most sites that publish
  [schema.org Recipe](https://schema.org/Recipe) data) or type one in by hand.
- **Shopping:** ingredients for the week are added up and scaled to your servings
  (2 × 200 g becomes 400 g, ½ onion rounds up to 1). Tick what you have at home; each item has a
  link to a nemlig.com search.

The site is static (GitHub Pages). Shared data, sign-in and recipe fetching run on a free
[Supabase](https://supabase.com) project. Without Supabase settings the site runs in **demo mode**,
where data stays in that one browser.

## About nemlig.com

nemlig.com has no public API, so the app does not log in to nemlig or touch your basket. Each
shopping-list item links to a nemlig search, and you add the product yourself. Filling the basket
automatically would mean using nemlig's private website endpoints with your login. That could
break at any time and is likely against their terms, so it is left as an optional later step.

## About recipe imports

Recipes are fetched one page at a time, only when you paste a link. The fetcher reads the page's
structured recipe data, checks the site's `robots.txt` first, and identifies itself as
`MealPlanBot`. It never crawls. Imported recipes are for your own use; the original link is kept
on each recipe.

## Set up the shared backend (one time, about 10 minutes)

1. Create a free project at [supabase.com](https://supabase.com) (region: Frankfurt or Stockholm).
2. **Database:** open *SQL Editor*, paste [`supabase/migrations/20261201000000_init.sql`](supabase/migrations/20261201000000_init.sql)
   and run it, then do the same with [`supabase/migrations/20261201010000_grants.sql`](supabase/migrations/20261201010000_grants.sql). Then add the two of you (lowercase emails):
   ```sql
   insert into public.members (email, display_name) values
     ('you@example.com', 'You'),
     ('partner@example.com', 'Partner');
   ```
   Only emails in `members` can see or change anything.
3. **Sign-in links:** under *Authentication > URL Configuration*, set *Site URL* to
   `https://<github-user>.github.io/meal-plan/` and add the same URL under *Redirect URLs*.
   To also allow signing in with a typed code (handy on phones, where the link may open in the mail
   app's own browser), go to *Authentication > Emails > Magic Link* and add `{{ .Token }}` to the
   email body, for example `<p>Or enter this code: {{ .Token }}</p>`.
4. **Recipe import function:** either let GitHub deploy it: add the secret `SUPABASE_ACCESS_TOKEN`
   (supabase.com > *Account > Access Tokens*) and the variable `SUPABASE_PROJECT_REF` (the id in your
   project's URL) under *Settings > Secrets and variables > Actions*, then run the
   *Deploy recipe import function* workflow. Or, with the [Supabase CLI](https://supabase.com/docs/guides/cli):
   ```sh
   supabase login
   supabase link --project-ref <project-ref>
   supabase functions deploy import-recipe
   ```
5. **Connect the site:** in GitHub, *Settings > Secrets and variables > Actions > Variables*, add
   `VITE_SUPABASE_URL` (Project URL) and `VITE_SUPABASE_ANON_KEY` (the publishable key, `sb_publishable_…`, or the legacy `anon` public key) from
   Supabase *Project Settings > API*. These are public values by design; the database rules
   protect your data. Then re-run the *Deploy to GitHub Pages* workflow.
6. **Pages:** *Settings > Pages > Source: GitHub Actions*. On a free GitHub plan, Pages needs a
   public repository.

## Develop

```sh
npm install
npm run dev     # http://localhost:5173/meal-plan/ (demo mode unless .env.local has the VITE_ values)
npm test
npm run build
```

Code map: `src/lib/ingredients.ts` parses lines like "2-3 fed hvidløg", `src/lib/shopping.ts`
adds them up, `supabase/functions/_shared/recipe-jsonld.ts` reads recipe data from a page,
`src/lib/supabaseStore.ts` / `localStore.ts` are the shared and demo storage.
