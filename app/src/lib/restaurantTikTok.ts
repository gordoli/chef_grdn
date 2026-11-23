import { z } from 'zod';
import { restaurantVideo, type RestaurantInput } from './restaurants';
import { publicWebsite } from './urls';

export function canonicalTikTokImportUrl(value: string): string | null {
  if (!publicWebsite(value)) return null;
  const video = restaurantVideo(value);
  if (video?.provider === 'TikTok') return video.url;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, '');
    if (
      (['vm.tiktok.com', 'vt.tiktok.com'].includes(host) &&
        /^\/[A-Za-z0-9_-]{3,100}\/?$/.test(url.pathname)) ||
      (host === 'tiktok.com' && /^\/t\/[A-Za-z0-9_-]{3,100}\/?$/.test(url.pathname))
    )
      return `https://${url.hostname}${url.pathname}`;
  } catch {
    /* Invalid links stay in the editable input. */
  }
  return null;
}

/** Extract recognizable venue and locality patterns for review. */
export function tikTokCaptionDetails(caption: string): {
  name: string;
  address: string | null;
  location: string | null;
} {
  const lines = caption
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const pinned = lines.findIndex((line) => /📍|📌|^(?:restaurant|spot|location)\s*:/i.test(line));
  const labeledCity = lines
    .find((line) => /^(?:city|area|neighborhood)\s*:/i.test(line))
    ?.replace(/^[^:]+:\s*/, '')
    .split('#')[0]
    .trim()
    .slice(0, 200);
  const cityState = /[\p{L}][\p{L}.'’ -]{1,60},\s*[A-Z]{2}(?:\s+\d{5})?/u;
  const venueAndCity = new RegExp(
    `^(.{2,120}?)(?:\\s+[–—|]\\s+|\\s+in\\s+|,\\s+)(${cityState.source})$`,
    'u',
  );
  const headline = lines[0]?.split('#')[0].trim();
  const line = (pinned >= 0 ? lines[pinned] : (headline ?? ''))
    .replace(/^.*?(?:📍|📌|(?:restaurant|spot|location)\s*:)\s*/i, '')
    .split('#')[0]
    .trim();
  const placePair = venueAndCity.exec(
    line
      .split(/[👀📍📌]/u)[0]
      .trim()
      .replace(/^(?:trying|dinner at|lunch at|brunch at|we tried)\s+/i, ''),
  );
  if (pinned < 0 && !placePair) return { name: '', address: null, location: labeledCity || null };
  const addressPattern =
    /\b\d{1,6}\s+(?:[\p{L}\p{N}.'’-]+\s+){1,7}(?:St(?:reet)?|Ave(?:nue)?|Blvd|Boulevard|Rd|Road|Way|Dr(?:ive)?|Ln|Lane)\b[^#📍📌\n]{0,150}/iu;
  const match = addressPattern.exec(line);
  const following = !match && pinned >= 0 ? addressPattern.exec(lines[pinned + 1] ?? '') : null;
  const cityOnly = !placePair && new RegExp(`^${cityState.source}$`, 'u').test(line);
  const name = (
    cityOnly
      ? ''
      : match
        ? line.slice(0, match.index)
        : (placePair?.[1] ?? line.split(/\s+\|\s+|\s+[–—]\s+|[👀📍📌]/u)[0].split(',')[0])
  ).replace(/^[\s,|:–—-]+|[\s,|:–—-]+$/g, '');
  const address = (match?.[0] ?? following?.[0])?.trim().slice(0, 500) || null;
  const location =
    address ||
    (cityOnly ? line : placePair?.[2]) ||
    line
      .split(/\s+\|\s+|\s+[–—]\s+|,\s*/)
      .slice(1)
      .join(', ')
      .split(/[👀📍📌]/u)[0]
      .trim()
      .slice(0, 200) ||
    labeledCity ||
    null;
  return {
    name:
      name && name.length <= 120 && name.split(/\s+/).length <= 12 && !/https?:|@|[.!?]$/.test(name)
        ? name
        : '',
    address,
    location,
  };
}
export const tikTokImportResult = z.object({
  video_url: z
    .string()
    .max(2048)
    .refine((url) => restaurantVideo(url)?.provider === 'TikTok'),
  caption: z.string().max(10000),
  author: z.string().max(120),
  name: z.string().max(200),
  address: z.string().max(500).nullable(),
  location: z.string().max(500).nullable().default(null),
});
export type TikTokImportResult = z.infer<typeof tikTokImportResult>;

export function restaurantYelpSearchUrl(name: string, location?: string | null): string | null {
  if (!name.trim()) return null;
  const url = new URL('https://www.yelp.com/search');
  url.searchParams.set('find_desc', name.trim());
  if (location?.trim()) url.searchParams.set('find_loc', location.trim());
  return url.href;
}
export function mergeTikTokImport(
  previous: RestaurantInput,
  imported: TikTokImportResult,
): RestaurantInput {
  const locations = previous.locations.length
    ? [...previous.locations]
    : [
        {
          neighborhood: previous.neighborhood || '',
          address: previous.address,
          phone: previous.phone,
          latitude: previous.latitude,
          longitude: previous.longitude,
        },
      ];
  if (!locations[0].address && imported.address)
    locations[0] = { ...locations[0], address: imported.address, latitude: null, longitude: null };
  return {
    ...previous,
    name: previous.name || imported.name,
    address: locations[0].address,
    latitude: locations[0].latitude,
    longitude: locations[0].longitude,
    locations,
    video_urls: [...new Set([...previous.video_urls, imported.video_url])],
  };
}
