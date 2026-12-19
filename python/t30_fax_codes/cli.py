"""Command-line entry point for t30-fax-codes."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
from typing import List, Optional

from . import (
    analyze_transcript,
    lookup_error,
    lookup_modulation,
    lookup_signal,
    lookup_t38_attribute,
    lookup_timer,
    search_diagnostics,
)


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        prog="t30-codes",
        description="Look up ITU-T T.30 signals, SIP errors, T.30 timers, T.38 SDP attributes or analyze SIP/T.30 traces.",
    )
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_lookup = sub.add_parser("lookup", help="Look up a signal, SIP code, modulation, T.30 timer or T.38 SDP attribute")
    p_lookup.add_argument("query", nargs="+")
    p_lookup.add_argument("--json", action="store_true", dest="as_json")

    p_search = sub.add_parser("search", help="Search all datasets by keyword")
    p_search.add_argument("query", nargs="+")
    p_search.add_argument("--json", action="store_true", dest="as_json")

    p_analyze = sub.add_parser("analyze", help="Analyze a SIP / T.30 log file or stdin (-)")
    p_analyze.add_argument("target", nargs="?", default="-")
    p_analyze.add_argument("--json", action="store_true", dest="as_json")

    args = parser.parse_args(argv)

    if args.cmd == "lookup":
        q = " ".join(args.query)
        hit = None
        for kind, fn in (
            ("signal", lookup_signal),
            ("error", lookup_error),
            ("timer", lookup_timer),
            ("modulation", lookup_modulation),
            ("t38_attribute", lookup_t38_attribute),
        ):
            res = fn(q)
            if res is not None:
                hit = {"kind": kind, "data": res}
                break
        if hit is None:
            if args.as_json:
                print("null")
            else:
                print(f'No match found for "{q}".', file=sys.stderr)
            return 1
        if args.as_json:
            print(json.dumps(hit, indent=2))
        else:
            d = hit["data"]
            kind = hit["kind"]
            if kind == "signal":
                print(f"{d['code']}: {d['name']} ({d['standard']}, Phase {d['phase']})")
                print(f"Summary: {d['summary']}")
                print(f"Troubleshooting: {d['troubleshooting']}")
            elif kind == "error":
                print(f"{d['code']} ({d['protocol']}): {d['title']} [retryable: {d['retryable']}]")
                print(f"Summary: {d['summary']}")
                print(f"Fix: {d['fix']}")
            elif kind == "timer":
                print(f"{d['code']}: {d['name']} (Phase {d['phase']}, {d['durationSeconds']})")
                print(f"Summary: {d['summary']}")
                print(f"Troubleshooting: {d['troubleshooting']}")
            elif kind == "modulation":
                rates = ", ".join(str(r) for r in d["bitRatesBps"])
                print(f"{d['standard']} ({d['role']}): {rates} bps")
                print(f"Notes: {d['notes']}")
            else:
                print(f"{d['attribute']} ({d['standard']}) [default: {d['recommendedDefault']}]")
                print(f"Summary: {d['summary']}")
                print(f"Pitfall: {d['pitfall']}")
        return 0

    if args.cmd == "search":
        res = search_diagnostics(" ".join(args.query))
        if args.as_json:
            print(json.dumps(res, indent=2))
        else:
            print(
                f"Matches: {len(res['signals'])} signal(s), {len(res['errors'])} error(s), "
                f"{len(res['timers'])} timer(s), {len(res['t38Attributes'])} T.38 attribute(s)"
            )
            for s in res["signals"]:
                print(f"  [signal] {s['code']} ({s['name']}): {s['summary']}")
            for e in res["errors"]:
                print(f"  [error]  {e['code']} ({e['title']}): {e['summary']}")
            for t in res["timers"]:
                print(f"  [timer]  {t['code']} ({t['durationSeconds']}): {t['summary']}")
            for a in res["t38Attributes"]:
                print(f"  [t38]    {a['attribute']}: {a['summary']}")
        return 0

    content = sys.stdin.read() if args.target == "-" else Path(args.target).read_text(encoding="utf-8")
    report = analyze_transcript(content)
    if args.as_json:
        print(json.dumps(report, indent=2))
    else:
        print(f"Outcome:   {report['outcome']}")
        print(f"Retryable: {'unknown' if report['retryable'] is None else report['retryable']}")
        print(f"Phases:    {' -> '.join(report['phasesReached']) if report['phasesReached'] else 'none'}")
        print(f"Signals:   {' -> '.join(report['signalSequence']) if report['signalSequence'] else 'none'}")
        print(f"Diagnosis: {report['diagnosis']}")
        if report["recommendations"]:
            print("Recommendations:")
            for rec in report["recommendations"]:
                print(f"  - {rec}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
