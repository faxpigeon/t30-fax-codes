# Changelog

## 1.1.0 (2026-12-19)

- Added `data/t30-timers.json` covering all 6 canonical ITU-T T.30 timers (`T0` through `T5`) and `lookupTimer` / `lookup_timer`.
- Added `data/t38-sdp-attributes.json` covering 8 ITU-T T.38 Annex D SDP attributes and `lookupT38Attribute` / `lookup_t38_attribute`.
- Added pure-protocol SIP / T.30 transcript analyzer (`analyzeTranscript` / `analyze_transcript`).
- Added zero-dependency `t30-codes` CLI (`lookup`, `search`, `analyze` with `--json`) in both Node.js and Python.
- Added complete auto-generated reference ([docs/REFERENCE.md](docs/REFERENCE.md)), VoIP troubleshooting field guide ([docs/voip-fax-troubleshooting.md](docs/voip-fax-troubleshooting.md)) and Mermaid T.30 call flow diagram.

## 1.0.0 (2026-12-19)

- Initial public release with 25 ITU-T T.30 signals, 18 SIP/T.30 errors and 5 fax modulations for Node.js, TypeScript and Python.
