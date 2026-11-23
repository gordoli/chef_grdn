'use client';

import { useState } from 'react';
import { ArrowUpRight, Clipboard, Download, LoaderCircle, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  restaurantSearchLocation,
  restaurantSearchTerm,
  type RestaurantSearchResult,
} from '@/lib/restaurantDiscovery';
import { restaurantYelpSearchUrl } from '@/lib/restaurantTikTok';
import type { useRestaurantSearch } from '@/hooks/useRestaurantSearch';
import styles from './RestaurantEditor.module.css';

export function RestaurantSourceSearch({
  source,
  discovery,
  initialTerm = '',
  initialLocation = '',
  onPaste,
  onSelect,
}: {
  source: 'yelp' | 'tiktok';
  discovery: ReturnType<typeof useRestaurantSearch>;
  initialTerm?: string;
  initialLocation?: string;
  onPaste: () => void;
  onSelect: (result: RestaurantSearchResult) => void;
}) {
  const yelp = source === 'yelp';
  const provider = yelp ? 'Yelp' : 'TikTok';
  const [term, setTerm] = useState(initialTerm);
  const [location, setLocation] = useState(initialLocation);
  const { state, search } = discovery;
  const loading = state.status === 'loading';
  const valid =
    restaurantSearchTerm.safeParse(term).success &&
    (!yelp || restaurantSearchLocation.safeParse(location).success);
  const yelpUrl = yelp && restaurantYelpSearchUrl(term, location);
  return (
    <section className={styles.yelp} aria-label={`Search ${provider}`}>
      <form
        className={styles.sourceSearchForm}
        onSubmit={(event) => {
          event.preventDefault();
          if (valid && !loading) void search(source, term.trim(), yelp ? location.trim() : '');
        }}
      >
        <label className={styles.field}>
          {yelp ? 'Restaurant or cuisine' : 'Video search'}
          <Input
            required
            disabled={loading}
            minLength={2}
            maxLength={150}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder={yelp ? 'e.g. ramen' : 'e.g. ramen in San Francisco'}
          />
        </label>
        {yelp && (
          <label className={styles.field}>
            City, neighborhood, or ZIP code
            <Input
              required
              disabled={loading}
              minLength={2}
              maxLength={200}
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="e.g. San Francisco, CA"
            />
          </label>
        )}
        <div className={styles.importActions}>
          <Button type="submit" disabled={!valid || loading}>
            {loading ? <LoaderCircle className="animate-spin" /> : <Search />} Search {provider}
          </Button>
          <Button type="button" variant="outline" onClick={onPaste}>
            <Clipboard /> Paste a link
          </Button>
        </div>
      </form>
      {loading && <p role="status">Searching {provider}…</p>}
      {state.status === 'error' && (
        <p role="alert" className="restaurant-error">
          {state.message}
        </p>
      )}
      {state.status === 'ready' &&
        (state.results.length ? (
          <ul className={styles.sourceResults} aria-label={`${provider} results`}>
            {state.results.map((result) => (
              <li key={result.url}>
                <div>
                  <a href={result.url} target="_blank" rel="noreferrer">
                    {result.title} <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                  {result.description && <p>{result.description}</p>}
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-label={`Import ${result.title}${yelp && result.description ? `, ${result.description}` : ''}`}
                  onClick={() => onSelect(result)}
                >
                  <Download /> Import
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status">No matches. Try a different search.</p>
        ))}
      {yelpUrl && (state.status === 'error' || state.status === 'ready') && (
        <a className={styles.providerLink} href={yelpUrl} target="_blank" rel="noreferrer">
          Open search on Yelp <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      )}
    </section>
  );
}
