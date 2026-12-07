"""Synthetic tests for the periodic reports (Task 18, F-43). Run: python3 -m unittest -v"""

import os
import tempfile
import unittest

from reports import ReportError, build_report, period_bounds, render_markdown, write_report


class Model:
    def __init__(self, reply="SYNTHETIC-OVERVIEW", fail=False):
        self.reply, self.fail, self.calls = reply, fail, []

    def complete(self, system, user):
        self.calls.append(user)
        if self.fail:
            raise TimeoutError("synthetic")
        return self.reply


CRIT = [
    {"day": "2026-11-30", "audience": "analysis", "text": "SYNTHETIC-NOV-LAST"},
    {"day": "2026-12-01", "audience": "analysis", "text": "SYNTHETIC-DEC-FIRST"},
    {"day": "2026-12-31", "audience": "analysis", "text": "SYNTHETIC-DEC-LAST"},
    {"day": "2026-12-15", "audience": "owner_private", "text": "SYNTHETIC-COACHING"},
]
DIARY = [{"date": "2026-12-01", "mood": 4}, {"date": "2026-12-02", "mood": 2}, {"date": "2026-12-03", "mood": 3},
         {"date": "2026-11-30", "mood": 5}]


class Bounds(unittest.TestCase):
    def test_month_quarter_year_boundaries(self):
        self.assertEqual(period_bounds("monthly", "2026-02"), ("2026-02-01", "2026-02-28"))
        self.assertEqual(period_bounds("monthly", "2028-02"), ("2028-02-01", "2028-02-29"))  # leap year
        self.assertEqual(period_bounds("quarterly", "2026-Q4"), ("2026-10-01", "2026-12-31"))
        self.assertEqual(period_bounds("yearly", "2026"), ("2026-01-01", "2026-12-31"))

    def test_bad_periods_are_refused(self):
        for kind, key in [("monthly", "2026-13"), ("quarterly", "2026-Q5"), ("yearly", "26"), ("weekly", "2026")]:
            with self.assertRaises(ReportError):
                period_bounds(kind, key)


class Build(unittest.TestCase):
    def test_only_analysis_critiques_inside_the_period_reach_the_model(self):
        m = Model()
        r = build_report("monthly", "2026-12", analysis_critiques=CRIT, diary_entries=DIARY, client=m, consent_active=True)
        self.assertEqual(r["status"], "written")
        prompt = m.calls[0]
        self.assertIn("SYNTHETIC-DEC-FIRST", prompt)
        self.assertIn("SYNTHETIC-DEC-LAST", prompt)  # last day included
        self.assertNotIn("SYNTHETIC-NOV-LAST", prompt)  # before the period
        self.assertNotIn("SYNTHETIC-COACHING", prompt)  # owner_private never an input

    def test_coaching_never_appears_in_the_written_report(self):
        m = Model(reply="SYNTHETIC-OVERVIEW")
        r = build_report("monthly", "2026-12", analysis_critiques=CRIT, diary_entries=DIARY, client=m, consent_active=True)
        self.assertNotIn("SYNTHETIC-COACHING", render_markdown(r))

    def test_mood_numbers_are_made_without_a_model_and_missing_days_are_not_zero(self):
        m = Model()
        r = build_report("monthly", "2026-12", analysis_critiques=[], diary_entries=DIARY, client=m, consent_active=True)
        self.assertEqual(m.calls, [])  # no analysis critiques: no model call
        self.assertEqual(r["mood"], {"scored_days": 3, "mean_mood": 3.0, "confidence": "low"})

    def test_paused_when_consent_is_stopped(self):
        m = Model()
        r = build_report("monthly", "2026-12", analysis_critiques=CRIT, diary_entries=DIARY, client=m, consent_active=False)
        self.assertEqual(r["status"], "paused")
        self.assertEqual(m.calls, [])

    def test_no_material_means_no_report(self):
        r = build_report("yearly", "2025", analysis_critiques=CRIT, diary_entries=DIARY, client=Model(), consent_active=True)
        self.assertEqual(r["status"], "no_data")

    def test_model_failure_writes_nothing(self):
        r = build_report("monthly", "2026-12", analysis_critiques=CRIT, diary_entries=DIARY, client=Model(fail=True), consent_active=True)
        self.assertEqual(r["status"], "failed")
        with tempfile.TemporaryDirectory() as vault:
            self.assertIsNone(write_report(vault, r))

    def test_a_report_is_written_once_per_period(self):
        r = build_report("quarterly", "2026-Q4", analysis_critiques=CRIT, diary_entries=DIARY, client=Model(), consent_active=True)
        with tempfile.TemporaryDirectory() as vault:
            p = write_report(vault, r)
            self.assertTrue(p.endswith(os.path.join("reports", "quarterly", "2026-Q4.md")))
            self.assertEqual(write_report(vault, r), p)
            self.assertEqual(len(os.listdir(os.path.join(vault, "reports", "quarterly"))), 1)


if __name__ == "__main__":
    unittest.main()
