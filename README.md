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
pretty_name: ITU-T T.30 Fax Signal and SIP Diagnostic Reference
size_categories:
  - n<1K
---

# t30-fax-codes

A public, vendor-neutral reference dataset and zero-dependency lookup library (JavaScript, TypeScript and Python) for ITU-T Recommendation T.30 fax protocol signals, RFC 3261 SIP call-setup responses, Group 3 / Super G3 modem modulations and practical VoIP/PSTN fax troubleshooting.

Telecom engineers, VoIP administrators configuring ATAs or SIP trunks (FreePBX, 3CX, Grandstream, Cisco) and healthcare IT teams troubleshooting office fax delivery routinely encounter terse protocol frames like `FTT`, `RTN`, `PPR`, `DCN` or `SIP 488`. This repository maps each public protocol signal and failure mode to a plain-English explanation, retryability flag and concrete troubleshooting action.

## What is included

- `data/t30-signals.json`: 25 canonical ITU-T T.30 Phase A through Phase E signals (`CNG`, `CED`, `DIS`, `DCS`, `TCF`, `CFR`, `FTT`, `MPS`, `EOM`, `EOP`, `MCF`, `RTN`, `RTP`, `PPR`, `CTC`, `CTR`, `RNR`, `RR`, `CRP`, `PIN`, `PIP`, `DCN`, `NSF`, `CSI`, `TSI`).
- `data/fax-errors.json`: 18 common SIP and T.30 fax delivery error codes with retryability and VoIP/PSTN fixes (`SIP 403` through `603`, `T30_NO_FAX_ANSWER`, `T30_TRAINING_FAILED`, `T30_ECM_EXHAUSTED`, `T30_UNEXPECTED_DCN`, `T30_CARRIER_LOST`).
- `data/fax-modulations.json`: Standard fax modulations (`V.21`, `V.27ter`, `V.29`, `V.17`, `V.34`) and their supported bit rates.
- `js/`: Zero-dependency ESM, CommonJS and TypeScript declarations (`@faxpigeon/t30-codes`).
- `python/`: Zero-dependency typed Python package (`t30-fax-codes`).

## Key T.30 and SIP Codes at a Glance

| Code | Protocol / Phase | Meaning | Typical Fix |
|---|---|---|---|
| `MCF` | T.30 Phase D | Message Confirmation | Authoritative confirmation that the page arrived cleanly. |
| `FTT` | T.30 Phase B | Failure to Train | Lower max speed to 9600 bps, disable voice codecs (G.729/Opus) and use T.38 or G.711u/a. |
| `PPR` | T.30 Phase D (ECM) | Partial Page Request | Inspect WAN jitter/packet loss, disable router SIP ALG and check T.38 redundancy. |
| `RTN` | T.30 Phase D | Retrain Negative | Enable Error Correction Mode (ECM) and step down transmit baud rate. |
| `DCN` | T.30 Phase E | Disconnect | Normal after `EOP` + `MCF`; mid-call `DCN` indicates remote abort, paper-out or timeout. |
| `SIP 486` | SIP Call Setup | Busy Here | Recipient line is busy; retry after a short pause. |
| `SIP 488` | SIP Media | Not Acceptable Here | T.38 re-INVITE rejected; verify T.38 across ATA/PBX/trunk or fall back to G.711 at 9600 bps. |

## Usage

### JavaScript / TypeScript

```js
import { lookupSignal, lookupError, lookupModulation, searchDiagnostics } from "@faxpigeon/t30-codes";

console.log(lookupSignal("FTT"));
console.log(lookupError(488));
console.log(lookupModulation("V.29"));
console.log(searchDiagnostics("SIP ALG"));
```

### Python

```python
from t30_fax_codes import lookup_signal, lookup_error, lookup_modulation, search_diagnostics

print(lookup_signal("PPR"))
print(lookup_error(488))
print(lookup_modulation("V.17"))
print(search_diagnostics("T.38"))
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

## License and Citation

Licensed under the [MIT License](LICENSE). See [CITATION.cff](CITATION.cff) for citation metadata.

---

Maintained by [Fax Pigeon](https://faxpigeon.com), a HIPAA-compliant online fax service that includes a signed BAA on every plan starting at $4.99/month billed annually ($5.99/month month-to-month) with unlimited team members.
