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


if __name__ == "__main__":
    unittest.main()
