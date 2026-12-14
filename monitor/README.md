# Cita PrevIA — Slot Monitörü (notification-only)

Slot **açılınca e-posta ile uyarır**. Rezervasyonu **siz** yaparsınız
(takvim + CAPTCHA + onay insana aittir). CAPTCHA çözmez, otomatik rezervasyon
yapmaz, siteyi bunaltmaz (aralık asla 60 sn'nin altına düşmez, hatalarda
geri çekilir).

Bağımlılık yoktur: yalnızca Python 3 standart kütüphanesi.

## Kurulum (5 adım)

### 1) Dosyaları hazırlayın

```bash
cd monitor
cp config.example.json config.json
```

### 2) Gerçek kontrol isteğini yakalayın (tarayıcınızda, 2–3 dakika)

1. Chrome'da resmi siteye girin (`sede.administracionespublicas.gob.es`) ve
   **erişim kontrolünün olduğu adıma** kadar ilerleyin (provincia → ofis →
   trámite → belge → *Solicitar Cita*).
2. `F12` → **Network** sekmesi açıkken *Solicitar Cita*'ya basın.
3. Açılan isteği bulun (adında `citar` / `disponibilidad` / `solicitud`
   geçen, genelde POST).
4. Üstüne sağ tık → **Copy → Copy as cURL** … yerine şu alanları `config.json`'a
   taşıyın:
   - `target.url` → isteğin adresi
   - `target.method` → `GET` / `POST`
   - `target.headers.Cookie` → oturum çerezleri (yalnızca sizde kalır)
   - `target.form` → gönderilen form alanları (payload)
5. `detect` alanına sitede **gördüğünüz net metinleri** yazın:
   - `unavailable_markers`: yok durumu (örn. `"no hay citas disponibles"`)
   - `available_markers`: var durumu (takvim/sonuç sayfasından kopyalayın)

> Bu adım bilerek sizin tarafınızda: canlı site CAPTCHA/oturum istediği için
> ben (veya herhangi bir bot) sizin yerinize o akışı gezemeyiz. Yakaladığınız
> **gerçek istek** sistemin çalışmasını sağlar.

### 3) Gmail uygulama şifresi

1. `myaccount.google.com` → **Güvenlik** → **İki adımlı doğrulama** →
   **Uygulama şifreleri**.
2. Yeni bir şifre üretin (örn. ad: `cita-monitor`).
3. 16 haneli şifreyi `config.json` → `email.password` alanına yazın.

> `config.json` **gitignore'dadır**: kişisel veri (NIE, ad, çerez, şifre)
> içerir. Hiçbir zaman commit etmeyin/paylaşmayın.

### 4) Test edin

```bash
python3 monitor.py --config config.json --test-email   # e-posta yolu
python3 monitor.py --config config.json --dry-run      # istek + tespit, e-postasız
python3 monitor.py --config config.json --once         # tek gerçek kontrol
```

### 5) Sürekli çalıştırın

```bash
python3 monitor.py --config config.json
```

Slot açıldığında: **`[Cita PrevIA] SLOT AÇILDI — hemen bak`** konulu e-posta
gelir → resmi siteyi açıp rezervasyonu kendiniz tamamlarsınız.

## Sınırlar (dürüst kapsam)

| Konu | Durum |
|---|---|
| CAPTCHA çözme / atlatma | ❌ Yapılmaz — CAPTCHA'yı insan çözer |
| Otomatik rezervasyon | ❌ Yapılmaz — onay size aittir |
| Frekans | ≥ 60 sn (otomatik), önerilen 120+ sn |
| Oturum çerezinin süresi dolar | Yeniden yakalayın (adım 2) |
| Site WAF/CAPTCHA sayfası döner | Durum "bilinmiyor" sayılır, **alarm çalınmaz** |
| Yanlış alarm | "Yok" işareti varsa önce "yok" sayılır (muhafazakâr) |

## Testler

```bash
cd monitor
python3 -m unittest test_monitor -v
```

Yerel mock sunucu + sahte e-posta göndericisiyle çalışır; gerçek ağ ve gerçek
e-posta gerektirmez. Kapsam: sınıflandırma, uyarı politikası (yalnızca
geçişte), yapılandırma doğrulama, frekans sınırı, uçtan uca akış.
