'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CircleCheck,
  Heart,
  List,
  Map,
  MapPin,
  Search,
  ShoppingBag,
  Star,
  Utensils,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useSession } from '@/hooks/useSession';
import { useCollectionSearchDisclosure } from '@/hooks/useCollectionSearchDisclosure';
import { useRestaurants } from '@/hooks/useRestaurants';
import {
  restaurantInTab,
  restaurantLocationLabels,
  restaurantMatchesFilters,
  restaurantNeighborhoods,
  restaurantCuisineRegions,
  sortRestaurants,
  type RestaurantSort,
  type RestaurantTab,
} from '@/lib/restaurants';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CollectionSort } from '@/components/ui/collection-sort';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useRestaurantImports } from '@/hooks/RestaurantImportProvider';
import { RestaurantImports } from '@/components/restaurants/RestaurantImports';
import { RestaurantEditor } from '@/components/restaurants/RestaurantEditor';
import { RestaurantMap } from '@/components/restaurants/RestaurantMap';
import { RestaurantRoll } from '@/components/restaurants/RestaurantRoll';
import styles from './Restaurants.module.css';
import { RestaurantSocialPills } from '@/components/restaurants/RestaurantSocialPills';
import { RestaurantPhoto } from '@/components/restaurants/RestaurantPhoto';
import { restaurantPhotoUrls } from '@/lib/restaurantYelp';
import { errorMessage } from '@/lib/utils';
import { sharedRestaurantLink, type SharedRestaurantLink } from '@/lib/restaurantShareTarget';
const restaurantSorts = [
  ['oldest', 'Oldest added'],
  ['newest', 'Newest added'],
  ['name', 'Name A–Z'],
  ['location', 'Location A–Z'],
  ['cuisine', 'Cuisine A–Z'],
] as const;

export function Restaurants() {
  const {
    restaurants,
    error,
    refresh,
    canEdit,
    isDemo,
    setFavorite,
    setVisitStatus,
    visitStatusPending,
  } = useRestaurants();
  const [tab, setTab] = useState<RestaurantTab>('visited');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [takeoutOnly, setTakeoutOnly] = useState(false);
  const [location, setLocation] = useState<string | null>(null);
  const { search, setSearch, searchOpen, setSearchOpen, searchToggle, searchRegion, searchInput } =
    useCollectionSearchDisclosure();
  const [cuisine, setCuisine] = useState('all');
  const [view, setView] = useState('list');
  const [sort, setSort] = useState<RestaurantSort>('oldest');
  const [adding, setAdding] = useState(false);
  const [initialImport, setInitialImport] = useState<SharedRestaurantLink>();
  const [importJobId, setImportJobId] = useState<string>();
  const { jobs: importJobs } = useRestaurantImports();
  const importRestaurantId = importJobs.find((job) => job.id === importJobId)?.restaurant_id;
  const [rollOpen, setRollOpen] = useState(false);
  const [pendingFavorite, setPendingFavorite] = useState<string | null>(null);
  const params = useSearchParams();
  const router = useRouter();
  const prefix = isDemo ? '/demo' : '';
  const { loading: sessionLoading, session } = useSession();
  const shared = !isDemo && params.get('shared');
  useEffect(() => {
    if (params.get('roll') !== '1') return;
    setRollOpen(true);
    const query = new URLSearchParams(params.toString());
    query.delete('roll');
    router.replace(`${prefix}/restaurants${query.size ? `?${query}` : ''}`, { scroll: false });
  }, [params, prefix, router]);
  useEffect(() => {
    if (!canEdit || (!isDemo && sessionLoading)) return;
    const link = !isDemo && sharedRestaurantLink(params.get('shared'));
    if (params.get('add') !== '1' && !link) return;
    setImportJobId(undefined);
    setInitialImport(link || undefined);
    setAdding(true);
    const query = new URLSearchParams(params.toString());
    query.delete('add');
    query.delete('shared');
    router.replace(`${prefix}/restaurants${query.size ? `?${query}` : ''}`, { scroll: false });
  }, [params, canEdit, sessionLoading, isDemo, prefix, router]);
  const tabRestaurants = useMemo(
    () => restaurants.filter((r) => restaurantInTab(r, tab)),
    [restaurants, tab],
  );
  const base = useMemo(
    () =>
      restaurants.filter((r) => restaurantMatchesFilters(r, { tab, favoritesOnly, takeoutOnly })),
    [restaurants, tab, favoritesOnly, takeoutOnly],
  );
  const cuisines = [
    ...new Set(tabRestaurants.flatMap((r) => restaurantCuisineRegions(r.cuisine))),
  ].sort((a, b) => a.localeCompare(b));
  const locations = [...new Set(tabRestaurants.flatMap(restaurantLocationLabels))].sort((a, b) =>
    a.localeCompare(b),
  );
  const filtered = useMemo(() => {
    const matches = base.filter((r) =>
      restaurantMatchesFilters(r, { tab, cuisine, location, search }),
    );
    return view === 'list' ? sortRestaurants(matches, sort) : matches;
  }, [base, tab, cuisine, location, search, sort, view]);
  const favorite = async (id: string, value: boolean) => {
    setPendingFavorite(id);
    try {
      await setFavorite(id, value);
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : 'Could not change this favorite.');
    } finally {
      setPendingFavorite(null);
    }
  };
  return (
    <div className={`collection-page page-width ${styles.page}`}>
      <div className="section-heading">
        <h1>
          Restaurants <span>{restaurants.length}</span>
        </h1>
        <SegmentedControl
          className="restaurant-view-toggle"
          value={view}
          label="Restaurant views and suggestions"
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label="List view"
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
          >
            <List />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Map view"
            aria-pressed={view === 'map'}
            onClick={() => setView('map')}
          >
            <Map />
          </Button>
          <RestaurantRoll open={rollOpen} onOpenChange={setRollOpen} />
        </SegmentedControl>
      </div>
      {shared &&
        !sessionLoading &&
        !adding &&
        (!sharedRestaurantLink(shared) ? (
          <p role="status">Share a Yelp business or TikTok video link to import it here.</p>
        ) : !session ? (
          <Button asChild variant="outline">
            <Link
              href={`/sign-in?${new URLSearchParams({ next: `/restaurants?${new URLSearchParams({ shared })}` })}`}
            >
              Sign in to import the shared link
            </Link>
          </Button>
        ) : !canEdit ? (
          <p role="status">Only the collection owner can import shared restaurants.</p>
        ) : null)}
      {canEdit && !isDemo && (
        <RestaurantImports
          onReview={(id) => {
            setImportJobId(id);
            setInitialImport(undefined);
            setAdding(true);
          }}
        />
      )}
      <div className="collection-control-row">
        <SegmentedControl
          className={`cooking-status-toggle ${styles.tabs}`}
          value={tab}
          label="Restaurant collection"
        >
          {(
            [
              { value: 'visited', label: 'Been to', icon: CircleCheck },
              { value: 'want_to_go', label: 'Want to try', icon: MapPin },
            ] as const
          ).map(({ value, label, icon: Icon }) => (
            <Button
              key={value}
              variant="ghost"
              aria-pressed={tab === value}
              onClick={() => {
                setTab(value);
                setCuisine('all');
                setLocation(null);
              }}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
              <span>{restaurants.filter((r) => restaurantInTab(r, value)).length}</span>
            </Button>
          ))}
        </SegmentedControl>
        {view === 'list' && (
          <CollectionSort
            label="Sort restaurants"
            value={sort}
            options={restaurantSorts}
            onChange={setSort}
          />
        )}
      </div>
      <div className="category-chips" role="group" aria-label="Restaurant filters">
        <button
          aria-pressed={cuisine === 'all' && !favoritesOnly && !takeoutOnly && !location}
          onClick={() => {
            setCuisine('all');
            setFavoritesOnly(false);
            setTakeoutOnly(false);
            setLocation(null);
          }}
        >
          All <span>{tabRestaurants.length}</span>
        </button>
        <button
          aria-pressed={favoritesOnly}
          onClick={() => {
            setFavoritesOnly(!favoritesOnly);
          }}
        >
          <Heart size={13} aria-hidden="true" fill={favoritesOnly ? 'currentColor' : 'none'} />{' '}
          Favorites
          <span>{tabRestaurants.filter((r) => r.is_favorite).length}</span>
        </button>
        <button aria-pressed={takeoutOnly} onClick={() => setTakeoutOnly(!takeoutOnly)}>
          <ShoppingBag size={13} aria-hidden="true" />
          Takeout <span>{tabRestaurants.filter((r) => r.is_takeout).length}</span>
        </button>
        {cuisines.map((value) => (
          <button
            key={value}
            aria-pressed={cuisine === value}
            onClick={() => setCuisine(cuisine === value ? 'all' : value)}
          >
            {value}
            <span>
              {
                base.filter((r) =>
                  restaurantMatchesFilters(r, { tab, cuisine: value, location, search }),
                ).length
              }
            </span>
          </button>
        ))}
        {locations.length > 0 && <span className={styles.filterDivider} aria-hidden="true" />}
        {locations.map((value) => (
          <button
            key={`location-${value}`}
            aria-label={`Location: ${value}`}
            aria-pressed={location === value}
            onClick={() => setLocation(location === value ? null : value)}
          >
            <MapPin size={13} aria-hidden="true" />
            {value}
            <span>
              {
                base.filter((r) =>
                  restaurantMatchesFilters(r, { tab, cuisine, location: value, search }),
                ).length
              }
            </span>
          </button>
        ))}
      </div>
      <div
        ref={searchRegion}
        id="restaurant-search"
        className="recipe-search-reveal"
        data-open={searchOpen}
        aria-hidden={!searchOpen}
        inert={!searchOpen}
      >
        <div>
          <div className="search-field">
            <Search size={18} />
            <Input
              ref={searchInput}
              aria-label="Search restaurants"
              placeholder="Search restaurants, cuisines, neighborhoods…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setSearchOpen(false);
                  setSearch('');
                  searchToggle.current?.focus();
                }
              }}
            />
            {search && (
              <button aria-label="Clear restaurant search" onClick={() => setSearch('')}>
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
      {params.get('add') === '1' && !canEdit && !sessionLoading && (
        <p className="restaurant-empty">
          <Link href="/sign-in">Sign in as the owner</Link> to add a restaurant.
        </p>
      )}
      {error && (
        <div role="alert" className="restaurant-error">
          {error}{' '}
          <Button variant="ghost" onClick={() => void refresh()}>
            Try again
          </Button>
        </div>
      )}
      {!filtered.length ? (
        <div className="restaurant-empty">
          <p>
            {restaurants.length
              ? 'No restaurants match these filters.'
              : 'Your next good meal starts here.'}
          </p>
          {restaurants.length > 0 && (
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setCuisine('all');
                setFavoritesOnly(false);
                setTakeoutOnly(false);
                setLocation(null);
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : view === 'map' ? (
        <RestaurantMap restaurants={filtered} prefix={prefix} locationFilter={location} />
      ) : (
        <div className={styles.list}>
          {filtered.map((restaurant) => (
            <article
              key={restaurant.id}
              className={styles.item}
              data-mark-tried={canEdit && restaurant.status === 'want_to_go'}
            >
              <Link
                href={`${prefix}/restaurants/${restaurant.slug}`}
                className={styles.card}
                prefetch
                scroll={false}
                data-detail-link
              >
                <RestaurantPhoto
                  src={restaurantPhotoUrls(restaurant)[0]}
                  name=""
                  variant="thumbnail"
                  className={styles.thumbnail}
                />
                <div className={styles.content}>
                  <h2>{restaurant.name}</h2>
                  {restaurantNeighborhoods(restaurant) && (
                    <p className={styles.neighborhood}>{restaurantNeighborhoods(restaurant)}</p>
                  )}
                  <div className={styles.metadata}>
                    {restaurant.is_takeout && (
                      <span className={`${styles.pill} ${styles.price}`}>
                        <ShoppingBag size={11} aria-hidden="true" />
                        Takeout
                      </span>
                    )}
                    {restaurant.cuisine && (
                      <span className={`${styles.pill} ${styles.cuisine}`}>
                        <Utensils size={11} aria-hidden="true" />
                        {restaurantCuisineRegions(restaurant.cuisine).join(' / ')}
                      </span>
                    )}
                    {(restaurant.price_range || restaurant.yelp_data[0]?.price_tier) && (
                      <span className={`${styles.pill} ${styles.price}`}>
                        <span className="sr-only">
                          {restaurant.price_range ? 'Price per person: ' : 'Yelp price level: '}
                        </span>
                        {restaurant.price_range || restaurant.yelp_data[0]?.price_tier}
                      </span>
                    )}
                    <RestaurantSocialPills urls={restaurant.video_urls} />
                  </div>
                  {restaurant.rating !== null && (
                    <span
                      className={styles.rating}
                      role="img"
                      aria-label={`My rating: ${restaurant.rating} out of 5 stars`}
                    >
                      {Array.from({ length: 5 }, (_, index) => (
                        <span key={index} className={styles.star} aria-hidden="true">
                          <Star className={styles.emptyStar} />
                          <Star
                            fill="currentColor"
                            className={styles.filledStar}
                            style={{
                              clipPath: `inset(0 ${100 - Math.min(1, Math.max(0, (restaurant.rating ?? 0) - index)) * 100}% 0 0)`,
                            }}
                          />
                        </span>
                      ))}
                    </span>
                  )}
                </div>
              </Link>
              <div className={styles.actions}>
                {canEdit && restaurant.status === 'want_to_go' && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Mark ${restaurant.name} as tried`}
                    title="Mark as tried"
                    disabled={visitStatusPending.includes(restaurant.id)}
                    onClick={() =>
                      void setVisitStatus(restaurant.id, 'visited')
                        .then(() => toast.success(`${restaurant.name} moved to Been to`))
                        .catch((failure) => toast.error(errorMessage(failure)))
                    }
                  >
                    <CircleCheck />
                  </Button>
                )}
                <Button
                  className={styles.favorite}
                  variant="ghost"
                  size="icon"
                  aria-label={`${restaurant.is_favorite ? 'Unfavorite' : 'Favorite'} ${restaurant.name}`}
                  aria-pressed={restaurant.is_favorite}
                  disabled={pendingFavorite !== null}
                  title={!canEdit ? 'Sign in as the owner to change favorites' : undefined}
                  onClick={() => void favorite(restaurant.id, !restaurant.is_favorite)}
                >
                  <Heart fill={restaurant.is_favorite ? 'currentColor' : 'none'} />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
      {adding && canEdit && (
        <RestaurantEditor
          key={importJobId ?? initialImport?.url ?? 'new'}
          open={adding}
          onOpenChange={(open) => {
            setAdding(open);
            if (!open) setInitialImport(undefined);
          }}
          importJobId={importJobId}
          initialImport={initialImport}
          restaurant={restaurants.find((restaurant) => restaurant.id === importRestaurantId)}
        />
      )}
    </div>
  );
}
