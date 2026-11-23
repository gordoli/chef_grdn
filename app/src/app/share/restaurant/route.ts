import { sharedRestaurantLink } from '@/lib/restaurantShareTarget';

export function GET(request: Request): Response {
  const { searchParams } = new URL(request.url);
  const link = sharedRestaurantLink(searchParams.get('url'), searchParams.get('text'));
  const params = new URLSearchParams({ shared: link?.url ?? 'invalid' });
  return new Response(null, {
    status: 303,
    headers: {
      Location: `/restaurants?${params}`,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
