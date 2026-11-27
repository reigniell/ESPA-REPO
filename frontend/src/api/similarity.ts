import type { SimilarTitle } from '../../../backend/modules/similarity/types.ts';
import { api } from './client.ts';

/** Past theses and Knowledge Base entries whose titles resemble `title`. */
export async function checkTitle(title: string): Promise<SimilarTitle[]> {
  return (await api<{ matches: SimilarTitle[] }>('POST', '/similarity/title', { title })).matches;
}
