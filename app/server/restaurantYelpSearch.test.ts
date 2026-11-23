import { afterEach, expect, it, vi } from 'vitest';
import { handleYelpSearch } from './restaurantYelpSearch';

afterEach(() => vi.unstubAllEnvs());

it('bounds Yelp search to its fixed API and returns importable identity and address data', async () => {
  vi.stubEnv('YELP_API_KEY', 'test-only-server-key');
  const url = 'https://www.yelp.com/biz/hinodeya-san-francisco?adjust_creative=app';
  const fetcher = vi.fn().mockResolvedValue(
    Response.json({
      businesses: [
        {
          name: 'Hinodeya',
          url,
          location: { display_address: ['1737 Buchanan St', 'San Francisco, CA 94115'] },
          rating: 5,
        },
        { name: 'Wrong host', url: 'https://example.com/biz/wrong' },
      ],
    }),
  );
  const query = new URLSearchParams({ term: 'Hinodeya & ramen', location: 'San Francisco, CA' });
  const result = await handleYelpSearch(
    new Request(`https://chef.example/api/search-yelp?${query}`),
    fetcher,
    'yelp-owner',
  );
  const [providerUrl, options] = fetcher.mock.calls[0];
  expect(providerUrl.origin + providerUrl.pathname).toBe(
    'https://api.yelp.com/v3/businesses/search',
  );
  expect(providerUrl.searchParams.get('term')).toBe('Hinodeya & ramen');
  expect(providerUrl.searchParams.get('location')).toBe('San Francisco, CA');
  expect(options).toMatchObject({
    headers: { Authorization: 'Bearer test-only-server-key' },
    redirect: 'error',
    cache: 'no-store',
  });
  expect(result.headers.get('Cache-Control')).toBe('no-store');
  expect(await result.json()).toEqual({
    results: [{ url, title: 'Hinodeya', description: '1737 Buchanan St, San Francisco, CA 94115' }],
  });
});

it('rejects incomplete searches and handles a missing key before calling Yelp', async () => {
  vi.stubEnv('YELP_API_KEY', '');
  const fetcher = vi.fn();
  expect(
    (
      await handleYelpSearch(
        new Request('https://chef.example/api/search-yelp?term=ramen'),
        fetcher,
        'yelp-owner',
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await handleYelpSearch(
        new Request('https://chef.example/api/search-yelp?term=ramen&location=Boston'),
        fetcher,
        'yelp-owner',
      )
    ).status,
  ).toBe(503);
  expect(fetcher).not.toHaveBeenCalled();
});
