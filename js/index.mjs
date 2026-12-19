import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');

export const T30_SIGNALS = Object.freeze(
  JSON.parse(readFileSync(join(DATA_DIR, 't30-signals.json'), 'utf8')),
);
export const FAX_ERRORS = Object.freeze(
  JSON.parse(readFileSync(join(DATA_DIR, 'fax-errors.json'), 'utf8')),
);
export const FAX_MODULATIONS = Object.freeze(
  JSON.parse(readFileSync(join(DATA_DIR, 'fax-modulations.json'), 'utf8')),
);

const signalByCode = new Map(T30_SIGNALS.map((s) => [s.code.toUpperCase(), s]));
const errorByCode = new Map(FAX_ERRORS.map((e) => [e.code.toUpperCase(), e]));
const errorBySip = new Map(
  FAX_ERRORS.filter((e) => e.protocol === 'SIP' && typeof e.numericCode === 'number').map((e) => [e.numericCode, e]),
);
const modulationByStd = new Map(FAX_MODULATIONS.map((m) => [m.standard.toUpperCase(), m]));

export function lookupSignal(code) {
  if (!code) return null;
  return signalByCode.get(String(code).trim().toUpperCase()) ?? null;
}

export function lookupError(codeOrSip) {
  if (codeOrSip === null || codeOrSip === undefined) return null;
  if (typeof codeOrSip === 'number' && Number.isInteger(codeOrSip)) {
    return errorBySip.get(codeOrSip) ?? null;
  }
  const raw = String(codeOrSip).trim().toUpperCase();
  if (/^\d{3}$/.test(raw)) {
    return errorBySip.get(Number(raw)) ?? null;
  }
  const normalized = raw.replace(/[\s-]+/g, '_');
  return errorByCode.get(normalized) ?? null;
}

export function lookupModulation(standard) {
  if (!standard) return null;
  return modulationByStd.get(String(standard).trim().toUpperCase()) ?? null;
}

export function searchDiagnostics(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return { signals: [], errors: [] };
  const match = (obj) => Object.values(obj).some((v) => String(v ?? '').toLowerCase().includes(q));
  return {
    signals: T30_SIGNALS.filter(match),
    errors: FAX_ERRORS.filter(match),
  };
}
