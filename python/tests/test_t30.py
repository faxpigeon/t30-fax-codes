from pathlib import Path
import unittest

import t30_fax_codes as t30


class TestT30FaxCodes(unittest.TestCase):
    def test_signals(self) -> None:
        self.assertGreaterEqual(len(t30.T30_SIGNALS), 25)
        self.assertEqual(t30.lookup_signal("mcf")["name"], "Message Confirmation")
        self.assertEqual(t30.lookup_signal("FTT")["phase"], "B")
        self.assertIsNone(t30.lookup_signal("NO_SUCH_SIGNAL"))
        self.assertIsNone(t30.lookup_signal(""))

    def test_errors(self) -> None:
        self.assertGreaterEqual(len(t30.FAX_ERRORS), 18)
        self.assertEqual(t30.lookup_error(488)["code"], "SIP_488")
        self.assertTrue(t30.lookup_error("486")["retryable"])
        self.assertFalse(t30.lookup_error("SIP_404")["retryable"])
        self.assertEqual(t30.lookup_error("SIP 488")["code"], "SIP_488")
        self.assertEqual(t30.lookup_error("sip-488")["code"], "SIP_488")
        self.assertEqual(t30.lookup_error("t30_training_failed")["protocol"], "T.30")
        self.assertEqual(t30.lookup_error("t30-training-failed")["code"], "T30_TRAINING_FAILED")
        self.assertIsNone(t30.lookup_error(True))
        self.assertIsNone(t30.lookup_error(999))

    def test_modulations_and_search(self) -> None:
        self.assertEqual(t30.lookup_modulation("V.29")["bitRatesBps"], [7200, 9600])
        res = t30.search_diagnostics("T.38")
        self.assertTrue(any(e["code"] == "SIP_488" for e in res["errors"]))
        self.assertEqual(t30.search_diagnostics(""), {"signals": [], "errors": []})

    def test_packaged_data_matches_root_data(self) -> None:
        root = Path(__file__).resolve().parents[2]
        for fname in ("t30-signals.json", "fax-errors.json", "fax-modulations.json"):
            a = (root / "data" / fname).read_bytes()
            b = (root / "python" / "t30_fax_codes" / "data" / fname).read_bytes()
            self.assertEqual(a, b, f"{fname} drifted between data/ and python package data/")


if __name__ == "__main__":
    unittest.main()
