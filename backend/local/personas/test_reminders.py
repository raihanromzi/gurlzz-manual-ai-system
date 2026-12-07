"""Synthetic tests for local reminders (Task 17, F-44). Run: python3 -m unittest -v"""

import unittest
from datetime import date, datetime
from zoneinfo import ZoneInfo

from reminders import DIARY_TEXT, EXPORT_TEXT, Reminder, due_now, next_diary, next_export, retry

JAKARTA = ZoneInfo("Asia/Jakarta")
ANCHOR = date(2026, 12, 1)


def at(*a):
    return datetime(*a, tzinfo=JAKARTA)


class Times(unittest.TestCase):
    def test_nightly_diary_is_the_next_2100_local(self):
        self.assertEqual(next_diary(at(2026, 12, 7, 20, 0), JAKARTA), at(2026, 12, 7, 21, 0))
        self.assertEqual(next_diary(at(2026, 12, 7, 22, 0), JAKARTA), at(2026, 12, 8, 21, 0))

    def test_timezone_is_respected_across_zones(self):
        utc_morning = datetime(2026, 12, 7, 0, 0, tzinfo=ZoneInfo("UTC"))  # 07:00 Jakarta
        self.assertEqual(next_diary(utc_morning, JAKARTA), at(2026, 12, 7, 21, 0))

    def test_export_is_every_14_days_from_the_anchor(self):
        self.assertEqual(next_export(at(2026, 11, 30, 9, 0), JAKARTA, ANCHOR), at(2026, 12, 1, 10, 0))
        self.assertEqual(next_export(at(2026, 12, 1, 11, 0), JAKARTA, ANCHOR), at(2026, 12, 15, 10, 0))
        self.assertEqual(next_export(at(2026, 12, 15, 9, 59), JAKARTA, ANCHOR), at(2026, 12, 15, 10, 0))

    def test_retries_stop_after_two(self):
        r = Reminder("export", at(2026, 12, 1, 10, 0), EXPORT_TEXT)
        r1 = retry(r)
        r2 = retry(r1)
        self.assertEqual((r1.due, r1.attempt), (at(2026, 12, 1, 11, 0), 1))
        self.assertEqual((r2.due, r2.attempt), (at(2026, 12, 1, 12, 0), 2))
        self.assertIsNone(retry(r2))


class Due(unittest.TestCase):
    def test_diary_is_not_paused_by_a_stop(self):
        out = due_now(at(2026, 12, 7, 21, 5), tz=JAKARTA, export_anchor=ANCHOR, consent_active=False,
                      export_enabled=False, last_sent={})
        self.assertEqual([r.kind for r in out], ["diary"])

    def test_export_needs_active_consent_and_the_owner_switch(self):
        now = at(2026, 12, 2, 12, 0)
        for consent, enabled in [(False, True), (True, False), (False, False)]:
            kinds = [r.kind for r in due_now(now, tz=JAKARTA, export_anchor=ANCHOR, consent_active=consent,
                                             export_enabled=enabled, last_sent={"diary": at(2026, 12, 1, 21, 0)})]
            self.assertNotIn("export", kinds)
        kinds = [r.kind for r in due_now(now, tz=JAKARTA, export_anchor=ANCHOR, consent_active=True,
                                         export_enabled=True, last_sent={"diary": at(2026, 12, 1, 21, 0)})]
        self.assertIn("export", kinds)

    def test_a_reminder_is_not_sent_twice_for_the_same_due_time(self):
        now = at(2026, 12, 7, 21, 5)
        sent = {"diary": at(2026, 12, 7, 21, 0)}
        self.assertEqual(due_now(now, tz=JAKARTA, export_anchor=ANCHOR, consent_active=True,
                                 export_enabled=False, last_sent=sent), [])

    def test_text_is_fixed_and_carries_no_chat_or_photo_content(self):
        for text in (DIARY_TEXT, EXPORT_TEXT):
            self.assertNotRegex(text, r"\d{4}-\d{2}")  # no dates from data
            self.assertNotIn("photo", text.lower().replace("photos", "").replace("export", ""))
            self.assertLess(len(text), 120)


if __name__ == "__main__":
    unittest.main()


class ExportBoundaryTests(unittest.TestCase):
    """F-54: at exactly the slot time the slot is due once, and no earlier slot is reported."""

    def test_exact_slot_time_reports_that_slot(self):
        now = datetime(2026, 12, 15, 10, 0, tzinfo=JAKARTA)  # ANCHOR + 14 days
        from reminders import last_export_slot
        self.assertEqual(last_export_slot(now, JAKARTA, ANCHOR), datetime(2026, 12, 15, 10, 0, tzinfo=JAKARTA))

    def test_exact_slot_time_is_not_resent_a_minute_later(self):
        from reminders import last_export_slot
        slot = datetime(2026, 12, 15, 10, 0, tzinfo=JAKARTA)
        at_slot = due_now(slot, tz=JAKARTA, export_anchor=ANCHOR, consent_active=True, export_enabled=True, last_sent={})
        self.assertEqual([r.kind for r in at_slot if r.kind == "export"], ["export"])
        sent = {"export": slot}
        later = due_now(datetime(2026, 12, 15, 10, 1, tzinfo=JAKARTA), tz=JAKARTA, export_anchor=ANCHOR, consent_active=True, export_enabled=True, last_sent=sent)
        self.assertEqual([r for r in later if r.kind == "export"], [])

    def test_before_first_slot_there_is_none(self):
        from reminders import last_export_slot
        self.assertIsNone(last_export_slot(datetime(2026, 12, 1, 9, 0, tzinfo=JAKARTA), JAKARTA, ANCHOR))
