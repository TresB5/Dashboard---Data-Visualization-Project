# Server-function recovery pending

The inspected production deployment contains these server functions:

- `explain-metric.mjs`
- `kpi-alert.mjs`
- `send-brief.js`

They are NOT included yet. The Vercel source tool returns truncated base64 for these files; incomplete fragments were deliberately not committed. Recover their complete source from the existing Vercel deployment before deploying this checkout. Do not replace them with stubs, recreate their behavior from guesses, expose credentials, or invoke side-effecting endpoints merely to test the import.

The existing deployment and its environment variables have not been changed by this repository import.
