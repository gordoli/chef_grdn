'use client';

import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { socialImportPolicy } from '@/config/loading';
import { restaurantSearchResults, type RestaurantSearchResult } from '@/lib/restaurantDiscovery';
import { requestRestaurantImport, waitForImportPoll } from './restaurantImportRequests';

type SearchState =
  | { status: 'idle' | 'loading' }
  | { status: 'ready'; results: RestaurantSearchResult[] }
  | { status: 'error'; message: string };

const ticketResponse = z.object({ ticket: z.string().max(4096) });

export function useRestaurantSearch(token: string | undefined) {
  const active = useRef<AbortController | null>(null);
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  useEffect(() => () => active.current?.abort(), []);

  const reset = () => {
    active.current?.abort();
    setState({ status: 'idle' });
  };

  const search = async (source: 'yelp' | 'tiktok', term: string, location: string) => {
    if (!token) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setState({ status: 'loading' });
    try {
      let data: unknown;
      if (source === 'yelp') {
        const params = new URLSearchParams({ term, location });
        const response = await fetch(`/api/search-yelp?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.any([
            signal,
            AbortSignal.timeout(socialImportPolicy.browserTimeoutMs),
          ]),
        });
        data = await response.json();
        if (!response.ok) {
          const failure = z.object({ error: z.string() }).safeParse(data);
          throw new Error(failure.success ? failure.data.error : 'Could not search Yelp.');
        }
      } else {
        const keyword = [term, location].filter(Boolean).join(' ');
        const started = await requestRestaurantImport(
          'tiktok',
          token,
          { action: 'search', term: keyword },
          signal,
        );
        const { ticket } = ticketResponse.parse(started.data);
        for (let attempt = 0; attempt < socialImportPolicy.maxSearchPollAttempts; attempt++) {
          await waitForImportPoll(signal);
          const response = await requestRestaurantImport(
            'tiktok',
            token,
            { action: 'poll-search', ticket },
            signal,
          );
          if (response.status !== 202) {
            data = response.data;
            break;
          }
        }
        if (!data) throw new Error('TikTok search timed out. Try again or paste a video link.');
      }
      const parsed = restaurantSearchResults.safeParse(data);
      if (!parsed.success) throw new Error('The search returned unreadable results. Try again.');
      if (!signal.aborted) setState({ status: 'ready', results: parsed.data.results });
    } catch (error) {
      if (!signal.aborted)
        setState({
          status: 'error',
          message:
            error instanceof Error && !(error instanceof z.ZodError)
              ? error.message
              : 'The search could not be completed.',
        });
    }
  };

  return { state, search, reset };
}
