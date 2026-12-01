// Supabase Edge Function: fetches a recipe page and returns its schema.org Recipe.
// Browsers can't read other sites directly (CORS), so the app calls this instead.
// Only signed-in household members may call it. It fetches one page per request,
// respects robots.txt and never crawls.
import { createClient } from 'npm:@supabase/supabase-js@2.50.0';
import { recipeFromHtml } from '../_shared/recipe-jsonld.ts';

const USER_AGENT = 'MealPlanBot/0.1 (personal meal planner; one fetch per recipe a user adds)';
const MAX_BYTES = 3_000_000;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

async function allowedByRobots(url: URL): Promise<boolean> {
  try {
    const res = await fetch(`${url.origin}/robots.txt`, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return true;
    const lines = (await res.text()).split(/\r?\n/);
    let applies = false;
    const disallow: string[] = [];
    const allow: string[] = [];
    for (const raw of lines) {
      const line = raw.replace(/#.*/, '').trim();
      const [k, ...rest] = line.split(':');
      const key = k?.trim().toLowerCase();
      const val = rest.join(':').trim();
      if (key === 'user-agent') applies = val === '*' || /mealplanbot/i.test(val);
      else if (applies && key === 'disallow' && val) disallow.push(val);
      else if (applies && key === 'allow' && val) allow.push(val);
    }
    const path = url.pathname + url.search;
    const longest = (rules: string[]) => Math.max(-1, ...rules.filter((r) => path.startsWith(r.replace(/\*.*$/, ''))).map((r) => r.length));
    return longest(allow) >= longest(disallow);
  } catch {
    return true;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  // The app sends its public key (legacy anon key or newer sb_publishable_ key) as `apikey`.
  const apiKey = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  if (!apiKey) return json({ error: 'Missing API key' }, 401);
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, apiKey, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: isMember, error: memberError } = await supabase.rpc('is_member');
  if (memberError || !isMember) return json({ error: 'Not a member of this meal planner' }, 403);

  let url: URL;
  try {
    const body = await req.json();
    url = new URL(String(body.url));
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error();
  } catch {
    return json({ error: 'Send {"url": "https://..."}' }, 400);
  }

  if (!(await allowedByRobots(url))) return json({ error: `${url.hostname} asks bots not to read this page (robots.txt).` }, 422);

  let html: string;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html', 'Accept-Language': 'da,en;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return json({ error: `The site answered ${res.status}.` }, 502);
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return json({ error: 'Page is too large.' }, 502);
    html = new TextDecoder().decode(buf);
  } catch {
    return json({ error: 'Could not reach that page.' }, 502);
  }

  const recipe = recipeFromHtml(html);
  if (!recipe) return json({ error: 'No recipe data found on that page. You can add it by hand instead.' }, 422);
  return json({ recipe: { ...recipe, sourceUrl: url.toString() } });
});
