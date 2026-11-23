import { z } from 'zod';
import { canonicalTikTokImportUrl, tikTokImportResult } from './restaurantTikTok';
import { canonicalYelpUrl } from './restaurantYelp';

export const restaurantSearchTerm = z.string().trim().min(2).max(150);
export const restaurantSearchLocation = z.string().trim().min(2).max(200);

export const restaurantSearchResults = z.object({
  results: z
    .array(
      z.object({
        url: z
          .string()
          .max(2048)
          .refine(
            (url) =>
              canonicalYelpUrl(url) !== null ||
              (canonicalTikTokImportUrl(url) !== null && /\/video\/\d+/.test(url)),
          ),
        title: z.string().min(1).max(250),
        description: z.string().max(500),
        video: tikTokImportResult.optional(),
      }),
    )
    .max(8),
});
export type RestaurantSearchResult = z.infer<typeof restaurantSearchResults>['results'][number];
