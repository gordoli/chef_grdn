import { expect, it } from 'vitest';
import { GET } from '../src/app/share/restaurant/route';
import manifest from '../src/app/manifest';

function share(params: Record<string, string>) {
  const response = GET(
    new Request(`https://chef.example/share/restaurant?${new URLSearchParams(params)}`),
  );
  expect(response.status).toBe(303);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const location = new URL(response.headers.get('location')!, 'https://chef.example');
  expect(location.origin + location.pathname).toBe('https://chef.example/restaurants');
  return location.searchParams.get('shared');
}

it('registers the web share target and handles app URL and text payloads', () => {
  expect(manifest().share_target).toEqual({
    action: '/share/restaurant',
    method: 'GET',
    params: { url: 'url', text: 'text' },
  });
  expect(share({ url: 'https://yelp.to/abc456?source=tracking' })).toBe('https://yelp.to/abc456');
  expect(share({ text: 'Check this out (https://vm.tiktok.com/abc123/).' })).toBe(
    'https://vm.tiktok.com/abc123/',
  );
  expect(
    share({
      url: 'https://example.org',
      text: 'See https://www.yelp.com/biz/good-place?tracking=abc',
    }),
  ).toBe('https://www.yelp.com/biz/good-place');
});

it('rejects unsupported, oversized and credential-bearing links', () => {
  for (const text of [
    'https://yelp.com.example.org/biz/evil',
    'https://name@www.yelp.com/biz/evil',
    'https://www.tiktok.com/@chef',
    `${'a'.repeat(6001)} https://yelp.to/abc456`,
  ])
    expect(share({ text })).toBe('invalid');
});
