import { describe, expect, it } from 'vitest';
import { restoreRestaurantImports } from './restaurantImportJobs';
const owner = '00000000-0000-4000-8000-000000000001';
const base = {
  id: '00000000-0000-4000-8000-000000000002',
  owner,
  url: 'https://yelp.to/example',
  ticket: 'signed-owner-bound-ticket',
  expires: 2000,
  status: 'running',
  stage: 'details',
  source: 'yelp',
  result: null,
  preview: null,
};
describe('saved background imports', () => {
  it('restores an unfinished import after closing the page without starting a new provider job', () => {
    expect(restoreRestaurantImports(JSON.stringify([base]), owner, 1000)).toMatchObject([
      { id: base.id, ticket: base.ticket, status: 'running' },
    ]);
  });
  it('never restores another owner’s jobs, expired jobs or malformed stored results', () => {
    expect(
      restoreRestaurantImports(
        JSON.stringify([base]),
        '00000000-0000-4000-8000-000000000003',
        1000,
      ),
    ).toEqual([]);
    expect(restoreRestaurantImports(JSON.stringify([base]), owner, 2001)).toEqual([]);
    expect(
      restoreRestaurantImports(
        JSON.stringify([{ ...base, result: { business: { name: 'untrusted' } } }]),
        owner,
        1000,
      ),
    ).toEqual([]);
    expect(restoreRestaurantImports('{broken', owner, 1000)).toEqual([]);
  });
  it('keeps the linked TikTok preview with the resumable Yelp import', () => {
    const related_tiktok = {
      video_url: 'https://www.tiktok.com/@reviewer/video/7703216902205721886',
      name: 'Hinodeya',
      caption: 'Hinodeya in San Francisco, CA',
      author: 'reviewer',
      address: null,
      location: 'San Francisco, CA',
    };
    const restored = restoreRestaurantImports(
      JSON.stringify([{ ...base, related_tiktok }]),
      owner,
      1000,
    );
    expect(restored).toMatchObject([{ source: 'yelp', related_tiktok }]);
  });
  it('retains a background photo import linked to its saved restaurant', () => {
    const restaurant_id = '00000000-0000-4000-8000-000000000004';
    const job = { ...base, stage: 'photos', photos_only: true, restaurant_id };
    const stored = restoreRestaurantImports(JSON.stringify([job, base]), owner, 1000);
    expect(stored).toMatchObject([
      { ticket: base.ticket, stage: 'photos', photos_only: true, restaurant_id },
      { photos_only: false, restaurant_id: null },
    ]);
  });
});
