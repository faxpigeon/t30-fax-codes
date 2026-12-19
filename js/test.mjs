import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  T30_SIGNALS,
  FAX_ERRORS,
  FAX_MODULATIONS,
  T30_TIMERS,
  T38_SDP_ATTRIBUTES,
  lookupSignal,
  lookupError,
  lookupModulation,
  lookupTimer,
  lookupT38Attribute,
  searchDiagnostics,
  analyzeTranscript,
} from './index.mjs';

const require = createRequire(import.meta.url);
const cjs = require('./index.cjs');
const CLI_PATH = join(dirname(fileURLToPath(import.meta.url)), 'cli.mjs');

test('signals lookup handles case-insensitive codes and missing values', () => {
  assert.ok(T30_SIGNALS.length >= 25);
  assert.equal(lookupSignal('mcf')?.name, 'Message Confirmation');
  assert.equal(lookupSignal('FTT')?.phase, 'B');
  assert.equal(lookupSignal('PPR')?.code, 'PPR');
  assert.equal(lookupSignal('UNKNOWN'), null);
  assert.equal(lookupSignal(''), null);
});

test('error lookup supports SIP numbers, numeric strings and symbolic codes', () => {
  assert.ok(FAX_ERRORS.length >= 18);
  assert.equal(lookupError(488)?.code, 'SIP_488');
  assert.equal(lookupError('486')?.retryable, true);
  assert.equal(lookupError('SIP_404')?.retryable, false);
  assert.equal(lookupError('SIP 488')?.code, 'SIP_488');
  assert.equal(lookupError('sip-488')?.code, 'SIP_488');
  assert.equal(lookupError('t30_training_failed')?.protocol, 'T.30');
  assert.equal(lookupError('t30-training-failed')?.code, 'T30_TRAINING_FAILED');
  assert.equal(lookupError(999), null);
});

test('timers, T.38 SDP attributes, modulations and search work cleanly', () => {
  assert.equal(T30_TIMERS.length, 6);
  assert.equal(lookupTimer('t1')?.phase, 'B');
  assert.equal(lookupTimer('T5')?.code, 'T5');
  assert.equal(lookupTimer('T9'), null);

  assert.ok(T38_SDP_ATTRIBUTES.length >= 8);
  assert.equal(lookupT38Attribute('t38faxratemanagement')?.recommendedDefault, 'transferredTCF');
  assert.equal(lookupT38Attribute('T38FaxUdpEC')?.recommendedDefault, 't38UDPRedundancy');
  assert.equal(lookupT38Attribute('NO_SUCH'), null);

  assert.ok(FAX_MODULATIONS.length >= 5);
  assert.deepEqual(lookupModulation('v.29')?.bitRatesBps, [7200, 9600]);
  const res = searchDiagnostics('T.38');
  assert.ok(res.errors.some((e) => e.code === 'SIP_488'));
  assert.ok(res.t38Attributes.length > 0);
  assert.deepEqual(searchDiagnostics(''), { signals: [], errors: [], timers: [], t38Attributes: [] });
});

test('analyzeTranscript classifies delivered, SIP 488, FTT and T5 traces', () => {
  const ok = analyzeTranscript('TX CNG -> RX CED -> RX CSI DIS -> TX TSI DCS TCF -> RX CFR -> TX EOP -> RX MCF -> TX DCN');
  assert.equal(ok.outcome, 'delivered');
  assert.equal(ok.retryable, false);
  assert.deepEqual(ok.phasesReached, ['A', 'B', 'D', 'E']);

  const sip488 = analyzeTranscript('INVITE T.38 -> SIP/2.0 488 Not Acceptable Here');
  assert.equal(sip488.outcome, 'failed_media_negotiation');
  assert.equal(sip488.retryable, true);

  const ftt = analyzeTranscript('CNG CED DIS DCS TCF FTT DCS TCF FTT DCN');
  assert.equal(ftt.outcome, 'failed_handshake');
  assert.equal(ftt.retryable, true);

  const t5 = analyzeTranscript('DIS DCS TCF CFR MPS RNR RR RNR T5 timeout DCN');
  assert.equal(t5.outcome, 'failed_page_transfer');
  assert.ok(t5.timers.some((t) => t.code === 'T5'));
});

test('CommonJS build and CLI match ESM exports', () => {
  assert.equal(cjs.T30_SIGNALS.length, T30_SIGNALS.length);
  assert.equal(cjs.T30_TIMERS.length, T30_TIMERS.length);
  assert.equal(cjs.T38_SDP_ATTRIBUTES.length, T38_SDP_ATTRIBUTES.length);
  assert.equal(cjs.lookupSignal('DCN')?.name, 'Disconnect');
  assert.equal(cjs.lookupError('SIP 488')?.code, 'SIP_488');
  assert.equal(cjs.analyzeTranscript('EOP MCF DCN').outcome, 'delivered');

  const out = execFileSync(process.execPath, [CLI_PATH, 'lookup', 'T38FaxRateManagement', '--json'], { encoding: 'utf8' });
  const parsed = JSON.parse(out);
  assert.equal(parsed.kind, 't38_attribute');
  assert.equal(parsed.data.recommendedDefault, 'transferredTCF');

  const pipeRes = spawnSync(process.execPath, [CLI_PATH, 'analyze', '-', '--json'], {
    input: 'CNG CED DIS DCS TCF FTT DCN',
    encoding: 'utf8',
  });
  assert.equal(pipeRes.status, 0);
  assert.equal(JSON.parse(pipeRes.stdout).outcome, 'failed_handshake');
});
