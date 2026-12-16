# Future development and Vercel

This repository is the chosen destination for this Dashboard project's current and future code. Vercel does not automatically export source back into GitHub.

1. Start from the latest repository head. Inspect `AGENTS.md`, contract v1.1.0 and the relevant product/detail context.
2. Make future application changes in `public/` and `api/`, with SQL/contracts and their checks alongside them. Do not edit the historical `senate_app/` snapshot as the current product.
3. Run relevant checks and review the diff for credentials. Commit and push every requested code change here before deploying.
4. Use the existing Vercel project `dashboard-semantic-model` (project ID `prj_hMTcfuhd03T6FOTe92T43kS0bHgS`, team `team_afmV7l9lQ8Jod7VG9cWi0yz1`). Keep its existing domains and protected environment variables.
5. Once the complete server source has been recovered, connect this repository under that project's Settings > Git. Use repository root `.`, production branch `main`, and the committed Vercel configuration. The connection is currently pending browser sign-in; do not create a second project to bypass that step.
6. Git-integrated pushes can deploy to Vercel. Changes made elsewhere must first be committed here; there is no verified reverse-sync from Vercel into this repository.

The import adds no CI credentials, does not request a token, and does not grant access. The earlier Issues-only token requirement applied to issue creation. Source uploads separately require Contents write permission, which the existing connector successfully used to initialize this repository.

All polling numbers, county units and candidates are synthetic. Preserve weighted numerator/denominator formulas, the frozen October cohort, inherited global filters and explicit missing/no-record behavior. Supabase remains read-only to the existing authenticated app policy; this import adds no database writes or stale-edit endpoint.

Historical validation source and saved results are preserved in their original directories. A saved historical pass is not a claim that a fresh browser, narrow-screen, network recovery, AI API or email test ran during this import. Report scripts may require their original screenshots, which are not application source.
