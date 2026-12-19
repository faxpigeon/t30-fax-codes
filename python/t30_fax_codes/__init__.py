"""Zero-dependency ITU-T T.30 fax signal, SIP response, T.30 timer, T.38 SDP and log analyzer library."""

from __future__ import annotations

import json
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Union

__all__ = [
    "T30_SIGNALS",
    "FAX_ERRORS",
    "FAX_MODULATIONS",
    "T30_TIMERS",
    "T38_SDP_ATTRIBUTES",
    "lookup_signal",
    "lookup_error",
    "lookup_modulation",
    "lookup_timer",
    "lookup_t38_attribute",
    "search_diagnostics",
    "analyze_transcript",
]

_PKG_DATA = Path(__file__).resolve().parent / "data"
_REPO_DATA = Path(__file__).resolve().parents[2] / "data"
_DATA_DIR = _PKG_DATA if _PKG_DATA.is_dir() else _REPO_DATA


def _load(name: str) -> List[Dict[str, Any]]:
    with (_DATA_DIR / name).open("r", encoding="utf-8") as fh:
        return json.load(fh)


T30_SIGNALS: List[Dict[str, Any]] = _load("t30-signals.json")
FAX_ERRORS: List[Dict[str, Any]] = _load("fax-errors.json")
FAX_MODULATIONS: List[Dict[str, Any]] = _load("fax-modulations.json")
T30_TIMERS: List[Dict[str, Any]] = _load("t30-timers.json")
T38_SDP_ATTRIBUTES: List[Dict[str, Any]] = _load("t38-sdp-attributes.json")

_SIGNAL_BY_CODE = {s["code"].upper(): s for s in T30_SIGNALS}
_ERROR_BY_CODE = {e["code"].upper(): e for e in FAX_ERRORS}
_ERROR_BY_SIP = {
    int(e["numericCode"]): e
    for e in FAX_ERRORS
    if e.get("protocol") == "SIP" and isinstance(e.get("numericCode"), int)
}
_MOD_BY_STD = {m["standard"].upper(): m for m in FAX_MODULATIONS}
_TIMER_BY_CODE = {t["code"].upper(): t for t in T30_TIMERS}
_T38_BY_ATTR = {a["attribute"].upper(): a for a in T38_SDP_ATTRIBUTES}

_SIGNAL_RE = re.compile(
    r"\b(CNG|CED|NSF|CSI|DIS|TSI|DCS|TCF|CFR|FTT|MPS|EOM|EOP|MCF|RTP|RTN|PPR|CTC|CTR|RNR|RR|CRP|PIN|PIP|DCN)\b"
)
_SIP_RE = re.compile(r"\b(?:SIP/2\.0\s+|SIP[_ -]+)([456]\d{2})\b", re.IGNORECASE)
_TIMER_RE = re.compile(r"\b(T[0-5])\b(?=\s*(?:timer|timeout|expired|expir))", re.IGNORECASE)


def lookup_signal(code: Optional[str]) -> Optional[Dict[str, Any]]:
    if not code:
        return None
    return _SIGNAL_BY_CODE.get(str(code).strip().upper())


def lookup_error(code_or_sip: Union[str, int, None]) -> Optional[Dict[str, Any]]:
    if code_or_sip is None or isinstance(code_or_sip, bool):
        return None
    if isinstance(code_or_sip, int):
        return _ERROR_BY_SIP.get(code_or_sip)
    raw = str(code_or_sip).strip().upper()
    if len(raw) == 3 and raw.isdigit():
        return _ERROR_BY_SIP.get(int(raw))
    normalized = re.sub(r"[\s-]+", "_", raw)
    return _ERROR_BY_CODE.get(normalized)


def lookup_modulation(standard: Optional[str]) -> Optional[Dict[str, Any]]:
    if not standard:
        return None
    return _MOD_BY_STD.get(str(standard).strip().upper())


def lookup_timer(code: Optional[str]) -> Optional[Dict[str, Any]]:
    if not code:
        return None
    return _TIMER_BY_CODE.get(str(code).strip().upper())


def lookup_t38_attribute(attribute: Optional[str]) -> Optional[Dict[str, Any]]:
    if not attribute:
        return None
    return _T38_BY_ATTR.get(str(attribute).strip().upper())


def search_diagnostics(query: Optional[str]) -> Dict[str, List[Dict[str, Any]]]:
    q = str(query or "").strip().lower()
    if not q:
        return {"signals": [], "errors": [], "timers": [], "t38Attributes": []}

    def _matches(entry: Dict[str, Any]) -> bool:
        return any(q in str(v).lower() for v in entry.values() if v is not None)

    return {
        "signals": [s for s in T30_SIGNALS if _matches(s)],
        "errors": [e for e in FAX_ERRORS if _matches(e)],
        "timers": [t for t in T30_TIMERS if _matches(t)],
        "t38Attributes": [a for a in T38_SDP_ATTRIBUTES if _matches(a)],
    }


def analyze_transcript(log_text: Optional[str]) -> Dict[str, Any]:
    text = "" if log_text is None else str(log_text)
    signal_sequence: List[str] = []
    seen_signals: List[str] = []
    seen_sig_set = set()
    for m in _SIGNAL_RE.finditer(text):
        code = m.group(1)
        signal_sequence.append(code)
        if code not in seen_sig_set:
            seen_sig_set.add(code)
            seen_signals.append(code)

    seen_sip_list: List[int] = []
    seen_sip = set()
    for m in _SIP_RE.finditer(text):
        num = int(m.group(1))
        if num not in seen_sip:
            seen_sip.add(num)
            seen_sip_list.append(num)

    seen_timers: List[str] = []
    seen_timer_set = set()
    for m in _TIMER_RE.finditer(text):
        t = m.group(1).upper()
        if t not in seen_timer_set:
            seen_timer_set.add(t)
            seen_timers.append(t)

    signals = [_SIGNAL_BY_CODE[c] for c in seen_signals if c in _SIGNAL_BY_CODE]
    sip_errors = [_ERROR_BY_SIP[n] for n in seen_sip_list if n in _ERROR_BY_SIP]
    timers = [_TIMER_BY_CODE[c] for c in seen_timers if c in _TIMER_BY_CODE]

    phase_set = set()
    for sig in signals:
        for p in sig["phase"].split("/"):
            phase_set.add(p)
    phases_reached = [p for p in ("A", "B", "D", "E") if p in phase_set]

    last_eop_idx = -1
    for i, c in enumerate(signal_sequence):
        if c == "EOP":
            last_eop_idx = i
    delivered = last_eop_idx != -1 and "MCF" in signal_sequence[last_eop_idx + 1 :]
    ppr_count = signal_sequence.count("PPR")
    ftt_count = signal_sequence.count("FTT")

    recommendations: List[str] = []

    def _add_rec(r: Optional[str]) -> None:
        if r and r not in recommendations:
            recommendations.append(r)

    outcome = "inconclusive"
    retryable: Optional[bool] = None
    diagnosis = "No definitive ITU-T T.30 or SIP error sequence was detected in the supplied text."

    if delivered:
        outcome = "delivered"
        retryable = False
        diagnosis = "Clean fax delivery confirmed (final EOP acknowledged by MCF)."
        if ftt_count > 0 or ppr_count >= 3:
            _add_rec(
                "Delivery succeeded after line recovery; consider capping max speed to 9600 bps or checking WAN jitter if retries happen frequently."
            )
    elif 488 in seen_sip:
        outcome = "failed_media_negotiation"
        retryable = True
        diagnosis = "SIP 488 Not Acceptable Here rejected media negotiation (most commonly a T.38 re-INVITE mismatch)."
        _add_rec(_ERROR_BY_SIP[488]["fix"])
    elif any(e["category"] == "call_setup" for e in sip_errors):
        first = next(e for e in sip_errors if e["category"] == "call_setup")
        outcome = "failed_call_setup"
        retryable = first["retryable"]
        diagnosis = f"Call setup failed with {first['code']} ({first['title']}): {first['summary']}"
        for e in sip_errors:
            _add_rec(e["fix"])
    elif any(e["category"] == "network" for e in sip_errors):
        first = next(e for e in sip_errors if e["category"] == "network")
        outcome = "failed_network"
        retryable = first["retryable"]
        diagnosis = f"Upstream network error {first['code']} ({first['title']}): {first['summary']}"
        for e in sip_errors:
            _add_rec(e["fix"])
    elif "T1" in seen_timer_set or (
        "CNG" in seen_sig_set and "CED" not in seen_sig_set and "DIS" not in seen_sig_set
    ):
        outcome = "failed_handshake"
        retryable = False
        diagnosis = "No fax station answered with CED or DIS (T1 timeout pattern)."
        _add_rec(_ERROR_BY_CODE["T30_NO_FAX_ANSWER"]["fix"])
    elif ftt_count > 0 and "CFR" not in seen_sig_set:
        outcome = "failed_handshake"
        retryable = True
        plural = "" if ftt_count == 1 else "s"
        diagnosis = f"Line training failed ({ftt_count} FTT rejection{plural} with no CFR confirmation)."
        _add_rec(_ERROR_BY_CODE["T30_TRAINING_FAILED"]["fix"])
    elif "RTN" in seen_sig_set or ppr_count >= 4 or "T5" in seen_timer_set or "PIN" in seen_sig_set:
        outcome = "failed_page_transfer"
        retryable = True
        if "T5" in seen_timer_set:
            diagnosis = "Receiver remained Not Ready (RNR) until T5 timeout expired."
        elif ppr_count >= 4:
            diagnosis = f"Excessive ECM partial-page retransmissions ({ppr_count} PPR frames) without final MCF confirmation."
        else:
            diagnosis = "Page image transfer was rejected (RTN or PIN) before final confirmation."
        if "T5" in seen_timer_set:
            _add_rec(_TIMER_BY_CODE["T5"]["troubleshooting"])
        if ppr_count >= 4:
            _add_rec(_ERROR_BY_CODE["T30_ECM_EXHAUSTED"]["fix"])
        if "RTN" in seen_sig_set:
            _add_rec(_SIGNAL_BY_CODE["RTN"]["troubleshooting"])
        if "PIN" in seen_sig_set:
            _add_rec(_SIGNAL_BY_CODE["PIN"]["troubleshooting"])
    elif "DCN" in seen_sig_set:
        outcome = "aborted_mid_session"
        retryable = True
        diagnosis = "Remote or local station sent DCN disconnect before EOP was confirmed with MCF."
        _add_rec(_ERROR_BY_CODE["T30_UNEXPECTED_DCN"]["fix"])
    elif "MPS" in seen_sig_set or "EOP" in seen_sig_set:
        outcome = "failed_page_transfer"
        retryable = True
        diagnosis = "End-of-page signal (MPS/EOP) was transmitted without a matching MCF acknowledgment."
        _add_rec(_ERROR_BY_CODE["T30_NO_PAGE_CONFIRMATION"]["fix"])

    for t in timers:
        _add_rec(t["troubleshooting"])

    return {
        "outcome": outcome,
        "retryable": retryable,
        "diagnosis": diagnosis,
        "phasesReached": phases_reached,
        "signalSequence": signal_sequence,
        "signals": signals,
        "sipErrors": sip_errors,
        "timers": timers,
        "recommendations": recommendations,
    }
