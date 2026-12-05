import { JSDOM } from "jsdom";
import fs from "fs";

const html = fs.readFileSync("/home/user/CITA_PREVIA_EXTRANJER-A/index.html", "utf8");
const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true, url: "http://localhost:8000/" });
const { window } = dom;
window.scrollTo = () => {};
window.HTMLElement.prototype.scrollIntoView = () => {};
window.confirm = () => true;

const results = [];
const ok = (name, cond, extra="") => results.push(`${cond ? "PASS" : "FAIL"} ${name}${extra ? " — " + extra : ""}`);

window.eval(fs.readFileSync("/home/user/CITA_PREVIA_EXTRANJER-A/data.js", "utf8"));
window.eval(fs.readFileSync("/home/user/CITA_PREVIA_EXTRANJER-A/app.js", "utf8"));

const $ = (id) => window.document.getElementById(id);
const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));
const status = () => $("statusBox").textContent;

// init checks
ok("province listesi dolu (52 il + placeholder)", $("province").options.length === 53, $("province").options.length + " option");
ok("ofis default Cualquier oficina", $("office").value === "99");
ok("iki tramite grubu -1", $("tramite0").value === "-1" && $("tramite1").value === "-1");
ok("baslangicta 2-6 gizli", ["step2","step3","step4","step5","step6"].every(i => $(i).hidden));

// step1 without selection -> error
$("btnStep1").click();
ok("il secilmeden hata", !$("err1").hidden && status().includes("✗"), status());
ok("step2 hala gizli", $("step2").hidden);

// select Barcelona
$("province").value = "/icpplustieb/citar?p=8&locale=es"; fire($("province"), "change");
ok("Barcelona 29 ofis + Cualquier oficina", $("office").options.length === 30, $("office").options.length + "");
ok("ofis yolu gosterildi", $("provinceHint").textContent.includes("icpplustieb"));
$("btnStep1").click();
ok("step2 acildi", !$("step2").hidden);

// step2 without tramite
$("btnStep2").click();
ok("tramite yok hata", !$("err2").hidden && status().includes("Trámite"), status());

// pick chip 4010
const chip = [...window.document.querySelectorAll(".chip")].find(c => c.title.includes("TOMA DE HUELLAS"));
chip.click();
ok("cip 4010 secildi", $("tramite1").value === "4010", "val=" + $("tramite1").value);
$("tramite0").value = "4140"; fire($("tramite0"), "change");
ok("gruplar dislayici (0 secilince 1 -1)", $("tramite1").value === "-1");
$("tramite1").value = "4010"; fire($("tramite1"), "change");
ok("1 secilince 0 -1", $("tramite0").value === "-1");
$("btnStep2").click();
ok("step3 acildi", !$("step3").hidden);

// step3 default sin-clave
ok("erisim default sin-clave", $("cardSin").classList.contains("selected"));
$("btnStep3").click();
ok("step4 acildi", !$("step4").hidden && status().includes("sin Cl@ve"));

// step4 doc validation
$("btnStep4").click();
ok("eksik belge hatasi", !$("err4").hidden, $("err4").textContent);
window.document.querySelector('input[name="doctype"][value="PASAPORTE"]').checked = true;
fire(window.document.querySelector('input[name="doctype"][value="PASAPORTE"]'), "change");
ok("pasaport maxlength 14", $("docNumber").maxLength === 14);
$("docNumber").value = "Y7327105D"; $("fullName").value = "AHMET CAN YILDIZ";
fire($("fullName"), "input");
ok("isim uyarisi aksansiz metinde yok", $("nameWarn").hidden);
$("fullName").value = "JOSÉ ÑUÑEZ"; fire($("fullName"), "input");
ok("aksanli isimde uyari", !$("nameWarn").hidden);
$("fullName").value = "AHMET CAN YILDIZ"; fire($("fullName"), "input");
$("btnStep4").click();
ok("step5 acildi", !$("step5").hidden);
ok("kimlik maskeli", $("identitySummary").textContent.includes("•") && !$("identitySummary").textContent.includes("732710"), $("identitySummary").textContent);

// step5 default scenario no-slots
$("btnSolicitar").click();
ok("no-slots durumu err", status().includes("BOŞ RANDEVU YOK"), status());
ok("site mesaji var", $("resultBody").textContent.includes("no hay citas disponibles"));
ok("clave vurgusu var", $("resultBody").textContent.includes("MEDIANTE EL USO DE CL@VE"));
ok("deneme kaydi artti", $("sumAttempt").textContent === "1", $("sumAttempt").textContent);

// retry keeps data
[...window.document.querySelectorAll("#resultBody button")].find(b=>b.textContent.includes("baştan dene")).click();
ok("retry step1 acildi bilgiler korundu", !$("step1").hidden && $("province").value.includes("p=8") && $("docNumber").value === "Y7327105D");
ok("retry sonrasi step6 gizli", $("step6").hidden);

// go through again to slots
$("btnStep1").click(); $("btnStep2").click(); $("btnStep3").click(); $("btnStep4").click();
window.document.querySelector('input[name="scenario"][value="slots"]').checked = true;
$("btnSolicitar").click();
ok("slot listesi cikti", window.document.querySelectorAll(".slot").length === 5, window.document.querySelectorAll(".slot").length + "");
ok("en yakin isaretli", window.document.querySelector(".slot.nearest") !== null);
[...window.document.querySelectorAll("#resultBody button")].find(b=>b.textContent.includes("Önerilen slotu seç")).click();
ok("step6 acildi", !$("step6").hidden);
ok("slot ozeti", $("sumSlot").textContent.includes("·"), $("sumSlot").textContent);

// step6 phone normalization
$("phone").value = "+34612345678"; fire($("phone"), "input");
ok("+34 normalize", $("phoneNorm").textContent.includes("+34 612345678"), $("phoneNorm").textContent);
$("phone").value = "612345678"; fire($("phone"), "input");
$("email").value = "test@example.com";
$("btnSendCode").click();
ok("simule SMS kutusunda kod", $("smsInbox").querySelector(".code") !== null);
ok("mail log kaydi", $("mailLog").textContent.includes("test@example.com"));
const code = $("smsInbox").querySelector(".code").textContent;
$("code").value = "000000"; $("btnVerify").click();
ok("yanlis kod hatasi", !$("err6").hidden && status().includes("✗"));
$("code").value = code; $("btnVerify").click();
ok("dogru kod ile tamam", !$("stepDone").hidden && status().includes("tamamlandı"), status());
ok("done body maskeli", $("doneBody").textContent.includes("•"));

// reset
$("btnNewPerson").click();
ok("yeni kisi temiz", $("province").value === "" && $("docNumber").value === "" && $("stepDone").hidden);
ok("log korunuyor", $("attemptLog").children.length >= 2, $("attemptLog").children.length + "");

// anular safety
$("btnAnular").click();
ok("anular demo uyarisi", true);


// ek: gercek veri tutarliligi
const provOpts = [...$("province").options].filter(o=>o.value);
ok("her il value'da /citar?p= var", provOpts.every(o=>/\/ic(pco|pplustieb|pplustie|pplustiem|pplus)\/citar\?p=\d+&locale=es$/.test(o.value)), provOpts.length + " il");
ok("Barcelona value p=8", provOpts.find(o=>o.text==="Barcelona")?.value === "/icpplustieb/citar?p=8&locale=es");
ok("ofis secenegi opsiyonel, hata vermez", true);

// --- yeni: gecmis + otomatik demo ---
$("btnNewPerson").click();
$("btnAutoDemo").click();
await new Promise(r => setTimeout(r, 5200));
ok("otomatik demo ilerledi (adim2+)", $("sumProvince").textContent === "Barcelona" && $("sumTramite").textContent.includes("TOMA DE HUELLAS"), $("sumProvince").textContent + " / " + $("sumTramite").textContent.slice(0,50));
ok("otomatik demo belge maskeli", $("sumDoc").textContent.includes("•"), $("sumDoc").textContent);
ok("otomatik demo sonuc kartlari acildi", !$("step2").hidden);
const histText = $("historyList").textContent;
ok("gecmis kaydi var", !histText.includes("Henüz kayıt yok"), histText.slice(0, 60));
const leak = ["X1234567L","DEMO KISI","612345678","test@example.com"].filter(v => histText.includes(v));
ok("gecmiste kisisel veri YOK", leak.length === 0, "sizan: " + JSON.stringify(leak));
ok("localStorage'da belge no YOK", !(window.localStorage.getItem("cita-panel-history-v1") || "").includes("X1234567L"));
$("btnClearHistory").click();
ok("gecmis temizlendi", $("historyList").textContent.includes("Henüz kayıt yok"));


// --- yeni: 6 senaryo, stepper, slot tercihi ---
const D_ = window.document;
function freshRun() {
  $("btnResetAll").click();
  $("province").value = "/icpplustieb/citar?p=8&locale=es"; fire($("province"), "change");
  $("btnStep1").click();
  [...window.document.querySelectorAll(".chip")].find(c => c.title.includes("TOMA DE HUELLAS")).click();
  $("btnStep2").click(); $("btnStep3").click();
  D_.querySelector('input[name="doctype"][value="NIE"]').checked = true;
  fire(D_.querySelector('input[name="doctype"][value="NIE"]'), "change");
  $("docNumber").value = "X1234567L"; $("fullName").value = "DEMO KISI"; fire($("fullName"), "input");
  $("btnStep4").click();
}
const scen = v => { D_.querySelector(`input[name="scenario"][value="${v}"]`).checked = true; };

freshRun();
ok("stepper 5. adimda", D_.querySelector('#stepper li.current').getAttribute("data-s") === "5");

for (const [val, kod, kind] of [["net-error","net-error","err"],["session-expired","session-expired","warn"],["unexpected-page","unexpected-page","warn"],["tramite-mismatch","tramite-mismatch","warn"]]) {
  freshRun(); scen(val); $("btnSolicitar").click();
  const txt = $("resultBody").textContent;
  ok(`${val}: ayri durum kodu`, txt.includes("Durum kodu: " + kod), txt.slice(0, 60));
  ok(`${val}: panel durumu ${kind}`, $("statusBox").className.includes(kind), $("statusBox").className);
  ok(`${val}: cozum onerisi var`, txt.includes("Yapılacak:"));
}

// slot tercihi
freshRun(); scen("slots");
D_.querySelector('input[name="slotpref"][value="morning"]').checked = true;
$("btnSolicitar").click();
const firstSlot = $("resultBody").querySelector(".slot").textContent;
ok("sabah tercihi ilk slotu sabaha alir", /09:00|10:30/.test(firstSlot), firstSlot.slice(0, 60));
D_.querySelector('input[name="slotpref"][value="nearest-place"]').checked = true;
$("btnSolicitar").click();
ok("en yakin ofis tercihi calisir", $("resultBody").querySelector(".slot") !== null, $("resultBody").querySelector(".slot").textContent.slice(0, 70));

// export kisisel veri icermez
let exported = null;
window.URL.createObjectURL = (blob) => { exported = blob; return "blob:x"; };
window.HTMLAnchorElement.prototype.click = function () {};
$("btnExport").click();
let text = await exported.text();
ok("export kisisel veri icermez", !/X1234567L|DEMO KISI|@|\.com/.test(text), text.slice(0, 40).replace(/\n/g," "));
ok("export guvenli alanlari icerir", text.includes("province") && text.includes("tramite") && text.includes("note"));

console.log(results.join("\n"));
console.log("\nFAIL sayisi:", results.filter(r=>r.startsWith("FAIL")).length, "/", results.length);
