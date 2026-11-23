import { z } from 'zod';
import { socialImportPolicy } from '../src/config/loading';
import { restaurantSearchLocation, restaurantSearchTerm } from '../src/lib/restaurantDiscovery';
import { canonicalYelpUrl } from '../src/lib/restaurantYelp';
import { RestaurantImportError } from './restaurantFetch';
import { readProviderJson, takeRestaurantLookupQuota } from './restaurantSocialImport';

const businessList = z.object({ businesses: z.array(z.unknown()).max(50) });
const business = z.object({
  url: z
    .string()
    .max(2048)
    .refine((url) => canonicalYelpUrl(url) !== null),
  name: z.string().trim().min(1).max(200),
  location: z.object({ display_address: z.array(z.string().max(150)).max(3) }).optional(),
});

export async function handleYelpSearch(request: Request, fetcher: typeof fetch, owner: string) {
  const json = (body: unknown, status = 200) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  const { searchParams } = new URL(request.url);
  const term = restaurantSearchTerm.safeParse(searchParams.get('term'));
  const location = restaurantSearchLocation.safeParse(searchParams.get('location'));
  if (!term.success || !location.success)
    return json(
      { error: 'Enter a restaurant or cuisine and a city, neighborhood, or ZIP code.' },
      400,
    );

  const key = process.env.YELP_API_KEY;
  if (!key)
    return json(
      { error: 'Yelp search needs a Yelp Places API key. You can still import a Yelp link.' },
      503,
    );

  try {
    takeRestaurantLookupQuota(owner, 'yelp:search');
    const url = new URL('https://api.yelp.com/v3/businesses/search');
    url.search = new URLSearchParams({
      term: term.data,
      location: location.data,
      categories: 'restaurants,food',
      limit: '8',
    }).toString();
    const response = await fetcher(url, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(socialImportPolicy.providerTimeoutMs),
    });
    if (response.status === 429)
      return json({ error: 'Yelp search is busy. Try again later.' }, 429);
    if (response.status === 400)
      return json(
        { error: 'Yelp couldn’t search this location. Try a city and state or ZIP code.' },
        400,
      );
    if (!response.ok)
      throw new RestaurantImportError(
        'Yelp search is unavailable. Check the Yelp Places API key and plan.',
        502,
      );
    const { businesses } = businessList.parse(await readProviderJson(response, 'Yelp'));
    const results = businesses.slice(0, 8).flatMap((value) => {
      const parsed = business.safeParse(value);
      if (!parsed.success) return [];
      const { url, name, location } = parsed.data;
      return [{ url, title: name, description: location?.display_address.join(', ') ?? '' }];
    });
    return json({ results });
  } catch (error) {
    if (error instanceof RestaurantImportError) return json({ error: error.message }, error.status);
    return json({ error: 'Yelp search couldn’t load results. Try again.' }, 502);
  }
}
