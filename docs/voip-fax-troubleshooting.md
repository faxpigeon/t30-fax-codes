# VoIP and ATA Fax Troubleshooting Field Guide

Practical vendor-neutral checklist for diagnosing fax failures across SIP trunks, analog telephone adapters (ATAs), PBX gateways (Asterisk, FreePBX, 3CX, Cisco, Grandstream) and physical fax machines.

## 1. Pick the Right Transport Mode

1. **T.38 Fax Relay (preferred when supported end-to-end):** Sends demodulated T.30 frames in UDPTL packets instead of raw audio. Use `T38FaxVersion:0`, `T38FaxRateManagement:transferredTCF`, `T38FaxUdpEC:t38UDPRedundancy`, `T38FaxMaxDatagram:400` and `T38MaxBitRate:14400` (or `9600` on high-jitter WAN links).
2. **G.711u / G.711a Passthrough (fallback when T.38 is unavailable or returns `SIP 488`):** Never run fax over compressed voice codecs (`G.729`, `Opus`, `G.722`, `AMR`). Disable VAD/silence suppression, comfort noise generation (CNG audio) and echo cancellation on the fax port, cap speed to `9600 bps` (V.29) and use a fixed jitter buffer.

## 2. Diagnose by Where the Call Failed

- **Failed before call answer (`SIP 403`, `404`, `408`, `480`, `484`, `486`, `603`):** Routing, Caller ID policy, misdialed prefix or recipient line busy. No T.30 negotiation started.
- **Failed on media re-INVITE (`SIP 488`):** One side offered T.38 with incompatible SDP parameters (`localTCF` instead of `transferredTCF`, or `T38FaxVersion:3` rejected by a v0 gateway) or does not support T.38 at all.
- **Connected but no fax tone (`T1` timeout, `CNG` without `CED` or `DIS`):** Dialed a voice line, voicemail or IVR, or one-way RTP/NAT blocked audio.
- **Repeated `FTT` rejections during Phase B:** Packet loss, jitter or a voice codec corrupted the 1.5-second `TCF` training burst. Step down maximum baud rate to `9600 bps`, disable SIP ALG on the router and confirm G.711 or T.38.
- **Repeated `PPR` loops or `RTN` during Phase D:** Mid-page packet drops or oversized UDPTL frames. Increase T.38 UDP redundancy depth (1 to 3), ensure `T38FaxMaxDatagram` is at least `300` to `400` bytes and enable ECM.
- **Receiver stalled on `RNR` / `RR` until `T5` timeout:** The remote physical fax machine is out of paper, jammed or has a full page buffer.

## 3. Verify Two-Way TX and RX Without Exposing Sensitive Data

Always validate ATA, PBX or firewall changes against a two-way loopback test line using a non-sensitive 1-page diagnostic sheet (never Protected Health Information):

- **Fax Pigeon Free Fax Test Line:** `1-877-329-3210` (`1-877-FAX-3210`, https://faxpigeon.com/fax-test). Sends back a 1-page scored diagnostic report in about a minute with no account and nothing saved or displayed publicly.
- **HP Fax Test Service:** `1-888-473-2963` (`1-888-HPFAXME`).
