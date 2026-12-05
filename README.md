# CITA_PREVIA_EXTRANJER-A

İspanya cita previa (extranjería) akışını adım adım gösteren **test/demo paneli**.
Gerçek randevu oluşturmaz, resmi siteye veri göndermez, anti-bot atlatmaz ve
paylaşılan geçici numaralardan (sms24 vb.) otomatik doğrulama kodu çekmez.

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
6. **İletişim + kod** (opsiyonel, ayrı) — kendi e-posta/telefonun; kod yerelde
   simüle edilir ve manuel girilir. Paylaşılan numara kullanılmaz.

## Özellikler (güncel)

- **▶ Otomatik demo oynat** — akışı kendisi oynatır (Barcelona → 4010 → sin Cl@ve → N.I.E. → sonuç)
- **Doğrulama şeridi** — hangi adımın resmi sitede doğrulandığı, hangisinin canlı oturum gerektirdiği
- **Geçmiş** — yalnızca güvenli alanlar (il, ofis, trámite, erişim, sonuç); belge no/ad/telefon/e-posta asla kaydedilmez (testle doğrulanır)
- **Yan panel** — ayrı durumlar: hazır / hata / uyarı / negatif sonuç / tamam
- **Adım göstergesi** — 1…6, hangi adımda olduğun ve tamamlananlar
- **6 ayrı sonuç durumu** — `sin-citas-sin-clave`, `slots`, `net-error`, `session-expired`, `unexpected-page`, `tramite-mismatch`; her biri kendi başlığı, açıklaması, yapılacaklar listesi ve durum koduyla
- **Slot tercihi** — en erken tarih+saat / sabah saatleri / en yakın ofis (yol süresi ile)
- **Durum dışa aktarma** — JSON indirir; kişisel veri içermez (testle doğrulanır)
- **Resmi sitede aç** — 1. adımı yeni sekmede açar (oturum senin tarayıcında)
- **Her şeyi sıfırla** — bilgi + geçmiş + deneme kaydı
- **68 otomatik test** (`npm test`)

## Çalıştırma

**En kolay:** `cita-panel.html` dosyasını indirip çift tıkla — tek dosya, sunucu gerekmez.

Sunucu ile:
```bash
python3 -m http.server 8000 --bind 0.0.0.0
# tarayıcıda http://localhost:8000
```

npm script'leri:
```bash
npm run build   # index.html + css + js -> tek dosya cita-panel.html
npm run test    # jsdom ile 68 akış kontrolü (node_modules gerekir: npm install)
npm run check   # sözdizimi + test + tek dosya derleme
npm run serve   # statik sunucu
```

Uygulama kodu bağımlılıksız (vanilla HTML/CSS/JS); jsdom yalnızca testler için.

## Dosyalar

- `index.html` — adım kartları + yan durum paneli
- `app.js` — akış durumu, doğrulama, retry, simüle SMS/e-posta
- `data.js` — il/ofis/trámite verileri (snippet'lerden; Barcelona ofis listesi demo verisidir,
  diğer illerde `Cualquier oficina` kullanılır)
- `styles.css`
- `cita-panel.html` — yukarıdakilerin tek dosyaya gömülmüş hali (paylaşım için)
- `build.mjs` — tek dosya üretir
- `tests/flow.test.mjs` — jsdom ile uçtan uca akış testi (68 kontrol)

## Sınırlar / notlar

- Demo ofis listesi yalnızca Barcelona için doludur; diğer iller için veri genişletilebilir.
- Slot tarihleri ve doğrulama kodu yerelde üretilen simülasyonlardır.
- Gerçek kullanımda resmi sitenin şartlarına uyulur; sık otomatik retry ve
  bot koruması atlatma yapılmaz, nihai onay kullanıcıdan alınır.
