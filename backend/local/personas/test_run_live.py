"""Synthetic tests for the live runner's guards. Run: python3 -m unittest -v"""

import argparse
import unittest

import run_live


class RunnerGuards(unittest.TestCase):
    def test_real_vault_name_is_refused_before_any_model_call(self):
        code = run_live.main(
            [
                "--vault", "/tmp/hermes-vault",
                "--env-file", "/nonexistent.env",
                "--day", "2026-12-06", "--month", "2026-12",
                "--her", "SYNTHETIC-HER", "--owner", "SYNTHETIC-OWNER",
            ]
        )
        self.assertEqual(code, 2)

    def test_interest_argument_parses_name_and_terms(self):
        self.assertEqual(run_live.parse_interest("music=band,gig"), ("music", ["band", "gig"]))
        with self.assertRaises(argparse.ArgumentTypeError):
            run_live.parse_interest("music=")
        with self.assertRaises(argparse.ArgumentTypeError):
            run_live.parse_interest("=band")

    def test_report_argument_parses_period_kinds(self):
        self.assertEqual(run_live.parse_report("quarterly:2026-Q4"), ("quarterly", "2026-Q4"))
        self.assertEqual(run_live.parse_report("yearly:2026"), ("yearly", "2026"))
        with self.assertRaises(argparse.ArgumentTypeError):
            run_live.parse_report("weekly:2026-W01")

    def test_saved_critiques_are_read_per_day(self):
        import os
        import tempfile

        with tempfile.TemporaryDirectory() as tmp:
            folder = os.path.join(tmp, "critiques", "analysis")
            os.makedirs(folder)
            for day in ("2026-10-02", "2026-11-15"):
                with open(os.path.join(folder, f"{day}-her_chats.md"), "w", encoding="utf-8") as fh:
                    fh.write(f"SYNTHETIC critique {day}\n")
            found = run_live.read_saved_critiques(tmp)
            self.assertEqual([c["day"] for c in found], ["2026-10-02", "2026-11-15"])
            self.assertTrue(all(c["audience"] == "analysis" for c in found))


if __name__ == "__main__":
    unittest.main()
