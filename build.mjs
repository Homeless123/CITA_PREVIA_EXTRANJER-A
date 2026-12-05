/* index.html + data.js + app.js + styles.css -> tek dosya cita-panel.html
   (sunucu olmadan, dosyayi cift tiklayarak acmak icin) */
import fs from "fs";
let html = fs.readFileSync("index.html", "utf8");
const css = fs.readFileSync("styles.css", "utf8");
const data = fs.readFileSync("data.js", "utf8");
const app = fs.readFileSync("app.js", "utf8");
html = html.replace('<link rel="stylesheet" href="styles.css">', "<style>\n" + css + "\n</style>");
html = html.replace('<script src="data.js"></script>\n<script src="app.js"></script>',
  "<script>\n" + data + "\n</script>\n<script>\n" + app + "\n</script>");
fs.writeFileSync("cita-panel.html", html);
console.log("cita-panel.html yazildi:", (html.length/1024).toFixed(1) + " KB");
