import { canonicalTikTokImportUrl } from './restaurantTikTok';
import { canonicalYelpImportUrl } from './restaurantYelp';

export type SharedRestaurantLink = { source: 'yelp' | 'tiktok'; url: string };

export function sharedRestaurantLink(...values: (string | null)[]): SharedRestaurantLink | null {
  for (const value of values) {
    if (!value || value.length > 6000) continue;
    for (const match of value.matchAll(/https:\/\/[^\s<>"`]+/gi)) {
      const link = match[0].replace(/[.,!?)\]}’]+$/, '');
      if (link.length > 2048) continue;
      const yelp = canonicalYelpImportUrl(link);
      if (yelp) return { source: 'yelp', url: yelp };
      const tiktok = canonicalTikTokImportUrl(link);
      if (tiktok) return { source: 'tiktok', url: tiktok };
    }
  }
  return null;
}
