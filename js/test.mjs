import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  T30_SIGNALS,
  FAX_ERRORS,
  FAX_MODULATIONS,
  lookupSignal,
  lookupError,
  lookupModulation,
  searchDiagnostics,
} from './index.mjs';

const require = createRequire(import.meta.url);
const cjs = require('./index.cjs');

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

test('modulation lookup and diagnostic search work cleanly', () => {
  assert.ok(FAX_MODULATIONS.length >= 5);
  assert.deepEqual(lookupModulation('v.29')?.bitRatesBps, [7200, 9600]);
  assert.equal(lookupModulation('V.17')?.bitRatesBps.includes(14400), true);
  const res = searchDiagnostics('T.38');
  assert.ok(res.errors.some((e) => e.code === 'SIP_488'));
  assert.deepEqual(searchDiagnostics(''), { signals: [], errors: [] });
});

test('CommonJS build matches ESM exports', () => {
  assert.equal(cjs.T30_SIGNALS.length, T30_SIGNALS.length);
  assert.equal(cjs.lookupSignal('DCN')?.name, 'Disconnect');
  assert.equal(cjs.lookupError(488)?.code, 'SIP_488');
  assert.equal(cjs.lookupError('SIP 488')?.code, 'SIP_488');
});
