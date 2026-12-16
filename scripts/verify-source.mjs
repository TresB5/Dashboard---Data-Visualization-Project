import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL('../docs/SOURCE_PROVENANCE.json', import.meta.url)));
let checked = 0;
for (const file of manifest.files.filter(f => f.status === 'recovered')) {
  const bytes = fs.readFileSync(new URL('../' + file.repository_path, import.meta.url));
  assert.equal(crypto.createHash('sha1').update(bytes).digest('hex'), file.source_sha1, file.repository_path);
  checked++;
}
const model = require('../public/preferences-model.js');
const source = JSON.parse(fs.readFileSync(new URL('../public/preferences-data.json', import.meta.url)));
const overview = JSON.parse(fs.readFileSync(new URL('../public/map-data.json', import.meta.url)));
assert.equal(source.contract_version, '1.1.0');
assert.equal(source.synthetic, true);
assert.equal(new Set(source.records.map(r => `${r.county_id}|${r.snapshot_date}`)).size, source.records.length);
let compared = 0;
for (const expected of overview.metrics.filter(r => ['candidate_a_support', 'undecided_share', 'expected_turnout'].includes(r.kpi))) {
  const rows = model.filter(source.records, {period: expected.snapshot_date, state: expected.state_id, settlement: expected.settlement_type});
  const actual = model.aggregate(rows)[expected.kpi];
  for (const component of ['value','numerator','denominator','source_records','excluded_missing_records']) {
    const a = actual[component], b = expected[component];
    assert.ok(a === b || (a != null && b != null && Math.abs(a - b) < 1e-7), `${expected.kpi} ${component}`);
  }
  compared++;
}
const county = source.records.find(r => r.county_id === 'MI-SYN-02' && r.snapshot_date === '2028-10-01');
assert.equal(county.expected_turnout_pct, 73.3057);
assert.equal(model.aggregate([]).expected_turnout.value, null);
console.log(JSON.stringify({sourceHashesChecked: checked, modelComparisons: compared, records: source.records.length, contract: source.contract_version, pendingSource: manifest.files.filter(f=>f.status!=='recovered').map(f=>f.repository_path), browserOrApiTestsRun: false}, null, 2));
