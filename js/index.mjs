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
export const T30_TIMERS = Object.freeze(
  JSON.parse(readFileSync(join(DATA_DIR, 't30-timers.json'), 'utf8')),
);
export const T38_SDP_ATTRIBUTES = Object.freeze(
  JSON.parse(readFileSync(join(DATA_DIR, 't38-sdp-attributes.json'), 'utf8')),
);

const signalByCode = new Map(T30_SIGNALS.map((s) => [s.code.toUpperCase(), s]));
const errorByCode = new Map(FAX_ERRORS.map((e) => [e.code.toUpperCase(), e]));
const errorBySip = new Map(
  FAX_ERRORS.filter((e) => e.protocol === 'SIP' && typeof e.numericCode === 'number').map((e) => [e.numericCode, e]),
);
const modulationByStd = new Map(FAX_MODULATIONS.map((m) => [m.standard.toUpperCase(), m]));
const timerByCode = new Map(T30_TIMERS.map((t) => [t.code.toUpperCase(), t]));
const t38ByAttr = new Map(T38_SDP_ATTRIBUTES.map((a) => [a.attribute.toUpperCase(), a]));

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

export function lookupTimer(code) {
  if (!code) return null;
  return timerByCode.get(String(code).trim().toUpperCase()) ?? null;
}

export function lookupT38Attribute(attribute) {
  if (!attribute) return null;
  return t38ByAttr.get(String(attribute).trim().toUpperCase()) ?? null;
}

export function searchDiagnostics(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return { signals: [], errors: [], timers: [], t38Attributes: [] };
  const match = (obj) => Object.values(obj).some((v) => String(v ?? '').toLowerCase().includes(q));
  return {
    signals: T30_SIGNALS.filter(match),
    errors: FAX_ERRORS.filter(match),
    timers: T30_TIMERS.filter(match),
    t38Attributes: T38_SDP_ATTRIBUTES.filter(match),
  };
}

const SIGNAL_RE = /\b(CNG|CED|NSF|CSI|DIS|TSI|DCS|TCF|CFR|FTT|MPS|EOM|EOP|MCF|RTP|RTN|PPR|CTC|CTR|RNR|RR|CRP|PIN|PIP|DCN)\b/g;
const SIP_RE = /\b(?:SIP\/2\.0\s+|SIP[_ -]+)([456]\d{2})\b/gi;
const TIMER_RE = /\b(T[0-5])\b(?=\s*(?:timer|timeout|expired|expir))/gi;

/**
 * Analyzes a pasted SIP / ITU-T T.30 log snippet using public protocol mnemonics
 * and returns the reconstructed signal timeline, outcome classification and fixes.
 */
export function analyzeTranscript(logText) {
  const text = String(logText ?? '');
  const signalSequence = [];
  const seenSignals = new Set();
  for (const m of text.matchAll(SIGNAL_RE)) {
    const code = m[1];
    signalSequence.push(code);
    seenSignals.add(code);
  }

  const seenSip = new Set();
  for (const m of text.matchAll(SIP_RE)) {
    seenSip.add(Number(m[1]));
  }

  const timerCodes = [];
  const seenTimers = new Set();
  for (const m of text.matchAll(TIMER_RE)) {
    const t = m[1].toUpperCase();
    if (!seenTimers.has(t)) {
      seenTimers.add(t);
      timerCodes.push(t);
    }
  }

  const signals = [...seenSignals].map((c) => signalByCode.get(c)).filter(Boolean);
  const sipErrors = [...seenSip].map((n) => errorBySip.get(n)).filter(Boolean);
  const timers = timerCodes.map((c) => timerByCode.get(c)).filter(Boolean);

  const phaseOrder = ['A', 'B', 'D', 'E'];
  const phaseSet = new Set();
  for (const sig of signals) {
    for (const p of sig.phase.split('/')) phaseSet.add(p);
  }
  const phasesReached = phaseOrder.filter((p) => phaseSet.has(p));

  const lastEopIdx = signalSequence.lastIndexOf('EOP');
  const delivered = lastEopIdx !== -1 && signalSequence.slice(lastEopIdx + 1).includes('MCF');
  const pprCount = signalSequence.filter((c) => c === 'PPR').length;
  const fttCount = signalSequence.filter((c) => c === 'FTT').length;
  const recommendations = [];
  const addRec = (r) => {
    if (r && !recommendations.includes(r)) recommendations.push(r);
  };

  let outcome = 'inconclusive';
  let retryable = null;
  let diagnosis = 'No definitive ITU-T T.30 or SIP error sequence was detected in the supplied text.';

  if (delivered) {
    outcome = 'delivered';
    retryable = false;
    diagnosis = 'Clean fax delivery confirmed (final EOP acknowledged by MCF).';
    if (fttCount > 0 || pprCount >= 3) {
      addRec('Delivery succeeded after line recovery; consider capping max speed to 9600 bps or checking WAN jitter if retries happen frequently.');
    }
  } else if (seenSip.has(488)) {
    outcome = 'failed_media_negotiation';
    retryable = true;
    diagnosis = 'SIP 488 Not Acceptable Here rejected media negotiation (most commonly a T.38 re-INVITE mismatch).';
    addRec(errorBySip.get(488).fix);
  } else if (sipErrors.some((e) => e.category === 'call_setup')) {
    const first = sipErrors.find((e) => e.category === 'call_setup');
    outcome = 'failed_call_setup';
    retryable = first.retryable;
    diagnosis = `Call setup failed with ${first.code} (${first.title}): ${first.summary}`;
    for (const e of sipErrors) addRec(e.fix);
  } else if (sipErrors.some((e) => e.category === 'network')) {
    const first = sipErrors.find((e) => e.category === 'network');
    outcome = 'failed_network';
    retryable = first.retryable;
    diagnosis = `Upstream network error ${first.code} (${first.title}): ${first.summary}`;
    for (const e of sipErrors) addRec(e.fix);
  } else if (seenTimers.has('T1') || (seenSignals.has('CNG') && !seenSignals.has('CED') && !seenSignals.has('DIS'))) {
    outcome = 'failed_handshake';
    retryable = false;
    diagnosis = 'No fax station answered with CED or DIS (T1 timeout pattern).';
    addRec(errorByCode.get('T30_NO_FAX_ANSWER').fix);
  } else if (fttCount > 0 && !seenSignals.has('CFR')) {
    outcome = 'failed_handshake';
    retryable = true;
    diagnosis = `Line training failed (${fttCount} FTT rejection${fttCount === 1 ? '' : 's'} with no CFR confirmation).`;
    addRec(errorByCode.get('T30_TRAINING_FAILED').fix);
  } else if (seenSignals.has('RTN') || pprCount >= 4 || seenTimers.has('T5') || seenSignals.has('PIN')) {
    outcome = 'failed_page_transfer';
    retryable = true;
    diagnosis = seenTimers.has('T5')
      ? 'Receiver remained Not Ready (RNR) until T5 timeout expired.'
      : pprCount >= 4
        ? `Excessive ECM partial-page retransmissions (${pprCount} PPR frames) without final MCF confirmation.`
        : 'Page image transfer was rejected (RTN or PIN) before final confirmation.';
    if (seenTimers.has('T5')) addRec(timerByCode.get('T5').troubleshooting);
    if (pprCount >= 4) addRec(errorByCode.get('T30_ECM_EXHAUSTED').fix);
    if (seenSignals.has('RTN')) addRec(signalByCode.get('RTN').troubleshooting);
    if (seenSignals.has('PIN')) addRec(signalByCode.get('PIN').troubleshooting);
  } else if (seenSignals.has('DCN')) {
    outcome = 'aborted_mid_session';
    retryable = true;
    diagnosis = 'Remote or local station sent DCN disconnect before EOP was confirmed with MCF.';
    addRec(errorByCode.get('T30_UNEXPECTED_DCN').fix);
  } else if (seenSignals.has('MPS') || seenSignals.has('EOP')) {
    outcome = 'failed_page_transfer';
    retryable = true;
    diagnosis = 'End-of-page signal (MPS/EOP) was transmitted without a matching MCF acknowledgment.';
    addRec(errorByCode.get('T30_NO_PAGE_CONFIRMATION').fix);
  }

  for (const t of timers) addRec(t.troubleshooting);

  return {
    outcome,
    retryable,
    diagnosis,
    phasesReached,
    signalSequence,
    signals,
    sipErrors,
    timers,
    recommendations,
  };
}
