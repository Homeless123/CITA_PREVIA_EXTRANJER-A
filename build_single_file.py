#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Tüm varlıkları tek HTML dosyasına gömer.

Amaç: sunucu/link (örn. bozuk önizleme) çalışmadığında bile panelin
indirilip çift tıkla açılabilmesi (fallback).

Kullanım:  python3 build_single_file.py
Çıktı:     CitaPrevIA-tek-dosya.html  (repo kökünde)

Not: index.html / styles.css / data.js / app.js değişince yeniden çalıştırın
     ve çıktıyı commit'leyin.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "styles.css").read_text(encoding="utf-8")
    data_js = (ROOT / "data.js").read_text(encoding="utf-8")
    app_js = (ROOT / "app.js").read_text(encoding="utf-8")

    # Gömme sırasında çakışabilecek kapanış etiketlerini engelle
    for name, content in (("styles.css", css), ("data.js", data_js), ("app.js", app_js)):
        for tag in ("</style>", "</script>"):
            if tag in content:
                raise SystemExit("HATA: %s içinde %s var — gömme güvenli değil." % (name, tag))

    link_tag = '<link rel="stylesheet" href="styles.css">'
    data_tag = '<script src="data.js"></script>'
    app_tag = '<script src="app.js"></script>'
    for needed in (link_tag, data_tag, app_tag):
        if needed not in html:
            raise SystemExit("HATA: index.html içinde beklenen etiket bulunamadı: %s" % needed)

    html = html.replace(link_tag, "<style>\n" + css + "\n</style>")
    html = html.replace(data_tag, "<script>\n" + data_js + "\n</script>")
    html = html.replace(app_tag, "<script>\n" + app_js + "\n</script>")

    out = ROOT / "CitaPrevIA-tek-dosya.html"
    out.write_text(html, encoding="utf-8")
    print("Yazıldı: %s (%d bayt)" % (out.name, out.stat().st_size))


if __name__ == "__main__":
    main()
