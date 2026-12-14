/* Test paneli mantigi — DEMO: resmi siteye istek gondermez, gercek randevu olusturmaz. */
(function () {
  "use strict";
  var D = window.APP_DATA;
  var $ = function (id) { return document.getElementById(id); };
  if (!D || !D.provinces) {
    var boom = document.createElement("div");
    boom.className = "err";
    boom.textContent = "✗ data.js yüklenemedi (window.APP_DATA yok). index.html'de data.js, app.js'den ÖNCE yükleniyor mu kontrol et.";
    document.body.insertBefore(boom, document.body.firstChild);
    return;
  }
  var state = { attempt: 0, last: null, access: "sin-clave", docType: "DNI", tramite: null, slot: null, code: null };

  function el(tag, text, cls) { var n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; }
  function fillSelect(sel, rows, placeholder) {
    sel.textContent = "";
    if (placeholder) sel.appendChild(new Option(placeholder, ""));
    rows.forEach(function (r) { sel.appendChild(new Option(r[1], r[0])); });
  }
  function mask(v) { v = String(v || "").trim(); if (v.length <= 2) return "•".repeat(v.length); return v[0] + "•".repeat(Math.max(3, v.length - 2)) + v[v.length - 1]; }
  function setStatus(kind, text) { var b = $("statusBox"); b.className = "status " + kind; b.textContent = text; }
  function showErr(id, text) { var e = $(id); if (!text) { e.hidden = true; return; } e.textContent = text; e.hidden = false; }
  function summary() {
    $("sumProvince").textContent = $("province").selectedOptions[0] ? $("province").selectedOptions[0].textContent : "—";
    var off = $("office").selectedOptions[0]; $("sumOffice").textContent = off ? off.textContent : "—";
    $("sumTramite").textContent = state.tramite ? ("G" + state.tramite.group + " · " + state.tramite.label) : "—";
    $("sumAccess").textContent = state.access === "con-clave" ? "con Cl@ve" : "sin Cl@ve";
    var dn = $("docNumber").value.trim();
    $("sumDoc").textContent = dn ? (state.docType + " · " + mask(dn)) : "—";
    $("sumSlot").textContent = state.slot ? state.slot.text : "—";
    $("sumAttempt").textContent = String(state.attempt);
    $("sumLast").textContent = state.last || "—";
  }
  function logAttempt(text) {
    state.attempt++; state.last = new Date().toLocaleTimeString("tr-TR");
    var li = el("li", "#" + state.attempt + " · " + state.last + " · " + text);
    $("attemptLog").prepend(li); summary();
  }
  function tramiteSel(group) { return group === 0 ? $("tramite0") : $("tramite1"); }
  function currentTramite() {
    for (var g = 0; g < 2; g++) {
      var s = tramiteSel(g);
      if (s.value && s.value !== "-1") return { group: g, value: s.value, label: s.selectedOptions[0].textContent };
    }
    return null;
  }
  function setTramite(group, value) {
    tramiteSel(group).value = value;
    tramiteSel(1 - group).value = "-1"; // eliminarSeleccionOtrosGrupos(group)
    onTramiteChange(group);
  }
  function onTramiteChange(group) {
    var other = tramiteSel(1 - group);
    if (other.value !== "-1") other.value = "-1";
    state.tramite = currentTramite();
    $("tramiteMsg").textContent = state.tramite
      ? "Seçili: G" + state.tramite.group + " · " + state.tramite.label + " — bilgi mesajı yüklendi (simüle)."
      : "Trámite seçilmedi (-1).";
    summary();
  }
  function resetToStep1(keepInfo) {
    ["step2","step3","step4","step5","stepResult","step6","stepDone"].forEach(function (i) { $(i).hidden = true; });
    if (!keepInfo) {
      $("province").value = ""; $("docNumber").value = ""; $("fullName").value = "";
      $("email").value = ""; $("phone").value = ""; $("code").value = "";
      state.tramite = null; state.slot = null; state.code = null;
      tramiteSel(0).value = "-1"; tramiteSel(1).value = "-1";
      /* "Yeni kişi" gerçekten temizlesin: erişim, belge tipi ve test senaryosu da sıfırlanır. */
      state.access = "sin-clave";
      document.querySelector('input[name="access"][value="sin-clave"]').checked = true;
      $("cardSin").classList.add("selected"); $("cardCon").classList.remove("selected");
      document.querySelector('input[name="doctype"][value="DNI"]').checked = true;
      applyDocType();
      document.querySelector('input[name="scenario"][value="no-slots"]').checked = true;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    summary();
  }
  function go(id) { $(id).hidden = false; $(id).scrollIntoView({ behavior: "smooth", block: "start" }); }

  /* --- 1: il --- */
  /* fillSelect [value, label] bekler; iller [ad, yol] şeklinde — eşleştirmeyi burada yap.
     value artık gerçek yol (ör. /icpplustieb/citar?p=8&locale=es) → ipucu ve ofis mantığı doğru çalışır. */
  fillSelect($("province"), D.provinces.map(function (p) { return [p[1], p[0]]; }), "Selecciona Provincia ...");
  $("province").addEventListener("change", function () {
    var v = this.value;
    $("provinceHint").textContent = v ? ("Gidilecek yol (demo): " + v) : "";
    var row = null;
    for (var i = 0; i < D.provinces.length; i++) { if (D.provinces[i][1] === v) { row = D.provinces[i]; break; } }
    /* Ofis listesi seçimi artık data.js'deki açık işaret ile (row[2]) — URL'deki "p=8&" koklamak yok. */
    var officeKey = row && row[2];
    var offices = (officeKey && D[officeKey]) ? D[officeKey] : [["99", "Cualquier oficina"]];
    fillSelect($("office"), offices);
    $("officeHint").textContent = officeKey
      ? "Barcelona ofis listesi (demo veri). Ofis seçmesen de olur."
      : (v ? "Bu il için demo ofis listesi yok; 'Cualquier oficina' ile devam edilir." : "");
    summary();
  });
  $("btnStep1").addEventListener("click", function () {
    if (!$("province").value) { showErr("err1", "✗ İl seçilmedi. Önce provincia seç, sonra Aceptar'a bas."); setStatus("err", "✗ Hata: İl (provincia) seçilmedi."); return; }
    showErr("err1", ""); go("step2");
    setStatus("ok", "✓ 1. aşama tamam: " + $("province").selectedOptions[0].textContent);
  });

  /* --- 2: ofis + tramite --- */
  fillSelect($("office"), [["99", "Cualquier oficina"]]);
  D.tramiteGroups.forEach(function (g, gi) {
    fillSelect(tramiteSel(gi), [[ "-1", "Despliega para ver trámites disponibles en esta provincia"]].concat(g.options));
    tramiteSel(gi).value = "-1";
    tramiteSel(gi).addEventListener("change", function () { onTramiteChange(gi); });
  });
  var chipWrap = $("priorityChips");
  D.priorityTramiteValues.forEach(function (val) {
    D.tramiteGroups.forEach(function (g, gi) {
      g.options.forEach(function (o) {
        if (o[0] === val) {
          var b = el("button", o[1].length > 42 ? o[1].slice(0, 42) + "…" : o[1], "chip");
          b.type = "button"; b.title = o[1];
          b.addEventListener("click", function () { setTramite(gi, val); });
          chipWrap.appendChild(b);
        }
      });
    });
  });
  $("btnStep2").addEventListener("click", function () {
    state.tramite = currentTramite();
    if (!state.tramite) { showErr("err2", "✗ Trámite seçilmedi (-1). Ofis opsiyonel ama trámite zorunlu."); setStatus("err", "✗ Hata: Trámite seçilmedi (-1)."); return; }
    showErr("err2", ""); go("step3");
    setStatus("ok", "✓ 2. aşama tamam: " + state.tramite.label);
  });

  /* --- 3: erisim --- */
  document.querySelectorAll('input[name="access"]').forEach(function (r) {
    r.addEventListener("change", function () {
      state.access = this.value;
      $("cardSin").classList.toggle("selected", this.value === "sin-clave");
      $("cardCon").classList.toggle("selected", this.value === "con-clave");
      summary();
    });
  });
  $("btnStep3").addEventListener("click", function () {
    go("step4");
    setStatus(state.access === "con-clave" ? "warn" : "ok",
      state.access === "con-clave"
        ? "⚠️ con Cl@ve seçildi (demo): gerçekte dış giriş sayfasına gider, giriş kullanıcının kendisinindir."
        : "✓ sin Cl@ve ile devam (önceliğimiz).");
  });

  /* --- 4: belge --- */
  var DOC = {
    "NIE": { label: "N.I.E. numarası", max: 9, hint: "Örn. X1234567L biçimi (9 hane)" },
    "DNI": { label: "D.N.I. numarası", max: 9, hint: "8 rakam + harf (9 hane)" },
    "PASAPORTE": { label: "Pasaport numarası", max: 14, hint: "En fazla 14 hane" }
  };
  function applyDocType() {
    var t = document.querySelector('input[name="doctype"]:checked').value;
    state.docType = t;
    $("docLabel").textContent = DOC[t].label;
    $("docNumber").maxLength = DOC[t].max;
    /* Tip değişince eski uzun değer kırparak kalmasın (ör. PASAPORTE 14 → DNI 9). */
    if ($("docNumber").value.length > DOC[t].max) $("docNumber").value = $("docNumber").value.slice(0, DOC[t].max);
    $("docCheck").textContent = DOC[t].hint + " — aynı alan adı (txtIdCitado), kural tipe göre değişir.";
    summary();
  }
  document.querySelectorAll('input[name="doctype"]').forEach(function (r) { r.addEventListener("change", applyDocType); });
  $("fullName").addEventListener("input", function () {
    var v = this.value, w = $("nameWarn");
    if (v && !/^[A-Za-z ]+$/.test(v)) { w.hidden = false; w.textContent = "⚠️ Site deseni [a-zA-Z]* aksan/boşluk içermeyen metin ister; aksanlı isim uyarı verebilir. Sessizce düzeltmiyoruz — doğrulamayı siteye bırakıyoruz."; }
    else w.hidden = true;
    $("docCheck").textContent = v ? "comprobarDatos() çalıştı (simüle): isim alındı." : DOC[state.docType].hint;
  });
  $("btnStep4").addEventListener("click", function () {
    var dn = $("docNumber").value.trim().toUpperCase(), nm = $("fullName").value.trim();
    var need = state.docType === "PASAPORTE" ? 4 : 9;
    if (dn.length < need) { showErr("err4", "✗ Belge numarası eksik/kısa: " + state.docType + " için " + (state.docType === "PASAPORTE" ? "en az 4" : "9") + " hane bekleniyor."); setStatus("err", "✗ Hata: Belge numarası eksik."); return; }
    if (!nm) { showErr("err4", "✗ Ad Soyad boş olamaz."); setStatus("err", "✗ Hata: Ad Soyad girilmedi."); return; }
    showErr("err4", "");
    $("identitySummary").textContent = nm + " — " + state.docType + " " + mask(dn);
    go("step5"); summary();
    setStatus("ok", "✓ Kimlik doğrulandı (simüle): " + state.docType + " " + mask(dn));
  });

  /* --- 5: Solicitar Cita + sonuc --- */
  function nearestSlots() {
    var out = [], d = new Date(); d.setDate(d.getDate() + 1);
    var times = ["09:00", "10:30", "12:00"];
    while (out.length < 3) {
      if (d.getDay() !== 0 && d.getDay() !== 6) { out.push({ date: new Date(d), text: d.toLocaleDateString("es-ES", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }) + " · " + times[out.length % 3] }); }
      d.setDate(d.getDate() + 1);
    }
    return out;
  }
  function renderNoSlots(body, h) {
    body.appendChild(h);
    var msg = el("div", null, "site-msg");
    msg.appendChild(el("p", "En este momento no hay citas disponibles para la reserva sin cl@ve."));
    var strong = el("strong", "SÍ TIENEN A SU DISPOSICIÓN MEDIANTE EL USO DE CL@VE, CITAS DISPONIBLES PARA SU RESERVA.", "red");
    msg.appendChild(strong); body.appendChild(msg);
    setStatus("err", "✗ BOŞ RANDEVU YOK (sin Cl@ve). Site, Cl@ve yolunda boş olduğunu söylüyor.");
    logAttempt("sin-citas-sin-clave");
    var row = el("div", null, "row");
    var retry = el("button", "↻ Aynı bilgilerle baştan dene", "primary"); retry.type = "button";
    retry.addEventListener("click", function () { resetToStep1(true); setStatus("info", "↻ Deneme #" + (state.attempt + 1) + " için bilgiler korundu, 1. adıma döndün. (Gerçekte sık retry yapma; site hızı sınırlar.)"); });
    var sw = el("button", "Cl@ve ile dene (manuel giriş)", "secondary"); sw.type = "button";
    sw.addEventListener("click", function () {
      document.querySelector('input[value="con-clave"]').checked = true;
      document.querySelector('input[value="con-clave"]').dispatchEvent(new Event("change", { bubbles: true }));
      resetToStep1(true); setStatus("warn", "⚠️ Erişim con Cl@ve olarak değiştirildi; bilgiler korundu, baştan dene.");
    });
    row.appendChild(retry); row.appendChild(sw); body.appendChild(row);
  }
  function showResult() {
    go("stepResult");
    var body = $("resultBody"); body.textContent = "";
    var scenario = document.querySelector('input[name="scenario"]:checked').value;
    var h = el("h2", state.access === "con-clave" ? "Cl@ve yolu (demo)" : "Paso 1 de 5 — Sonuç (simüle)");

    if (state.access === "con-clave") {
      body.appendChild(h);
      body.appendChild(el("p", "⚠️ Gerçek akışta burada Cl@ve / sertifika girişi yapılır. Demo: girişin tamamlandığını varsayıyoruz."));
      body.appendChild(el("p", "Sonuç, yan paneldeki test senaryosu seçimine göre gösterilecek."));
      var b = el("button", "Cl@ve girişini tamamladım (simüle) → sonucu göster", "primary"); b.type = "button";
      b.addEventListener("click", function () {
        /* Senaryo radio'su tıklama anında okunur — con-clave yolu da "Boş yok" senaryosunu uygular. */
        var sc = document.querySelector('input[name="scenario"]:checked').value;
        if (sc === "no-slots") renderNoSlots(body, h); else renderSlots(body);
      });
      body.appendChild(b);
      setStatus("warn", "⚠️ con Cl@ve: dış giriş bekleniyor (demo simülasyonu).");
      return;
    }
    if (scenario === "no-slots") { renderNoSlots(body, h); return; }
    renderSlots(body);
  }
  function renderSlots(body) {
    body.textContent = "";
    body.appendChild(el("h2", "Paso 2 de 5 — En yakın slot (simüle)"));
    var slots = nearestSlots(), list = el("div", null, "slot-list");
    slots.forEach(function (s, i) {
      var d = el("div", (i === 0 ? "⭐ En yakın: " : "") + s.text, "slot" + (i === 0 ? " nearest" : ""));
      list.appendChild(d);
    });
    body.appendChild(list);
    var pick = el("button", "En yakın slotu seç ve devam et", "primary"); pick.type = "button";
    pick.addEventListener("click", function () {
      state.slot = slots[0]; summary(); go("step6");
      setStatus("ok", "✓ Slot seçildi (en yakın): " + state.slot.text);
    });
    body.appendChild(pick);
    setStatus("ok", "✓ Slotlar bulundu (simüle). En yakın otomatik seçili.");
    logAttempt("slot-bulundu: " + slots[0].text);
  }
  $("btnSolicitar").addEventListener("click", showResult);
  $("btnAnular").addEventListener("click", function () {
    if (window.confirm("Anular Cita yıkıcıdır. Demo modunda hiçbir şey silinmez. Yine de görüntülemek istiyor musun?")) {
      setStatus("warn", "⚠️ Anular Cita seçildi (demo) — gerçekte iptal sayfasına giderdi. Hiçbir işlem yapılmadı.");
    }
  });
  $("btnRestart5").addEventListener("click", function () { resetToStep1(true); });

  /* --- 5b: GERÇEK MOD — resmi siteye ön-seçili açılış.
     Panel rezervasyon YAPMAZ; seçimleri insanın tamamlaması için gerçek sayfayı yeni sekmede açar. */
  $("btnRealSite").addEventListener("click", function () {
    var path = $("province").value; /* value = gerçek yol, ör. /icpplustieb/citar?p=8&locale=es */
    if (!path) { setStatus("err", "✗ Önce 1. adımdan il (provincia) seç."); return; }
    var url = (D.siteBase || "https://sede.administracionespublicas.gob.es") + path;
    var officeTxt = $("office").selectedOptions[0] ? $("office").selectedOptions[0].textContent : "Cualquier oficina";
    var lines = [
      "Gerçek resmi site yeni sekmede açılıyor:",
      url,
      "",
      "Sitede sırayla bunları seç (paneldeki seçimlerin):",
      "• Ofis: " + officeTxt,
      "• Trámite: " + (state.tramite ? state.tramite.label + " (kod " + state.tramite.value + ")" : "—"),
      "• Belge: " + state.docType + " · Erişim: " + (state.access === "con-clave" ? "con Cl@ve" : "sin Cl@ve"),
      "",
      "Son adımlar (takvim + CAPTCHA + onay) sende: bu panel otomatik rezervasyon yapmaz."
    ];
    var box = $("realChecklist");
    box.hidden = false;
    box.textContent = lines.join("\n");
    window.open(url, "_blank", "noopener");
    setStatus("warn", "🌐 GERÇEK MOD: resmi site yeni sekmede açıldı — ön-seçim kontrol listesi kartın altında.");
    logAttempt("gercek-site-acildi");
  });

  /* --- 6: iletisim + kod --- */
  function normPhone(v) {
    var p = v.replace(/[^\d+]/g, "");
    if (p.indexOf("+34") === 0) p = p.slice(3);
    if (p.indexOf("34") === 0 && p.length === 11) p = p.slice(2);
    return p;
  }
  $("phone").addEventListener("input", function () {
    var p = normPhone(this.value);
    $("phoneNorm").textContent = p ? ("Normalize: +34 " + p + (p.length === 9 ? " ✓" : " (9 hane bekleniyor)")) : "";
  });
  function pushInbox(containerId, htmlNode) {
    var c = $(containerId); if (c.querySelector(".muted")) c.textContent = "";
    c.prepend(htmlNode);
  }
  $("btnSendCode").addEventListener("click", function () {
    var phone = normPhone($("phone").value), email = $("email").value.trim();
    var smsOn = $("notifySms").checked, mailOn = $("notifyEmail").checked;
    if (!smsOn && !mailOn) { showErr("err6", "✗ Hiçbir kanal açık değil: kodu nerede göreceğini seçmek için en az birini işaretle."); return; }
    if (smsOn && phone.length !== 9) { showErr("err6", "✗ SMS için geçerli 9 haneli İspanya numarası gir (örn. 612345678) veya SMS'i kapat."); return; }
    if (mailOn && !email) { showErr("err6", "✗ E-posta bildirimi açık ama e-posta alanı boş: adres gir veya işareti kaldır."); return; }
    if (mailOn && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { showErr("err6", "✗ E-posta biçimi hatalı."); return; }
    showErr("err6", "");
    state.code = String(Math.floor(100000 + Math.random() * 900000));
    if (smsOn) {
      var sms = el("div", null, "sms");
      sms.appendChild(el("div", "SMS → +34 " + phone + " (simüle telefon kutusu)"));
      var cd = el("div", null, "code"); cd.textContent = state.code; sms.appendChild(cd);
      sms.appendChild(el("div", "Kodunu yukarıdaki alana yaz. Bu, sms24'teki paylaşılan numara değildir; tamamen yerelde üretilir."));
      pushInbox("smsInbox", sms);
    }
    if (mailOn) {
      var m = el("div", null, "sms");
      m.appendChild(el("div", "E-posta → " + email + " (simüle)"));
      m.appendChild(el("div", "Randevu özeti ve doğrulama kodu:"));
      /* E-posta yolu da kodu göstersin — SMS kapalıysa akışın önü açılmasın. */
      var mc = el("div", null, "code"); mc.textContent = state.code; m.appendChild(mc);
      pushInbox("mailLog", m);
    }
    setStatus("info", "📩 Kod üretildi (simüle): " + state.code + " — " +
      (smsOn ? "simüle SMS kutusu" : "") + (smsOn && mailOn ? " + " : "") + (mailOn ? "simüle e-posta" : "") +
      " içinde. Onayla'ya bas.");
  });
  function finish(withContact) {
    $("step6").hidden = true; go("stepDone");
    var b = $("doneBody"); b.textContent = "";
    b.appendChild(el("p", "Bu bir demo sonucudur; resmi randevu oluşturulmadı."));
    b.appendChild(el("p", "İl: " + $("province").selectedOptions[0].textContent + " · Trámite: " + (state.tramite ? state.tramite.label : "—")));
    b.appendChild(el("p", "Slot (en yakın): " + (state.slot ? state.slot.text : "—")));
    b.appendChild(el("p", "Belge: " + state.docType + " " + mask($("docNumber").value) + " · İletişim: " + (withContact ? "verildi (simüle gönderildi)" : "verilmedi")));
    setStatus("ok", "✓ Test akışı tamamlandı (demo).");
    logAttempt("test-tamamlandı");
  }
  $("btnVerify").addEventListener("click", function () {
    if (!state.code) { showErr("err6", "✗ Önce 'Kodu gönder (simüle)'ye bas."); return; }
    if ($("code").value.trim() !== state.code) { showErr("err6", "✗ Kod yanlış. Simüle SMS kutusundaki kodu kontrol et."); setStatus("err", "✗ Hata: Doğrulama kodu yanlış."); return; }
    showErr("err6", ""); finish(true);
  });
  $("btnSkipContact").addEventListener("click", function () { finish(false); });
  $("btnNewPerson").addEventListener("click", function () {
    resetToStep1(false);
    $("smsInbox").innerHTML = ""; $("smsInbox").appendChild(el("p", "Henüz SMS yok.", "muted"));
    $("mailLog").innerHTML = ""; $("mailLog").appendChild(el("p", "Henüz e-posta yok.", "muted"));
    setStatus("idle", "Hazır. Yeni kişi için 1. adımdan başla (önceki bilgiler temizlendi).");
  });

  /* --- Yan panel: kayıt/hata dışa aktarımı (indirme seçeneği — test raporu için) --- */
  $("btnExportLog").addEventListener("click", function () {
    function errText(id) { var e = $(id); return e && !e.hidden ? e.textContent : ""; }
    var data = {
      exportedAt: new Date().toISOString(),
      panel: "Cita PrevIA test paneli",
      summary: {
        il: $("sumProvince").textContent, ofis: $("sumOffice").textContent,
        tramite: $("sumTramite").textContent, erisim: $("sumAccess").textContent,
        belge: $("sumDoc").textContent, slot: $("sumSlot").textContent,
        deneme: $("sumAttempt").textContent, sonDeneme: $("sumLast").textContent
      },
      status: { sinif: $("statusBox").className, metin: $("statusBox").textContent },
      hatalar: { err1: errText("err1"), err2: errText("err2"), err4: errText("err4"), err6: errText("err6") },
      denemeKaydi: Array.prototype.map.call($("attemptLog").children, function (li) { return li.textContent; })
    };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "cita-panel-kayit-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    setStatus("info", "📥 Kayıt indirildi: özet + hatalar + deneme kaydı (JSON).");
  });

  applyDocType(); summary();
})();
