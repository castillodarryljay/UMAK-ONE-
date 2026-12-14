import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  UMAK_CLP_FORMS_URL,
  UMAK_DOWNLOADABLE_FORMS,
  UMAK_STUDENT_FORMS_URL,
} from '../src/data/forms';
import { fetchLiveUmakFormsCatalog } from '../src/lib/umakFormsSync';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=1800');

  try {
    const url = new URL(req.url || '/api/forms', 'http://localhost');
    const force = url.searchParams.get('force') === '1';
    const payload = await fetchLiveUmakFormsCatalog({ force });
    res.end(JSON.stringify(payload));
  } catch {
    const fallbackResolved: Record<string, string> = {};
    for (const form of UMAK_DOWNLOADABLE_FORMS) {
      if (form.directUrl) {
        fallbackResolved[form.id] = form.directUrl;
      }
    }
    res.end(
      JSON.stringify({
        updatedAt: new Date().toISOString(),
        liveResolvedCount: Object.keys(fallbackResolved).length,
        totalForms: UMAK_DOWNLOADABLE_FORMS.length,
        resolvedUrls: fallbackResolved,
        sourcePages: {
          studentForms: UMAK_STUDENT_FORMS_URL,
          clpForms: UMAK_CLP_FORMS_URL,
        },
      })
    );
  }
}
