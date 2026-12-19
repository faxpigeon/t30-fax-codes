#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (f) => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8'));

const signals = load('t30-signals.json');
const errors = load('fax-errors.json');
const modulations = load('fax-modulations.json');
const timers = load('t30-timers.json');
const t38 = load('t38-sdp-attributes.json');

const esc = (s) => String(s ?? '').replace(/\|/g, '\\|');

const lines = [
  '# Complete ITU-T T.30, SIP and T.38 Fax Reference',
  '',
  'Generated deterministically from `data/*.json` via `node scripts/generate-reference.mjs`.',
  '',
  '## 1. ITU-T T.30 Fax Protocol Signals (25 Signals)',
  '',
  '| Code | Name | Phase | Direction | Standard | Summary | Troubleshooting |',
  '|---|---|---|---|---|---|---|',
  ...signals.map(
    (s) =>
      `| \`${esc(s.code)}\` | ${esc(s.name)} | ${esc(s.phase)} | ${esc(s.direction)} | ${esc(s.standard)} | ${esc(s.summary)} | ${esc(s.troubleshooting)} |`,
  ),
  '',
  '## 2. SIP and T.30 Fax Transmission Errors (18 Codes)',
  '',
  '| Code | Protocol | Category | Retryable | Title | Summary | Recommended Fix |',
  '|---|---|---|---|---|---|---|',
  ...errors.map(
    (e) =>
      `| \`${esc(e.code)}\` | ${esc(e.protocol)} | ${esc(e.category)} | ${e.retryable ? 'Yes' : 'No'} | ${esc(e.title)} | ${esc(e.summary)} | ${esc(e.fix)} |`,
  ),
  '',
  '## 3. ITU-T T.30 Protocol Timers (T0 through T5)',
  '',
  '| Timer | Name | Phase | Duration | Summary | Troubleshooting |',
  '|---|---|---|---|---|---|',
  ...timers.map(
    (t) =>
      `| \`${esc(t.code)}\` | ${esc(t.name)} | ${esc(t.phase)} | ${esc(t.durationSeconds)} | ${esc(t.summary)} | ${esc(t.troubleshooting)} |`,
  ),
  '',
  '## 4. ITU-T T.38 Annex D SDP Attributes',
  '',
  '| Attribute | Recommended Default | Allowed Values | Summary | Common Interop Pitfall |',
  '|---|---|---|---|---|',
  ...t38.map(
    (a) =>
      `| \`${esc(a.attribute)}\` | \`${esc(a.recommendedDefault)}\` | ${esc(a.allowedValues.join(', '))} | ${esc(a.summary)} | ${esc(a.pitfall)} |`,
  ),
  '',
  '## 5. Group 3 and Super G3 Fax Modulations',
  '',
  '| Standard | Role | Bit Rates (bps) | Notes |',
  '|---|---|---|---|',
  ...modulations.map(
    (m) => `| \`${esc(m.standard)}\` | ${esc(m.role)} | ${esc(m.bitRatesBps.join(', '))} | ${esc(m.notes)} |`,
  ),
  '',
];

mkdirSync(join(ROOT, 'docs'), { recursive: true });
writeFileSync(join(ROOT, 'docs/REFERENCE.md'), lines.join('\n'), 'utf8');
console.log('Generated docs/REFERENCE.md');
