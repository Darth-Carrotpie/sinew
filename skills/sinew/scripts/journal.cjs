// atlas.py supplies the requested path, project regions and filters over stdin.
'use strict';
const fs = require('node:fs');
const E = require('../assets/engine.js');

function readBackup(file, nodes) {
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > 24 * 1024 * 1024) throw Error();
    return E.decode(fs.readFileSync(file, 'utf8'), nodes);
  } catch {
    // Filesystem and JSON parser errors can contain private paths or excerpts.
    console.error('Cannot read this backup. Select a valid Pain Atlas v1 or v2 JSON file up to 24 MB.');
    process.exit(1);
  }
}

function summarise(rows, nodes, filters) {
  // Only return aggregate counts and the same peak series as the History chart.
  // Never spread records or spots into a report. Both can carry free text.
  const locations = E.counts(rows, r => r.spots.map(p => p.side + ' · ' + nodes[p.region].name));
  const symptoms = E.counts(rows, r => r.spots.flatMap(p => p.qualities));
  const activities = E.counts(rows, r => r.activities);
  return {
    filters,
    entries: rows.length,
    days: new Set(rows.map(r => r.when.slice(0, 10))).size,
    spots: rows.reduce((n, r) => n + r.spots.length, 0),
    first: rows.at(-1)?.when ?? null,
    last: rows[0]?.when ?? null,
    locations, symptoms, activities, trend: E.peakSeries(rows)
  };
}

function visitSummary(s, nodes) {
  const {from, to, side, region} = s.filters;
  const scope = [from && 'From ' + from, to && 'Through ' + to, side, region && nodes[region].name];
  const lines = [
    'Pain Atlas · Visit summary',
    scope.filter(Boolean).join(' · ') || 'All entries in the selected backup',
    'Patient-reported observations · Local times · Free text omitted'
  ];
  if (!s.entries) return [...lines, 'No matching entries. Unrecorded periods are unknown.'].join('\n');
  const count = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
  lines.push('', [count(s.entries, 'entry', 'entries'), count(s.days, 'recorded day'),
    count(s.spots, 'spot')].join(' · '), [...new Set([s.first, s.last])].map(t => t.replace('T', ' ')).join(' to '),
    '', 'Number of entries per item · Counted once per entry');
  for (const [label, items] of [['Locations', s.locations], ['Symptoms', s.symptoms], ['Activities', s.activities]]) {
    lines.push(label + ' · ' + (items.map(([name, n]) => name + ' (' + n + ')').join(', ') || 'None recorded'));
  }
  lines.push('', 'Peak rating per matching entry · ' +
    (s.entries > s.trend.length ? 'Latest ' + s.trend.length + ', oldest first' : 'Oldest first'));
  for (const {when, peak} of s.trend) lines.push(when.replace('T', ' ') + '  ' + peak + '/10');
  lines.push('Zero is a recorded score. Unrecorded periods are unknown.');
  return lines.join('\n');
}

const {file, nodes, filters, json} = JSON.parse(fs.readFileSync(0, 'utf8'));
const rows = E.select(readBackup(file, nodes), filters);
const summary = summarise(rows, nodes, filters);
console.log(json ? JSON.stringify(summary) : visitSummary(summary, nodes));
