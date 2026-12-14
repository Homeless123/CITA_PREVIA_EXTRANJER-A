#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Cita PrevIA slot monitörü — notification-only (uyarı sistemi).

Ne yapar:
  Yakaladığınız kendi erişim-kontrol isteğinizi (kendi oturumunuz, kendi
  veriniz) düşük frekansta tekrarlar; durum "yok" → "var" olduğunda
  e-posta ile size haber verir.

Ne yapmaz (bilinçli olarak):
  * CAPTCHA çözmez / baypasse etmez.
  * Otomatik rezervasyon yapmaz — son adımı (takvim + CAPTCHA + onay) her zaman
    insan tamamlar.
  * Siteyi bunaltmaz: frekans 60 saniyenin altına düşürülemez, hatalarda
    geri çekilir (backoff).

Kullanım:
  python3 monitor.py --config config.json --once         tek kontrol
  python3 monitor.py --config config.json --dry-run      e-postasız deneme
  python3 monitor.py --config config.json --test-email   e-posta yolu testi
  python3 monitor.py --config config.json                sürekli izleme

Bağımlılık yoktur (yalnızca Python standart kütüphanesi).
"""

import argparse
import json
import logging
import random
import smtplib
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from email.mime.text import MIMEText
from email.utils import formatdate

# Sert alt sınır: erişim kontrolü istekleri arasındaki süre asla bundan kısa olamaz.
MIN_INTERVAL_SECONDS = 60
DEFAULT_INTERVAL_SECONDS = 120
MAX_BACKOFF_SECONDS = 900  # 15 dk

log = logging.getLogger("cita-monitor")


class ConfigError(ValueError):
    """config.json geçersiz."""


# --------------------------------------------------------------------------- #
# Yapılandırma
# --------------------------------------------------------------------------- #
def load_config(path):
    try:
        with open(path, encoding="utf-8") as fh:
            cfg = json.load(fh)
    except FileNotFoundError:
        raise ConfigError("%s bulunamadı. config.example.json'u kopyalayın: cp config.example.json config.json" % path)
    except json.JSONDecodeError as exc:
        raise ConfigError("config.json bozuk JSON: %s" % exc)

    target = cfg.get("target") or {}
    if not target.get("url"):
        raise ConfigError("target.url eksik — tarayıcıdan yakaladığınız gerçek isteğin adresi gerekli.")
    detect = cfg.get("detect") or {}
    if not (detect.get("unavailable_markers") or detect.get("available_markers")):
        raise ConfigError("detect.en az bir işaret (marker) gerekli: sitede 'yok' ve/veya 'var' mesajı.")
    email = cfg.get("email") or {}
    for key in ("smtp_host", "username", "password", "from", "to"):
        if not email.get(key):
            raise ConfigError("email.%s eksik (Gmail uygulama şifresiyle doldurun)." % key)
    if not isinstance(email.get("to"), list) or not email["to"]:
        raise ConfigError("email.to bir liste olmalı: [\"adres@gmail.com\"]")
    return cfg


def compute_interval(cfg):
    """İstek aralığı — MIN_INTERVAL'in altına asla inmez."""
    raw = int((cfg.get("poll") or {}).get("interval_seconds", DEFAULT_INTERVAL_SECONDS))
    if raw < MIN_INTERVAL_SECONDS:
        log.warning("interval_seconds=%d çok düşük; %d saniyeye düşürülüyor (siteyi bunaltmamak için).",
                    raw, MIN_INTERVAL_SECONDS)
        return MIN_INTERVAL_SECONDS
    return raw


def interval_with_jitter(interval):
    """Düzenli makine ritmi görünmemesi için ±%10 kaydırma."""
    return interval + random.uniform(-interval * 0.1, interval * 0.1)


def backoff_seconds(errors, cfg):
    max_bo = int((cfg.get("poll") or {}).get("max_backoff_seconds", MAX_BACKOFF_SECONDS))
    return min(MAX_BACKOFF_SECONDS if max_bo > MAX_BACKOFF_SECONDS else max_bo,
               MIN_INTERVAL_SECONDS * (2 ** min(errors, 8)))


# --------------------------------------------------------------------------- #
# Kontrol
# --------------------------------------------------------------------------- #
def classify(text, detect):
    """Yanıtı sınıflandırır: True = slot var, False = yok, None = bilinmiyor.

    Bilinmeyen durumda (CAPTCHA/WAF sayfası vb.) asla "var" varsayılmaz —
    yanlış alarm çalmak, alarm çalmamaktan kötüdür.
    """
    body = text or ""
    low = body.lower()
    for marker in detect.get("unavailable_markers") or []:
        if marker.lower() in low:
            return False
    for marker in detect.get("available_markers") or []:
        if marker.lower() in low:
            return True
    return None


def should_notify(prev_state, state):
    """Yalnızca 'yok/bilinmiyor → var' geçişinde uyar (sürekli spam yok)."""
    return state is True and prev_state is not True


def fetch_target(cfg):
    """Yakalanan isteği aynen tekrarlar (salt okunur kontrol)."""
    t = cfg["target"]
    method = (t.get("method") or "GET").upper()
    headers = dict(t.get("headers") or {})
    headers.setdefault("User-Agent", "Mozilla/5.0 (compatible; cita-monitor/1.0; personal-alert)")
    data = None
    if method in ("POST", "PUT", "PATCH"):
        if t.get("json") is not None:
            data = json.dumps(t["json"]).encode("utf-8")
            headers.setdefault("Content-Type", "application/json")
        elif t.get("form") is not None:
            data = urllib.parse.urlencode(t["form"]).encode("utf-8")
            headers.setdefault("Content-Type", "application/x-www-form-urlencoded")
    req = urllib.request.Request(t["url"], data=data, headers=headers, method=method)
    timeout = t.get("timeout_seconds", 20)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        charset = resp.headers.get_content_charset() or "utf-8"
        return resp.status, resp.read().decode(charset, errors="replace")


# --------------------------------------------------------------------------- #
# E-posta (Gmail SMTP — uygulama şifresi)
# --------------------------------------------------------------------------- #
def build_message(email_cfg, subject, body):
    msg = MIMEText(body, "plain", "utf-8")
    msg["Subject"] = subject
    msg["From"] = email_cfg["from"]
    msg["To"] = ", ".join(email_cfg["to"])
    msg["Date"] = formatdate(localtime=True)
    return msg


def send_email(email_cfg, subject, body):
    msg = build_message(email_cfg, subject, body)
    host = email_cfg["smtp_host"]
    port = int(email_cfg.get("smtp_port", 587))
    context = ssl.create_default_context()
    with smtplib.SMTP(host, port, timeout=30) as server:
        server.ehlo()
        server.starttls(context=context)
        server.ehlo()
        server.login(email_cfg["username"], email_cfg["password"])
        server.sendmail(email_cfg["from"], email_cfg["to"], msg.as_string())


def alert_body(cfg, status):
    t = cfg["target"]
    return (
        "Slot açıldı gibi görünüyor!\n\n"
        "Zaman: %s\nHedef: %s\nHTTP: %s\n\n"
        "Hemen kontrol edin ve rezervasyonu kendiniz tamamlayın "
        "(takvim + CAPTCHA + onay insana aittir; bu sistem otomatik rezervasyon yapmaz).\n"
        % (time.strftime("%Y-%m-%d %H:%M:%S"), t["url"], status)
    )


# --------------------------------------------------------------------------- #
# Ana döngü
# --------------------------------------------------------------------------- #
def run(cfg, fetcher=None, sender=None, sleeper=time.sleep, once=False,
        dry_run=False, max_checks=None):
    """İzleme döngüsü. Testler için fetcher/sender/sleeper enjekte edilebilir."""
    fetcher = fetcher or (lambda: fetch_target(cfg))
    sender = sender or (lambda subj, body: send_email(cfg["email"], subj, body))
    interval = compute_interval(cfg)
    email_cfg = cfg["email"]
    prefix = email_cfg.get("subject_prefix", "[Cita PrevIA]")

    prev_state = None
    errors = 0
    checks = 0
    while True:
        checks += 1
        try:
            status, body = fetcher()
            errors = 0
        except (urllib.error.URLError, urllib.error.HTTPError, OSError) as exc:
            errors += 1
            wait = backoff_seconds(errors, cfg)
            log.error("İstek başarısız (%d): %s — %ds sonra tekrar denenecek.", errors, exc, wait)
            if once:
                return None
            sleeper(wait)
            if max_checks and checks >= max_checks:
                return None
            continue

        state = classify(body, cfg.get("detect") or {})
        log.info("Kontrol #%d: HTTP %s → durum=%s", checks, status,
                 {True: "VAR (slot görünüyor)", False: "YOK", None: "BİLİNMİYOR (CAPTCHA/WAF olabilir)"}[state])
        if state is None:
            log.warning("Yanıtta tanıdık işaret yok — alarm çalınmadı (bilinmeyen durumda sessiz kal).")

        if should_notify(prev_state, state):
            subject = prefix + " SLOT AÇILDI — hemen bak"
            if dry_run:
                log.info("[dry-run] Uyarı gönderilecekti: %s", subject)
            else:
                sender(subject, alert_body(cfg, status))
                log.info("UYARI GÖNDERİLDİ → %s", ", ".join(email_cfg["to"]))
        prev_state = state

        if once:
            return state
        if max_checks and checks >= max_checks:
            return state
        sleeper(interval_with_jitter(interval))


def send_test_email(cfg):
    email_cfg = cfg["email"]
    subject = email_cfg.get("subject_prefix", "[Cita PrevIA]") + " TEST — monitör e-posta yolu çalışıyor"
    body = ("Bu bir test e-postasıdır.\n\n"
            "Gönderen monitör: cita-monitor (notification-only).\n"
            "Zaman: %s\n" % time.strftime("%Y-%m-%d %H:%M:%S"))
    send_email(email_cfg, subject, body)
    log.info("Test e-postası gönderildi → %s", ", ".join(email_cfg["to"]))


def main(argv=None):
    parser = argparse.ArgumentParser(description="Cita PrevIA slot monitörü (notification-only)")
    parser.add_argument("--config", default="config.json", help="config.json yolu (varsayılan: ./config.json)")
    parser.add_argument("--once", action="store_true", help="tek kontrol yap ve çık")
    parser.add_argument("--dry-run", action="store_true", help="e-posta gönderme, sadece logla")
    parser.add_argument("--test-email", action="store_true", help="test e-postası gönder ve çık")
    parser.add_argument("-v", "--verbose", action="store_true", help="ayrıntılı log")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.INFO,
                        format="%(asctime)s %(levelname)-7s %(message)s",
                        datefmt="%H:%M:%S", stream=sys.stdout)

    try:
        cfg = load_config(args.config)
    except ConfigError as exc:
        log.error("Yapılandırma hatası: %s", exc)
        return 2

    if args.test_email:
        try:
            send_test_email(cfg)
            return 0
        except Exception as exc:
            log.error("Test e-postası gönderilemedi: %s", exc)
            return 1

    log.info("Monitör başlıyor — hedef: %s", cfg["target"]["url"])
    log.info("Aralık: %ds (alt sınır %ds) · mod: %s",
             compute_interval(cfg), MIN_INTERVAL_SECONDS,
             "dry-run" if args.dry_run else "canlı")
    try:
        run(cfg, once=args.once, dry_run=args.dry_run)
    except KeyboardInterrupt:
        log.info("Durduruldu.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
