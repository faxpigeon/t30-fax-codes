"""Zero-dependency ITU-T T.30 fax signal, SIP response and fax diagnostic lookup library."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Union

__all__ = [
    "T30_SIGNALS",
    "FAX_ERRORS",
    "FAX_MODULATIONS",
    "lookup_signal",
    "lookup_error",
    "lookup_modulation",
    "search_diagnostics",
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

_SIGNAL_BY_CODE = {s["code"].upper(): s for s in T30_SIGNALS}
_ERROR_BY_CODE = {e["code"].upper(): e for e in FAX_ERRORS}
_ERROR_BY_SIP = {
    int(e["numericCode"]): e
    for e in FAX_ERRORS
    if e.get("protocol") == "SIP" and isinstance(e.get("numericCode"), int)
}
_MOD_BY_STD = {m["standard"].upper(): m for m in FAX_MODULATIONS}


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


def search_diagnostics(query: Optional[str]) -> Dict[str, List[Dict[str, Any]]]:
    q = str(query or "").strip().lower()
    if not q:
        return {"signals": [], "errors": []}

    def _matches(entry: Dict[str, Any]) -> bool:
        return any(q in str(v).lower() for v in entry.values() if v is not None)

    return {
        "signals": [s for s in T30_SIGNALS if _matches(s)],
        "errors": [e for e in FAX_ERRORS if _matches(e)],
    }
