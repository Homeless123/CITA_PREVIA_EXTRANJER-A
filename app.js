/* Test paneli mantigi — DEMO: resmi siteye istek gondermez, gercek randevu olusturmaz. */
(function () {
  "use strict";
  var D = window.APP_DATA;
  var $ = function (id) { return document.getElementById(id); };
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
    if (typeof stopAuto === "function") stopAuto();
    ["step2","step3","step4","step5","stepResult","step6","stepDone"].forEach(function (i) { $(i).hidden = true; });
    if (!keepInfo) {
      $("province").value = ""; $("docNumber").value = ""; $("fullName").value = "";
      $("email").value = ""; $("phone").value = ""; $("code").value = "";
      state.tramite = null; state.slot = null; state.code = null;
      tramiteSel(0).value = "-1"; tramiteSel(1).value = "-1";
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    summary();
  }
  function go(id) { $(id).hidden = false; $(id).scrollIntoView({ behavior: "smooth", block: "start" }); }


  /* --- Gecmis: yalnizca guvenli alanlar, kisisel veri yok --- */
  var HISTORY_KEY = "cita-panel-history-v1";
  function loadHistory() { try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch (e) { return []; } }
  function renderHistory() {
    var list = $("historyList"); if (!list) return;
    var rows = loadHistory(); list.textContent = "";
    if (!rows.length) { list.appendChild(el("li", "Henüz kayıt yok.")); return; }
    rows.slice(0, 8).forEach(function (r) {
      list.appendChild(el("li", r.when + " · " + r.province + " · " + r.tramite + " · " + r.access + " · " + r.result));
    });
  }
  function pushHistory(result) {
    try {
      var rows = loadHistory();
      rows.unshift({
        when: new Date().toLocaleString("tr-TR"),
        province: $("province").selectedOptions[0] ? $("province").selectedOptions[0].textContent : "—",
        office: $("office").selectedOptions[0] ? $("office").selectedOptions[0].textContent : "—",
        tramite: state.tramite ? state.tramite.value + " " + state.tramite.label.slice(0, 28) : "—",
        access: state.access, result: result
      });
      localStorage.setItem(HISTORY_KEY, JSON.stringify(rows.slice(0, 20)));
    } catch (e) {}
    renderHistory();
  }

  /* --- Otomatik demo: akisi kendisi oynatir (test/demo kolayligi) --- */
  var autoTimer = null;
  function autoStep(fn, delay) { autoTimer = setTimeout(fn, delay); }
  function stopAuto() { if (autoTimer) clearTimeout(autoTimer); document.body.classList.remove("autodemo-on"); }
  function runAutoDemo() {
    stopAuto();
    document.body.classList.add("autodemo-on");
    resetToStep1(false);
    setStatus("info", "▶ Otomatik demo başlıyor: Barcelona → TOMA DE HUELLAS → sin Cl@ve → N.I.E.");
    autoStep(function () {
      var p = $("province");
      var opt = Array.prototype.find.call(p.options, function (o) { return o.textContent === "Barcelona"; });
      p.value = opt.value; p.dispatchEvent(new Event("change", { bubbles: true }));
      $("btnStep1").click();
      setStatus("ok", "1/6 · Provincia = Barcelona");
    }, 400);
    autoStep(function () {
      var chip = Array.prototype.find.call(document.querySelectorAll(".chip"), function (c) { return c.title.indexOf("TOMA DE HUELLAS") !== -1; });
      if (chip) chip.click();
      $("btnStep2").click();
      setStatus("ok", "2/6 · Ofis: Cualquier oficina · Trámite 4010");
    }, 1200);
    autoStep(function () { $("btnStep3").click(); setStatus("ok", "3/6 · sin Cl@ve (öncelikli)"); }, 2000);
    autoStep(function () {
      document.querySelector('input[name="doctype"][value="NIE"]').checked = true;
      document.querySelector('input[name="doctype"][value="NIE"]').dispatchEvent(new Event("change", { bubbles: true }));
      $("docNumber").value = "X1234567L"; $("fullName").value = "DEMO KISI";
      $("fullName").dispatchEvent(new Event("input", { bubbles: true }));
      $("btnStep4").click();
      setStatus("ok", "4/6 · Belge: NIE X••••••L (demo verisi)");
    }, 2700);
    autoStep(function () {
      $("btnSolicitar").click();
      setStatus("err", "5/6 · Sonuç: boş randevu yok (sin Cl@ve) — negatif durum gösterildi");
    }, 3400);
    autoStep(function () {
      var b = Array.prototype.find.call(document.querySelectorAll("#resultBody button"), function (x) { return x.textContent.indexOf("En yakın slot") !== -1 || x.textContent.indexOf("baştan dene") !== -1; });
      setStatus("info", "6/6 · Otomatik demo bitti. Şimdi sen deneyebilirsin: sağdan senaryoyu değiştir veya 'Aynı bilgilerle baştan dene'.");
      stopAuto();
    }, 4200);
  }

  /* --- 1: il --- */
  /* provinces verisi [ad, yol] seklinde; select value=yol, text=ad olmali */
  fillSelect($("province"), D.provinces.map(function (p) { return [p[1], p[0]]; }), "Selecciona Provincia ...");
  $("province").addEventListener("change", function () {
    var v = this.value;
    $("provinceHint").textContent = v ? ("Gidilecek yol (demo): " + v) : "";
    var isBCN = v.indexOf("p=8&") !== -1;
    fillSelect($("office"), isBCN ? D.officesBarcelona : [["99", "Cualquier oficina"]]);
    $("officeHint").textContent = isBCN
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
  function showResult() {
    go("stepResult");
    var body = $("resultBody"); body.textContent = "";
    var scenario = document.querySelector('input[name="scenario"]:checked').value;
    var h = el("h2", state.access === "con-clave" ? "Cl@ve yolu (demo)" : "Paso 1 de 5 — Sonuç (simüle)");

    if (state.access === "con-clave") {
      body.appendChild(h);
      body.appendChild(el("p", "⚠️ Gerçek akışta burada Cl@ve / sertifika girişi yapılır. Demo: girişin tamamlandığını varsayıyoruz."));
      var b = el("button", "Cl@ve girişini tamamladım (simüle) → slotlara geç", "primary"); b.type = "button";
      b.addEventListener("click", function () { scenario = "slots"; renderSlots(body); });
      body.appendChild(b);
      setStatus("warn", "⚠️ con Cl@ve: dış giriş bekleniyor (demo simülasyonu).");
      return;
    }
    if (scenario === "no-slots") {
      body.appendChild(h);
      var msg = el("div", null, "site-msg");
      msg.appendChild(el("p", "En este momento no hay citas disponibles para la reserva sin cl@ve."));
      var strong = el("strong", "SÍ TIENEN A SU DISPOSICIÓN MEDIANTE EL USO DE CL@VE, CITAS DISPONIBLES PARA SU RESERVA.", "red");
      msg.appendChild(strong); body.appendChild(msg);
      setStatus("err", "✗ BOŞ RANDEVU YOK (sin Cl@ve). Site, Cl@ve yolunda boş olduğunu söylüyor.");
      logAttempt("sin-citas-sin-clave"); pushHistory("sin citas (sin Cl@ve)");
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
      return;
    }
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
    logAttempt("slot-bulundu: " + slots[0].text); pushHistory("slot bulundu");
  }
  $("btnSolicitar").addEventListener("click", showResult);
  $("btnAnular").addEventListener("click", function () {
    if (window.confirm("Anular Cita yıkıcıdır. Demo modunda hiçbir şey silinmez. Yine de görüntülemek istiyor musun?")) {
      setStatus("warn", "⚠️ Anular Cita seçildi (demo) — gerçekte iptal sayfasına giderdi. Hiçbir işlem yapılmadı.");
    }
  });
  $("btnRestart5").addEventListener("click", function () { resetToStep1(true); });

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
    if ($("notifySms").checked && phone.length !== 9) { showErr("err6", "✗ SMS için geçerli 9 haneli İspanya numarası gir (örn. 612345678) veya SMS'i kapat."); return; }
    if ($("notifyEmail").checked && email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { showErr("err6", "✗ E-posta biçimi hatalı."); return; }
    showErr("err6", "");
    state.code = String(Math.floor(100000 + Math.random() * 900000));
    if ($("notifySms").checked) {
      var sms = el("div", null, "sms");
      sms.appendChild(el("div", "SMS → +34 " + phone + " (simüle telefon kutusu)"));
      var cd = el("div", null, "code"); cd.textContent = state.code; sms.appendChild(cd);
      sms.appendChild(el("div", "Kodunu yukarıdaki alana yaz. Bu, sms24'teki paylaşılan numara değildir; tamamen yerelde üretilir."));
      pushInbox("smsInbox", sms);
    }
    if ($("notifyEmail").checked && email) {
      var m = el("div", null, "sms");
      m.appendChild(el("div", "E-posta → " + email + " (simüle)"));
      m.appendChild(el("div", "Randevu özeti ve doğrulama kodu gönderildi (demo)."));
      pushInbox("mailLog", m);
    }
    setStatus("info", "📩 Kod gönderildi (simüle). Simüle SMS kutusundan alıp Onayla'ya bas.");
  });
  function finish(withContact) {
    $("step6").hidden = true; go("stepDone");
    var b = $("doneBody"); b.textContent = "";
    b.appendChild(el("p", "Bu bir demo sonucudur; resmi randevu oluşturulmadı."));
    b.appendChild(el("p", "İl: " + $("province").selectedOptions[0].textContent + " · Trámite: " + (state.tramite ? state.tramite.label : "—")));
    b.appendChild(el("p", "Slot (en yakın): " + (state.slot ? state.slot.text : "—")));
    b.appendChild(el("p", "Belge: " + state.docType + " " + mask($("docNumber").value) + " · İletişim: " + (withContact ? "verildi (simüle gönderildi)" : "verilmedi")));
    setStatus("ok", "✓ Test akışı tamamlandı (demo).");
    logAttempt("test-tamamlandı"); pushHistory("test tamamlandı");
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

  $("btnAutoDemo").addEventListener("click", runAutoDemo);
  $("btnClearHistory").addEventListener("click", function () {
    try { localStorage.removeItem(HISTORY_KEY); } catch (e) {}
    renderHistory(); setStatus("info", "Geçmiş temizlendi (kişisel veri zaten hiç kaydedilmedi).");
  });
  renderHistory();
  applyDocType(); summary();
})();
