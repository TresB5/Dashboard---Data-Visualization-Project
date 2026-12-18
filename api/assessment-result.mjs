import { canReadResult, resultIdPattern } from '../lib/assessment-access.mjs';
import { readAssessment } from '../lib/assessment-data.mjs';

const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };

export default {
  async fetch(request) {
    if (request.method !== 'GET') {
      return Response.json({ error: 'Use GET.' }, { status: 405, headers: { ...headers, Allow: 'GET' } });
    }
    const id = new URL(request.url).searchParams.get('id')?.toLowerCase();
    if (!resultIdPattern.test(id ?? '')) {
      return Response.json({ error: 'Enter a valid assessment ID.' }, { status: 400, headers });
    }
    const notFound = () => Response.json(
      { error: 'This assessment is unavailable in this browser.' }, { status: 404, headers },
    );
    if (!canReadResult(request, id, process.env.N8N_GREET_WEBHOOK_SECRET)) return notFound();

    try {
      const result = await readAssessment(id);
      return result ? Response.json(result, { headers }) : notFound();
    } catch {
      return Response.json({ error: 'The assessment could not be loaded. Try again.' }, { status: 503, headers });
    }
  },
};
