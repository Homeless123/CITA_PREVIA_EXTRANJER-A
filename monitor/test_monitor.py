#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""cita-monitor birim/entegrasyon testleri.

Çalıştırma:  python3 -m unittest test_monitor -v
             (monitor/ klasöründen)

Gerçek ağ erişimi GEREKTİRMEZ: HTTP tarafı yerel bir mock sunucuyla,
e-posta tarafı sahte göndericiyle (fake sender) sınanır.
"""

import json
import os
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import monitor as m  # noqa: E402


# --------------------------------------------------------------------------- #
# Yerel mock "resmi site"
# --------------------------------------------------------------------------- #
class _Site(BaseHTTPRequestHandler):
    """Modu test tarafından değiştirilir: 'unavailable' | 'available' | 'garbage'"""
    mode = "unavailable"

    def do_GET(self):
        if _Site.mode == "unavailable":
            body = b"<html><p>En este momento no hay citas disponibles para la reserva sin cl@ve.</p></html>"
        elif _Site.mode == "available":
            body = b"<html><p>Seleccione el dia en el calendario para su cita.</p></html>"
        else:
            body = b"<html><p>Please complete the captcha challenge.</p></html>"
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):  # sessiz
        pass


def _base_cfg(url):
    return {
        "target": {"url": url, "method": "GET", "headers": {}, "timeout_seconds": 5},
        "detect": {
            "unavailable_markers": ["no hay citas disponibles"],
            "available_markers": ["seleccione el dia"],
        },
        "poll": {"interval_seconds": 120},
        "email": {
            "smtp_host": "smtp.gmail.com", "smtp_port": 587,
            "username": "t@example.com", "password": "x",
            "from": "t@example.com", "to": ["t@example.com"],
            "subject_prefix": "[Cita PrevIA]",
        },
    }


class ClassifyTest(unittest.TestCase):
    def setUp(self):
        self.detect = _base_cfg("http://x")["detect"]

    def test_unavailable(self):
        self.assertIs(m.classify("... no hay citas disponibles ...", self.detect), False)

    def test_available(self):
        self.assertIs(m.classify("Seleccione el dia en el calendario", self.detect), True)

    def test_unknown_returns_none(self):
        self.assertIsNone(m.classify("<html>captcha challenge</html>", self.detect))

    def test_unknown_never_true(self):
        """Bilinmeyen yanıt asla 'var' sayılmaz (yanlış alarm önlenir)."""
        self.assertIsNot(m.classify("random noise", self.detect), True)

    def test_both_markers_prefers_unavailable(self):
        """İki işaret de varsa önce 'yok' sayılır (muhafazakâr)."""
        text = "no hay citas disponibles. seleccione el dia"
        self.assertIs(m.classify(text, self.detect), False)

    def test_case_insensitive(self):
        self.assertIs(m.classify("NO HAY CITAS DISPONIBLES", self.detect), False)


class NotifyPolicyTest(unittest.TestCase):
    def test_none_to_true_notifies(self):
        self.assertTrue(m.should_notify(None, True))

    def test_false_to_true_notifies(self):
        self.assertTrue(m.should_notify(False, True))

    def test_true_to_true_silent(self):
        """Spam yok: açıkkken tekrar uyarı yok."""
        self.assertFalse(m.should_notify(True, True))

    def test_none_to_false_silent(self):
        self.assertFalse(m.should_notify(None, False))

    def test_true_to_false_to_true_renotifies(self):
        self.assertTrue(m.should_notify(False, True))


class ConfigTest(unittest.TestCase):
    def test_example_config_is_valid_json_and_shape(self):
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "config.example.json")
        with open(path, encoding="utf-8") as fh:
            cfg = json.load(fh)  # geçerli JSON olmalı
        for section in ("target", "detect", "poll", "email"):
            self.assertIn(section, cfg)

    def test_missing_url_raises(self):
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as fh:
            json.dump({"detect": {"unavailable_markers": ["x"]},
                       "email": {"smtp_host": "h", "username": "u", "password": "p",
                                 "from": "f", "to": ["t"]}}, fh)
            path = fh.name
        try:
            with self.assertRaises(m.ConfigError):
                m.load_config(path)
        finally:
            os.unlink(path)

    def test_missing_email_raises(self):
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as fh:
            json.dump({"target": {"url": "http://x"},
                       "detect": {"unavailable_markers": ["x"]}}, fh)
            path = fh.name
        try:
            with self.assertRaises(m.ConfigError):
                m.load_config(path)
        finally:
            os.unlink(path)

    def test_interval_clamped_to_minimum(self):
        cfg = _base_cfg("http://x")
        cfg["poll"]["interval_seconds"] = 5
        self.assertGreaterEqual(m.compute_interval(cfg), m.MIN_INTERVAL_SECONDS)

    def test_interval_kept_when_above_minimum(self):
        cfg = _base_cfg("http://x")
        cfg["poll"]["interval_seconds"] = 300
        self.assertEqual(m.compute_interval(cfg), 300)


class EndToEndTest(unittest.TestCase):
    """Yerel mock siteye karşı gerçek fetch + sahte e-posta gönderici."""

    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), _Site)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        _Site.mode = "unavailable"
        self.sent = []

    def _cfg(self):
        return _base_cfg("http://127.0.0.1:%d/" % self.port)

    def _run(self, cfg, max_checks):
        return m.run(cfg,
                     sender=lambda subj, body: self.sent.append((subj, body)),
                     sleeper=lambda s: None,  # uyumayı atla
                     max_checks=max_checks)

    def test_no_email_while_unavailable(self):
        state = self._run(self._cfg(), max_checks=2)
        self.assertIs(state, False)
        self.assertEqual(self.sent, [])

    def test_email_only_on_transition_to_available(self):
        cfg = self._cfg()
        # 1. kontrol: yok → uyarı yok; 2. kontrol: var → 1 uyarı; 3. kontrol: hâlâ var → ek uyarı yok
        states = []

        def fetch_seq():
            # her çağrıda modu ilerlet
            idx = fetch_seq.i
            fetch_seq.i += 1
            _Site.mode = ["unavailable", "available", "available"][idx]
            return m.fetch_target(cfg)

        fetch_seq.i = 0
        state = m.run(cfg, fetcher=fetch_seq,
                      sender=lambda subj, body: self.sent.append((subj, body)),
                      sleeper=lambda s: None, max_checks=3)
        self.assertIs(state, True)
        self.assertEqual(len(self.sent), 1)
        self.assertIn("SLOT AÇILDI", self.sent[0][0])

    def test_garbage_response_never_alerts(self):
        _Site.mode = "garbage"
        state = self._run(self._cfg(), max_checks=2)
        self.assertIsNone(state)
        self.assertEqual(self.sent, [])

    def test_dry_run_suppresses_email(self):
        cfg = self._cfg()
        _Site.mode = "available"
        m.run(cfg, sender=lambda subj, body: self.sent.append((subj, body)),
              sleeper=lambda s: None, once=True, dry_run=True)
        self.assertEqual(self.sent, [])

    def test_fetch_error_returns_none_in_once_mode(self):
        cfg = _base_cfg("http://127.0.0.1:1/")  # kapalı port
        cfg["target"]["timeout_seconds"] = 1
        state = m.run(cfg, sender=lambda *a: None, sleeper=lambda s: None, once=True)
        self.assertIsNone(state)


class EmailMessageTest(unittest.TestCase):
    def test_build_message_headers(self):
        email_cfg = _base_cfg("http://x")["email"]
        msg = m.build_message(email_cfg, "Konu", "Gövde")
        self.assertEqual(msg["Subject"], "Konu")
        self.assertIn("t@example.com", msg["To"])
        self.assertEqual(msg["From"], "t@example.com")


if __name__ == "__main__":
    unittest.main(verbosity=2)
