# Contributing

Contributions that improve ITU-T T.30, ITU-T T.38 Annex D or RFC 3261 SIP accuracy and troubleshooting guidance are welcome.

## Making a Change

1. Edit the canonical JSON files under `data/`.
2. Mirror JSON updates into `python/t30_fax_codes/data/` and regenerate the Markdown reference:
   ```bash
   cp data/*.json python/t30_fax_codes/data/
   node scripts/generate-reference.mjs
   ```
3. Run both test suites:
   ```bash
   npm test
   PYTHONPATH=python python3 -m unittest discover -s python/tests -v
   ```
