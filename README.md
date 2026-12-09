# CITA_PREVIA_EXTRANJER-A

İspanya cita previa (extranjería) akışını adım adım gösteren **test/demo paneli**.
Gerçek randevu oluşturmaz, resmi siteye veri göndermez, anti-bot atlatmaz ve
paylaşılan geçici numaralardan (sms24 vb.) otomatik doğrulama kodu çekmez.

## Akış (paneldeki adımlar)

Bu proje varsayılan olarak **demo/test panelidir**; sonraki adımları simüle eder. Gerçek işlemi başlatmak için il seçip **“Resmi randevu sitesini aç”** düğmesine basın. Seçilen il için `data.js` içinde tanımlı resmi portal yolu yeni sekmede açılır (Barcelona: `https://icp.administracionelectronica.gob.es/icpplustieb/citar?p=8&locale=es`). Portalda trámite'yi, formu ve kimlik bilgilerini kullanıcı kendisi seçip tamamlar; panel resmi siteye veri göndermez. Resmi sayfada alan adını kontrol edin.

1. **Provincia** (zorunlu) — il listesi ve il için resmi portal yolu.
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

## Çalıştırma

```bash
python3 -m http.server 8000 --bind 0.0.0.0
# tarayıcıda http://localhost:8000
```

veya herhangi bir statik sunucu. Bağımlılık yok (vanilla HTML/CSS/JS).

## Dosyalar

- `index.html` — adım kartları + yan durum paneli
- `app.js` — akış durumu, doğrulama, retry, simüle SMS/e-posta
- `data.js` — il/ofis/trámite verileri (snippet'lerden; Barcelona ofis listesi demo verisidir,
  diğer illerde `Cualquier oficina` kullanılır)
- `styles.css`

## Sınırlar / notlar

- Demo ofis listesi yalnızca Barcelona için doludur; diğer iller için veri genişletilebilir.
- Slot tarihleri ve doğrulama kodu yerelde üretilen simülasyonlardır.
- Gerçek kullanımda resmi sitenin şartlarına uyulur; sık otomatik retry ve
  bot koruması atlatma yapılmaz, nihai onay kullanıcıdan alınır.
