# Dashboard — Data Visualization Project

Canonical repository for this Dashboard project and future requested code changes.

## Import status

Production deployment `dpl_DgER8BimtZ1aWXBECGFNRCa5SbrV` was inspected. **49 deployed static assets and both root configuration files were recovered, with SHA-1 hashes matching Vercel's source inventory.** Three complete server-function files remain pending because the source tool truncated its responses. See [source provenance](docs/SOURCE_PROVENANCE.json) and [API recovery status](api/README.md).

**Do not deploy this checkout until the three server-function sources have been recovered.** This import changed no existing Vercel project, domain, server function, environment variable or Supabase data.

## Organization

| Location | Contents |
| --- | --- |
| `public/` | Current deployed overview, diagnostics, county explorer, models, styles and synthetic exports |
| `api/` | Explicit recovery status of three existing server endpoints; no fabricated substitutes |
| `package.json`, `vercel.json` | Exact recovered deployment configuration |
| `database/` | Original synthetic generator and integrity-check SQL |
| `dashboard_contract_v1/` | Semantic contract v1.1.0, implementation and validation SQL/results |
| `integration_v1.3/`, `detail_impl_v1.4.1/` | Filter/navigation context and calculation check source |
| `product_review_v1.4.2/`, `self_review_v1.4.3/` | Historical review source, recorded checks and limitations |
| `kpi_reconciliation_v1/` | Independent reconciliation code and source/model evidence |
| `diagnostic_design/`, `detail_design_v1.4/`, `overview_review/`, `view_a_submission/` | Earlier design, validation and report-generation source |
| `senate_app/` | Historical app snapshot with original vendor assets; not the current runtime |
| `scripts/`, `docs/` | Import verification, source inventory and development workflow |

Generated screenshots, PDFs, archives, environment files and unrelated workspace helpers are not application source and are not included.

## Verification

Run `node scripts/verify-source.mjs` from repository root. This checks 51 recovered file hashes, 120 exported model/KPI comparisons, 128 unique county/date records, the selected county value and empty-result semantics. It reports the three source gaps. It is not a browser, AI endpoint, email delivery or live Supabase test.

All election values, candidates and county units are synthetic. Preserve the weighted formulas, fixed October cohort and filter scope in semantic contract v1.1.0.

## Future changes

Commit and push every requested source change here before deploying to the existing Vercel project. See [development instructions](docs/DEVELOPMENT.md) and [AGENTS.md](AGENTS.md). Vercel does not automatically copy source back into GitHub.

Connecting this repository to the existing Vercel project remains pending browser sign-in and complete API source recovery. No duplicate Vercel project was created. Keep secrets in server-side environment variables; never commit tokens or environment files.
