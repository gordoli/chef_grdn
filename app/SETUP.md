# Setup and deployment

## This project is already initialized

The supplied Supabase project has all four migrations applied, eight seeded recipes (five Mains, three Soups), private photo buckets with explicit public recipe-photo reads, and Gordon’s owner profile. The original Lasagna Soup source photo is uploaded and attributed. No invitation email was sent during setup.

The local `app/.env.local` contains the provided credentials and is ignored by Git. It is not required or appropriate to copy the service-role key or database password to the browser or Vercel.

## Vercel

1. Import `gordoli/chef_grdn` into Vercel. Framework: **Next.js**. Root Directory: **`app`**. Node: **24.x**.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from your local file for Production and Preview. The publishable key belongs in the latter variable.
3. Deploy. Next.js builds its native pages and `/api/import` and `/api/import-image` Route Handlers. The Vercel project uses the `nextjs` preset; there is no `dist` output override or SPA rewrite.
4. `NEXT_PUBLIC_SITE_URL` may specify a custom production origin for social metadata. Otherwise metadata uses the canonical `https://chef-grdn.vercel.app` origin. Never set it to a URL with a trailing slash.

## Password sign-in and setup

In your Supabase dashboard:

1. **Authentication → URL Configuration:** set Site URL to the deployed production origin. Add `https://<your-production-domain>/**` and `http://localhost:5173/**` to Redirect URLs. Add trusted preview origins explicitly if you need editing there.
2. **Authentication → Sign In / Providers → Email:** keep email enabled, turn off “Allow new users to sign up.” The app already passes `shouldCreateUser: false`.
3. Open `/sign-in` and choose **Set or reset password** with your owner email (`gordonyli@gmail.com`). The setup email returns to `/sign-in?mode=reset-password`, where you choose and confirm your password. Then use email/password for normal sign-in; it does not require an email or redirect. The collection and gallery are public; editing/importing require your owner session.
4. To invite reviewers, use **Authentication → Users → Invite user**. They are friends by default. Do not give them the owner role.

Set Site URL to `https://chefgrdn.vercel.app` and allow `https://chefgrdn.vercel.app/**` for password setup/recovery. Setup and recovery emails use Supabase’s Reset Password template. No public sign-up is exposed; existing account roles and RLS remain unchanged. Email delivery and password selection are completed by the account owner. Never send a password to the developer or store it in `.env`.

## Local development

```sh
cd app
npm ci
npm run dev
```

Open `http://localhost:5173`. Next.js provides the same authenticated Route Handlers locally and on Vercel. `npm run preview` starts the built Next.js server, including both APIs.

## A fresh Supabase project

1. Copy `.env.example` to `.env.local`; fill only the requested values locally.
2. Run SQL files in `supabase/migrations` in numeric order with the SQL editor or Supabase CLI. The schema is intended to run once, not repeatedly.
3. Create/invite the owner, then promote their profile in SQL using the correct user ID:
   `update public.profiles set role = 'owner' where id = '<owner-auth-user-id>';`
4. Seed with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the shell environment: `npm run seed`. It is idempotent by slug; it does not delete extra recipes or photos.
5. Complete the email configuration above.

## Install and maintain

On desktop Chrome use Install app; on iOS Safari use Share → Add to Home Screen. PNG icons and the manifest are generated for installation. Add photos from a recipe’s editor; use arrow controls or drag to reorder. Position zero becomes the cover. Gallery shows every saved recipe photo.

Regenerate brand sizes and social preview with `npm run brand` after replacing `public/brand/chef-grdn-mascot.png`. The original full-resolution portrait is intentionally excluded from Git.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run format:check
```

See `docs/verification.md` for the exact automated, browser and live database checks performed.

## Restaurants

Apply `supabase/migrations/0006_restaurants.sql` once to create the public restaurant collection and authenticated friend-review tables with owner/author RLS. It was applied to the connected project during this change. Seed the starter list with the service-role credentials in your shell: `npm run seed:restaurants`. Alternatively, for the ignored local development file, run `node --env-file=.env.local --import tsx scripts/seed-restaurants.ts`. Seeding ignores existing slugs and preserves saved notes/ratings. No new Vercel environment variables are needed. List/map views, website import, and social embeds use the existing public Supabase configuration; maps require no API key. Verify database permissions with `supabase/tests/restaurants.sql` (transactional fixtures roll back).

Apply `supabase/migrations/0007_restaurant_locations.sql` after 0006 for multiple restaurant locations and the Dumpling Story merge. Both are applied to the connected project. Old Dumpling Story links remain compatible through redirects.

Apply `supabase/migrations/0011_restaurant_takeout.sql` for the owner-managed Takeout attribute (applied to the connected project). It defaults to false and uses the existing restaurant permissions. The collection filters combine visit status, Favorites, Takeout, cuisine, neighborhood, and search; locations are taken from each saved branch. No additional environment variables are needed.

### Restaurant discovery

Set `YELP_API_KEY` locally and in Vercel for Yelp Places business search. `BRIGHTDATA_API_KEY` powers TikTok keyword discovery and the existing Yelp and TikTok link importers. Both variables are server-only. In Restaurants, choose **Add → Import → Yelp** or **TikTok** to search. **Paste a link** opens direct link import. After importing a TikTok video, **Find on Yelp** uses the available venue and location hints for an editable search. Check the address before choosing a result.

### Import from the phone share sheet

- **Android:** Install Chef GRDN from Chrome. In Yelp or TikTok, choose **Share → Chef GRDN** to open the importer with the link filled in. If you installed an older build and it does not appear as a target, reinstall from Chrome after the new manifest is deployed.
- **iPhone:** Create a shortcut called **Import to Chef GRDN**. In its details, turn on **Show in Share Sheet** and allow **URLs** and **Text** as input. Add **URL Encode** and set its input to **Shortcut Input**. Then add **Open URLs** with `https://grdn.recipes/share/restaurant?text=` followed immediately by the output of **URL Encode**. Use your deployed origin if it is different. In Yelp or TikTok, choose **Share → Import to Chef GRDN**. Sign in as the owner if prompted and tap Import to review the result.
