import { authenticateOwner } from '../../../../server/auth';
import { handleYelpSearch } from '../../../../server/restaurantYelpSearch';

export const runtime = 'nodejs';
export const maxDuration = 30;
export async function GET(request: Request) {
  const auth = await authenticateOwner(request, 'restaurant');
  return auth.error ?? handleYelpSearch(request, fetch, auth.userId);
}
