# CITA_PREVIA_EXTRANJER-A

İspanya cita previa (extranjería) akışını adım adım gösteren **test/demo paneli**
+ **gerçek mod** (derin-link açılış ve notification-only slot monitörü).
Gerçek randevu otomatik oluşturmaz, resmi siteye veri otomatik göndermez,
anti-bot/CAPTCHA atlatmaz ve paylaşılan geçici numaralardan (sms24 vb.)
otomatik doğrulama kodu çekmez.

## Akış (paneldeki adımlar)

1. **Provincia** (zorunlu) — il listesi; bazı iller farklı yol öneki kullanır
   (örn. Barcelona `/icpplustieb/citar?p=8`, Madrid `/icpplustiem/…`).
2. **Oficina + Trámite** — ofis opsiyonel (varsayılan `99 = Cualquier oficina`);
   iki trámite grubu birbirini dışlar (`-1` = seçim yok). Sık kullanılanlar üstte.
3. **Erişim** — `sin Cl@ve` öncelikli, `con Cl@ve` ikincil (manuel dış giriş).
4. **Belge** — N.I.E. / D.N.I. / PASAPORTE; tipe göre alan isteniyor
   (`txtIdCitado` + ad soyad). Bilgiler yerelde kalır, panelde maskelenir.
5. **Solicitar Cita** — `enviar('solicitud')`. Sonuç simüle edilir:
   - `sin Cl@ve`'de boş yoksa site mesajı: *"no hay citas disponibles para la reserva sin cl@ve…"*
     → panelde negatif durum + aynı bilgilerle baştan deneme / Cl@ve'ye geçiş önerisi.
   - Slot varsa **en yakın** (en erken tarih + saat) seçilir.
   - **🌐 Gerçek mod:** *"Gerçek resmi siteyi aç (ön-seçili)"* düğmesi, seçimlerinizi
     (il/ofis/trámite/belge) kontrol listesiyle birlikte resmi siteyi **yeni sekmede**
     açar; takvim + CAPTCHA + onay adımı size aittir.
6. **İletişim + kod** (opsiyonel, ayrı) — kendi e-posta/telefonun; kod yerelde
   simüle edilir ve manuel girilir. Paylaşılan numara kullanılmaz.

## Çalıştırma

```bash
python3 -m http.server 8000 --bind 127.0.0.1
# tarayıcıda http://localhost:8000
```

veya herhangi bir statik sunucu. Bağımlılık yok (vanilla HTML/CSS/JS).

## Gerçek mod — slot monitörü (notification-only)

`monitor/` klasörü, slot **açılınca e-posta ile uyardan** bağımsız bir izleyicidir:

```bash
cd monitor
cp config.example.json config.json   # tarayıcıdan yakaladığınız gerçek isteği doldurun
python3 monitor.py --test-email      # e-posta yolu testi
python3 monitor.py                   # sürekli izleme (aralık ≥ 60 sn)
python3 -m unittest test_monitor -v  # 22 test, ağ/e-posta gerektirmez
```

Ayrıntılar: [`monitor/README.md`](monitor/README.md). Kapsam bilinçli olarak
sınırlıdır: CAPTCHA çözmez, otomatik rezervasyon yapmaz — son adımı insan yapar.

## Dosyalar

- `index.html` — adım kartları + yan durum paneli (+ gerçek mod düğmesi)
- `app.js` — akış durumu, doğrulama, retry, simüle SMS/e-posta, gerçek-mod açılışı
- `data.js` — il/ofis/trámite verileri + `siteBase` (resmi sitenin kök alanı)
  (snippet'lerden; Barcelona ofis listesi demo verisidir, diğer illerde
  `Cualquier oficina` kullanılır)
- `styles.css`
- `monitor/` — slot monitörü (Python, stdlib) + testleri + yapılandırma şablonu

## Sınırlar / notlar

- Demo ofis listesi yalnızca Barcelona için doludur; diğer iller için veri genişletilebilir.
- Slot tarihleri ve doğrulama kodu yerelde üretilen simülasyonlardır.
- Gerçek kullanımda resmi sitenin şartlarına uyulur; sık otomatik retry ve
  bot koruması atlatma yapılmaz, nihai onay kullanıcıdan alınır.
- `monitor/config.json` kişisel veri (NIE, çerez, uygulama şifresi) içerir;
  `.gitignore` altındadır, commit edilmez.
