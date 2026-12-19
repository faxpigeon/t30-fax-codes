#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
  lookupSignal,
  lookupError,
  lookupModulation,
  lookupTimer,
  lookupT38Attribute,
  searchDiagnostics,
  analyzeTranscript,
} from './index.mjs';

const USAGE = `Usage:
  t30-codes lookup <code|sip|modulation|timer|t38-attr> [--json]
  t30-codes search <query> [--json]
  t30-codes analyze [logfile|-] [--json]

Examples:
  t30-codes lookup FTT
  t30-codes lookup 488
  t30-codes lookup T1
  t30-codes lookup T38FaxRateManagement
  t30-codes search "SIP ALG"
  t30-codes analyze call.log
  echo "DIS DCS TCF FTT FTT DCN" | t30-codes analyze -
`;

function fail(msg) {
  console.error(`Error: ${msg}\n\n${USAGE}`);
  process.exit(2);
}

const raw = process.argv.slice(2);
if (raw.length === 0 || raw[0] === '-h' || raw[0] === '--help') {
  console.log(USAGE);
  process.exit(raw.length === 0 ? 2 : 0);
}

const cmd = raw[0];
let parsed;
try {
  parsed = parseArgs({
    args: raw.slice(1),
    options: {
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
    strict: true,
    allowPositionals: true,
  });
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
}

if (parsed.values.help) {
  console.log(USAGE);
  process.exit(0);
}

const asJson = Boolean(parsed.values.json);
const pos = parsed.positionals;

if (cmd === 'lookup') {
  if (pos.length === 0) fail('Missing lookup query.');
  const q = pos.join(' ');
  const hit =
    (lookupSignal(q) && { kind: 'signal', data: lookupSignal(q) }) ||
    (lookupError(q) && { kind: 'error', data: lookupError(q) }) ||
    (lookupTimer(q) && { kind: 'timer', data: lookupTimer(q) }) ||
    (lookupModulation(q) && { kind: 'modulation', data: lookupModulation(q) }) ||
    (lookupT38Attribute(q) && { kind: 't38_attribute', data: lookupT38Attribute(q) }) ||
    null;

  if (!hit) {
    if (asJson) console.log(JSON.stringify(null));
    else console.error(`No match found for "${q}".`);
    process.exit(1);
  }
  if (asJson) {
    console.log(JSON.stringify(hit, null, 2));
  } else {
    const d = hit.data;
    if (hit.kind === 'signal') {
      console.log(`${d.code}: ${d.name} (${d.standard}, Phase ${d.phase})`);
      console.log(`Summary: ${d.summary}`);
      console.log(`Troubleshooting: ${d.troubleshooting}`);
    } else if (hit.kind === 'error') {
      console.log(`${d.code} (${d.protocol}): ${d.title} [retryable: ${d.retryable}]`);
      console.log(`Summary: ${d.summary}`);
      console.log(`Fix: ${d.fix}`);
    } else if (hit.kind === 'timer') {
      console.log(`${d.code}: ${d.name} (Phase ${d.phase}, ${d.durationSeconds})`);
      console.log(`Summary: ${d.summary}`);
      console.log(`Troubleshooting: ${d.troubleshooting}`);
    } else if (hit.kind === 'modulation') {
      console.log(`${d.standard} (${d.role}): ${d.bitRatesBps.join(', ')} bps`);
      console.log(`Notes: ${d.notes}`);
    } else {
      console.log(`${d.attribute} (${d.standard}) [default: ${d.recommendedDefault}]`);
      console.log(`Summary: ${d.summary}`);
      console.log(`Pitfall: ${d.pitfall}`);
    }
  }
} else if (cmd === 'search') {
  if (pos.length === 0) fail('Missing search query.');
  const res = searchDiagnostics(pos.join(' '));
  if (asJson) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(
      `Matches: ${res.signals.length} signal(s), ${res.errors.length} error(s), ${res.timers.length} timer(s), ${res.t38Attributes.length} T.38 attribute(s)`,
    );
    for (const s of res.signals) console.log(`  [signal] ${s.code} (${s.name}): ${s.summary}`);
    for (const e of res.errors) console.log(`  [error]  ${e.code} (${e.title}): ${e.summary}`);
    for (const t of res.timers) console.log(`  [timer]  ${t.code} (${t.durationSeconds}): ${t.summary}`);
    for (const a of res.t38Attributes) console.log(`  [t38]    ${a.attribute}: ${a.summary}`);
  }
} else if (cmd === 'analyze') {
  const target = pos[0] || '-';
  const content = target === '-' ? readFileSync(0, 'utf8') : readFileSync(target, 'utf8');
  const report = analyzeTranscript(content);
  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`Outcome:   ${report.outcome}`);
    console.log(`Retryable: ${report.retryable === null ? 'unknown' : report.retryable}`);
    console.log(`Phases:    ${report.phasesReached.length ? report.phasesReached.join(' -> ') : 'none'}`);
    console.log(`Signals:   ${report.signalSequence.length ? report.signalSequence.join(' -> ') : 'none'}`);
    console.log(`Diagnosis: ${report.diagnosis}`);
    if (report.recommendations.length) {
      console.log('Recommendations:');
      for (const rec of report.recommendations) console.log(`  - ${rec}`);
    }
  }
} else {
  fail(`Unknown subcommand "${cmd}".`);
}
