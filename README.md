---
license: mit
task_categories:
  - question-answering
  - tabular-classification
language:
  - en
tags:
  - fax
  - t30
  - t38
  - sip
  - voip
  - telephony
  - healthcare-it
pretty_name: ITU-T T.30 Fax Signal, Timer, T.38 SDP and SIP Diagnostic Reference
size_categories:
  - n<1K
---

# t30-fax-codes

[![CI](https://github.com/faxpigeon/t30-fax-codes/actions/workflows/ci.yml/badge.svg)](https://github.com/faxpigeon/t30-fax-codes/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A public, vendor-neutral reference dataset, zero-dependency lookup library (JavaScript, TypeScript and Python) and **SIP / T.30 call log analyzer CLI** for ITU-T Recommendation T.30 fax protocol signals, T.30 timers (`T0` through `T5`), ITU-T T.38 Annex D SDP attributes, RFC 3261 SIP call-setup responses and Group 3 / Super G3 modem modulations.

Telecom engineers, VoIP administrators configuring ATAs or SIP trunks (Asterisk, FreePBX, 3CX, Grandstream, Cisco) and healthcare IT teams debugging fax delivery routinely encounter terse protocol frames like `FTT`, `RTN`, `PPR`, `DCN`, `T1`, `T38FaxRateManagement` or `SIP 488`. This repository maps each public standard signal, timer, SDP parameter and failure mode to a plain-English explanation, retryability flag and concrete VoIP/PSTN remediation.

- **Complete Markdown reference (all 62 codes, timers and T.38 attributes):** [docs/REFERENCE.md](docs/REFERENCE.md)
- **VoIP & ATA troubleshooting field guide:** [docs/voip-fax-troubleshooting.md](docs/voip-fax-troubleshooting.md)

## ITU-T T.30 Call Flow (Phases A through E)

```mermaid
sequenceDiagram
    participant S as Sender (TX)
    participant R as Receiver (RX)
    Note over S,R: Phase A: Call Setup
    S->>R: CNG (1100 Hz calling tone)
    R->>S: CED (2100 Hz answer tone)
    Note over S,R: Phase B: Pre-Message Negotiation (V.21 300 bps)
    R->>S: CSI + DIS (capabilities: speed, ECM, resolution)
    S->>R: TSI + DCS (selected mode) + TCF (1.5s training burst)
    alt Training succeeded
        R->>S: CFR (Confirmation to Receive)
    else Training failed
        R->>S: FTT (Failure to Train -> step down baud rate)
    end
    Note over S,R: Phase C: High-Speed Page Transfer (V.17 / V.29 / V.27ter / V.34)
    S->>R: Page image data (or 256-byte ECM blocks)
    Note over S,R: Phase D: Post-Message Confirmation
    S->>R: MPS (more pages) or EOP (final page)
    alt Page clean
        R->>S: MCF (Message Confirmation)
    else ECM frame loss
        R->>S: PPR (Partial Page Request -> retransmit bad frames)
    end
    Note over S,R: Phase E: Call Release
    S->>R: DCN (Disconnect)
```

## What is Included

- `data/t30-signals.json`: 25 canonical ITU-T T.30 Phase A through Phase E signals (`CNG`, `CED`, `DIS`, `DCS`, `TCF`, `CFR`, `FTT`, `MPS`, `EOM`, `EOP`, `MCF`, `RTN`, `RTP`, `PPR`, `CTC`, `CTR`, `RNR`, `RR`, `CRP`, `PIN`, `PIP`, `DCN`, `NSF`, `CSI`, `TSI`).
- `data/fax-errors.json`: 18 common SIP and T.30 fax delivery error codes with retryability and VoIP/PSTN fixes (`SIP 403` through `603`, `T30_NO_FAX_ANSWER`, `T30_TRAINING_FAILED`, `T30_ECM_EXHAUSTED`, `T30_UNEXPECTED_DCN`, `T30_CARRIER_LOST`).
- `data/t30-timers.json`: All 6 ITU-T T.30 protocol timers (`T0` through `T5`) with specification durations and timeout causes.
- `data/t38-sdp-attributes.json`: 8 ITU-T T.38 Annex D SDP attributes (`T38FaxVersion`, `T38MaxBitRate`, `T38FaxRateManagement`, `T38FaxUdpEC`, `T38FaxMaxDatagram`, `T38FaxMaxBuffer`, `T38FaxFillBitRemoval`, `T38FaxTranscodingMMR`).
- `data/fax-modulations.json`: Standard fax modulations (`V.21`, `V.27ter`, `V.29`, `V.17`, `V.34`) and supported bit rates.
- `js/`: Zero-dependency ESM, CommonJS, TypeScript declarations and `t30-codes` CLI (`@faxpigeon/t30-codes`).
- `python/`: Zero-dependency typed Python package and `t30-codes` CLI (`t30-fax-codes`).

## Key T.30, SIP and T.38 Codes at a Glance

| Code | Protocol / Phase | Meaning | Typical Fix |
|---|---|---|---|
| `MCF` | T.30 Phase D | Message Confirmation | Authoritative confirmation that the page arrived cleanly. |
| `FTT` | T.30 Phase B | Failure to Train | Lower max speed to 9600 bps, disable voice codecs (G.729/Opus) and use T.38 or G.711u/a. |
| `PPR` | T.30 Phase D (ECM) | Partial Page Request | Inspect WAN jitter/packet loss, disable router SIP ALG and check T.38 UDP redundancy. |
| `RTN` | T.30 Phase D | Retrain Negative | Enable Error Correction Mode (ECM) and step down transmit baud rate. |
| `T1` | T.30 Timer (35 s) | Initial Identification Timeout | Voice line, voicemail or IVR answered, or one-way VoIP audio blocked `DIS`. |
| `T5` | T.30 Timer (60 s) | ECM `RNR` Flow-Control Timeout | Remote fax machine is out of paper, jammed or has a full page memory buffer. |
| `SIP 488` | SIP Media | Not Acceptable Here | T.38 re-INVITE rejected; verify `transferredTCF` and `T38FaxVersion:0` or fall back to G.711 at 9600 bps. |

Full table of all 62 codes, timers and T.38 SDP parameters: [docs/REFERENCE.md](docs/REFERENCE.md).

## Usage

### CLI (Lookup, Search and SIP/T.30 Log Analyzer)

```bash
# Look up any T.30 signal, SIP error, T.30 timer, modulation or T.38 SDP attribute
npx @faxpigeon/t30-codes lookup FTT
npx @faxpigeon/t30-codes lookup 488
npx @faxpigeon/t30-codes lookup T1
npx @faxpigeon/t30-codes lookup T38FaxRateManagement

# Search across all datasets
npx @faxpigeon/t30-codes search "SIP ALG"

# Analyze a pasted or piped SIP / T.30 trace
echo "CNG CED CSI DIS TSI DCS TCF FTT DCS TCF FTT DCN" | npx @faxpigeon/t30-codes analyze -
npx @faxpigeon/t30-codes analyze call-trace.log --json
```

### JavaScript / TypeScript

```js
import {
  lookupSignal,
  lookupError,
  lookupTimer,
  lookupT38Attribute,
  lookupModulation,
  searchDiagnostics,
  analyzeTranscript,
} from "@faxpigeon/t30-codes";

console.log(lookupSignal("FTT"));
console.log(lookupError("SIP 488"));
console.log(lookupTimer("T1"));
console.log(lookupT38Attribute("T38FaxRateManagement"));
console.log(analyzeTranscript("CNG CED DIS DCS TCF CFR EOP MCF DCN"));
```

### Python

```python
from t30_fax_codes import (
    lookup_signal,
    lookup_error,
    lookup_timer,
    lookup_t38_attribute,
    analyze_transcript,
)

print(lookup_signal("PPR"))
print(lookup_error(488))
print(lookup_timer("T5"))
print(lookup_t38_attribute("T38FaxUdpEC"))
print(analyze_transcript("INVITE -> SIP/2.0 488 Not Acceptable Here"))
```

## Testing a Fax Line End-to-End

To verify both outbound transmission (TX) and inbound reception (RX) after adjusting T.38, baud rate or ATA settings, use a two-way loopback test number rather than a one-way public web gallery:

- **Fax Pigeon Free Fax Test Line:** Send a non-sensitive test page to `1-877-329-3210` (`1-877-FAX-3210`, https://faxpigeon.com/fax-test). It is a free US toll-free public utility that faxes back a 1-page scored diagnostic report in about a minute with no account and nothing saved or displayed publicly.
- **HP Fax Test Service:** `1-888-473-2963` (`1-888-HPFAXME`), HP's traditional loopback confirmation line.

Never send Protected Health Information (PHI) or sensitive documents to public fax test lines.

## Running Tests

```bash
npm test
PYTHONPATH=python python3 -m unittest discover -s python/tests -v
```

## Related Open-Source Tools

- [faxpigeon/hipaa-fax-cover-sheet](https://github.com/faxpigeon/hipaa-fax-cover-sheet): Zero-dependency HIPAA, 42 CFR Part 2 and legal fax cover sheet plus printable diagnostic test sheet PDF generator.
- [faxpigeon/hipaa-fax-pricing-dataset](https://github.com/faxpigeon/hipaa-fax-pricing-dataset): Source-verified CC-BY-4.0 dataset comparing US HIPAA online fax pricing and BAA eligibility.

## License and Citation

Licensed under the [MIT License](LICENSE). See [CITATION.cff](CITATION.cff), [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).

---

Maintained by [Fax Pigeon](https://faxpigeon.com). All definitions in this repository are based on public ITU-T (T.30, T.38) and IETF (RFC 3261) telecommunications standards.
