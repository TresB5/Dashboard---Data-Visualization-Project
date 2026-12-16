# Dashboard — Data Vis

Before every later Dashboard task, read `dashboard_contract_v1/contract_v1.1.0.json` and use its validated model and KPI definitions as the working contract. If unavailable locally, retrieve the saved Dashboard Contract v1.1.0 or read Supabase project `xxkieydujoqrxmxmrszv`, `public.senate_data_documentation`, item `model_contract_v1_1_0`.

Use `public.senate_v1_kpis` for dashboard KPI calculations. Preserve the fixed October 1, 2028 competitive cohort for both snapshots. Apply period, state and settlement filters to every displayed measure; filtered-out state outlines are navigation only. Unsupported dates show no data; the first snapshot has no prior comparison. Never aggregate a raw fact-to-fact join. Revalidate and version any change to the grain, eligibility, filters or KPI definitions. Mention the contract version when beginning a later implementation step.

For integrated overview, diagnostic and county-detail work, also read `integration_v1.3/product_context_v1.3.0.json` (supersedes the v1.2.0 navigation context). Keep reasoning and validation evidence in chat/handoff files, not in newly added Vercel UI.

For the implemented detail explorer, additionally read `detail_impl_v1.4.1/detail_context_v1.4.1.json` and the linked detail field/filter contract. The design v1.4.0 is now implemented as UI v1.4.1; semantic definitions remain v1.1.0.

Latest product review/fix context: `product_review_v1.4.2/review_context_v1.4.2.json`. UI is v1.4.2; semantics remain v1.1.0. Read this before later changes to navigation/loading.

Latest self-review context: `self_review_v1.4.3/self_review_context_v1.4.3.json`. UI v1.4.3 adds overview global-filter Back/Forward history; semantics remain v1.1.0.


## Canonical repository and future code

The user selected https://github.com/TresB5/Dashboard---Data-Visualization-Project as the destination for all Dashboard code and future requested code changes. Work from its latest head; commit and push requested source/configuration changes there before deploying to the existing Vercel project. Do not treat Vercel as a reverse-sync source for future edits. Never upload secrets or environment files.

Current application files belong in public/ and api/. The senate_app/ directory is a retained historical v1.4.3 snapshot, not the current deployment. Read docs/SOURCE_PROVENANCE.json and docs/DEVELOPMENT.md for import gaps and Git-link status before a deployment. Complete source recovery and preserve existing server endpoints before deploying the imported checkout. Never represent incomplete source recovery or a pending Vercel Git connection as complete.
