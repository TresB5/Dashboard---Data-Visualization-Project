export const definitions = {candidate_a_support:{title:'Candidate A support',text:'Candidate A share of all preferences, including undecided. County shares are weighted by expected ballots (eligible voters × turnout). Not a win probability.'},undecided_share:{title:'Undecided share',text:'Undecided share of all preferences, weighted by expected county ballots. It does not measure persuadability.'},expected_turnout:{title:'Expected turnout',text:'Expected ballots divided by synthetic eligible voters. County rates are weighted by eligible population, not sample size.'}};


export function previousSnapshot(dates, period) {
  return dates.includes(period) ? dates.filter(date => date < period).at(-1) ?? null : null;
}

export function findMetric(data, id, period, state, settlement) {
  if (!period) return undefined;
  return data.metrics.find(row =>
    row.kpi === id && row.snapshot_date === period &&
    (row.state_id ?? '') === state && (row.settlement_type ?? '') === settlement
  );
}
