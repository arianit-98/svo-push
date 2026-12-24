import fs from "fs";
import { createHash } from "crypto";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { DateTime } from "luxon";

const TZ = "Europe/Berlin";
const QUEUE_PATH = "./admin_queue.json";
const KEEP_DAYS = 7; // bereits fällige Einträge nach 7 Tagen aus der Queue entfernen
const MAX_LATE_MINUTES = 120; // wie ADMIN_MAX_DELAY_MINUTES in index.mjs

const TITLE = (process.env.TITLE || "").trim();
const BODY = (process.env.BODY || "").trim();
const SEND_AT = (process.env.SEND_AT || "").trim(); // "YYYY-MM-DDTHH:MM" oder "DD.MM.YYYY HH:MM" (Berlin) oder leer

const DEEPLINK = (process.env.DEEPLINK || "").trim(); // optional: Seite beim Antippen

// Eingeplante Nachricht ändern oder löschen (Reiter „Geplant“ auf admin-push.php, 24.12.2026). EINTRAG = Kürzel ihrer id,
// in admin-push.php (svoKuerzel) genauso gerechnet. Verschickt wird dabei nie etwas.
const AKTION = (process.env.AKTION || "").trim();
const EINTRAG = (process.env.EINTRAG || "").trim();
const kuerzel = (id) => createHash("sha256").update(id).digest("hex").slice(0, 24);
if (AKTION && !["aendern", "loeschen"].includes(AKTION)) {
  console.error(`Unbekannte Aktion "${AKTION}"`);
  process.exit(1);
}

if (!TITLE || !BODY) {
  console.error("Missing TITLE/BODY");
  process.exit(1);
}
// Nur eigene Seiten, wie isOwnSite() in der App und ziel() im Service Worker
if (DEEPLINK && !/^https:\/\/([a-z0-9-]+\.)*svohandball\.de\//.test(DEEPLINK)) {
  console.error(`Ungültiger Link "${DEEPLINK}". Erlaubt sind nur Adressen unter https://svohandball.de/`);
  process.exit(1);
}

// admin_queue.json wird nur hier geschrieben. Der Scheduler (index.mjs) liest sie nur und merkt
// sich Verschicktes in state.json – so kommen sich die beiden Workflows in Git nicht in die Quere.
function loadQueue() {
  if (!fs.existsSync(QUEUE_PATH)) {
    return { items: [] };
  }
  const q = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  q.items ||= [];
  return q;
}
function saveQueue(q) {
  fs.writeFileSync(QUEUE_PATH, JSON.stringify(q, null, 2));
}

function parseSendAt(s) {
  const formats = ["yyyy-LL-dd'T'HH:mm", "yyyy-LL-dd HH:mm", "dd.LL.yyyy HH:mm", "d.L.yyyy HH:mm"];
  for (const f of formats) {
    const dt = DateTime.fromFormat(s, f, { zone: TZ });
    if (dt.isValid) return dt;
  }
  // z.B. mit Sekunden oder Zeitzone: "2026-09-20T17:00:00", "2026-09-20T17:00+02:00"
  const iso = DateTime.fromISO(s, { zone: TZ });
  return iso.isValid ? iso : null;
}

async function sendNow() {
  if (!process.env.FIREBASE_SA_B64) {
    console.error("Missing FIREBASE_SA_B64");
    process.exit(1);
  }
  const serviceAccount = JSON.parse(
    Buffer.from(process.env.FIREBASE_SA_B64, "base64").toString("utf8")
  );

  if (!getApps().length) {
    initializeApp({ credential: cert(serviceAccount) });
  }

  // Send to "all" topic
  await getMessaging().send({
    topic: "all",
    notification: { title: TITLE, body: BODY },
    data: { kind: "admin", sentAt: DateTime.now().setZone(TZ).toISO(), ...(DEEPLINK ? { deeplink: DEEPLINK } : {}) },
    android: { notification: { tag: "admin-broadcast" } },
    apns: { headers: { "apns-collapse-id": "admin-broadcast" } },
    // Web-Push (iPhone): dieselbe Nachricht ersetzt sich, verschiedene bleiben nebeneinander stehen.
    // Kein fester Wert, weil der Service Worker beim Ersetzen nicht erneut meldet.
    webpush: { notification: { title: TITLE, body: BODY, tag: "admin-" + createHash("sha256").update(`${TITLE}\n${BODY}`).digest("hex").slice(0, 16) } }
  });

  console.log("✅ Admin push sent to topic=all");
}

function warteschlangeAendern() {
  const q = loadQueue();
  const i = q.items.findIndex((it) => kuerzel(it.id || "") === EINTRAG);
  if (i < 0) {
    console.error("Diese eingeplante Nachricht gibt es nicht (mehr).");
    process.exit(1);
  }
  const alt = q.items[i];
  const now = DateTime.now().setZone(TZ);
  if (DateTime.fromISO(alt.sendAt, { zone: TZ }) <= now) {
    console.error("Die Nachricht ist schon fällig und lässt sich nicht mehr ändern.");
    process.exit(1);
  }
  if (AKTION === "loeschen") {
    q.items.splice(i, 1);
    saveQueue(q);
    console.log(`✅ Gelöscht: ${alt.sendAt} "${alt.title}"`);
    return;
  }
  const dt = SEND_AT ? parseSendAt(SEND_AT) : null;
  if (!dt || dt <= now) {
    console.error(`Zeitpunkt "${SEND_AT}" ist ungültig oder schon vorbei – nichts geändert.`);
    process.exit(1);
  }
  const { deeplink, ...rest } = alt;
  const neu = { ...rest, id: `admin|${dt.toISO()}|${TITLE}|${BODY}`, sendAt: dt.toISO(), title: TITLE, body: BODY, ...(DEEPLINK ? { deeplink: DEEPLINK } : {}), changedAt: now.toISO() };
  if (q.items.some((it, k) => k !== i && it.id === neu.id)) {
    console.error("Genau diese Nachricht ist schon eingeplant – nichts geändert.");
    process.exit(1);
  }
  q.items[i] = neu;
  saveQueue(q);
  console.log(`✅ Geändert: ${dt.toFormat("dd.LL.yyyy HH:mm")} "${TITLE}"`);
}

(async () => {
  if (AKTION) {
    warteschlangeAendern();
    return;
  }
  if (!SEND_AT) {
    await sendNow();
    return;
  }

  // schedule mode: write into queue (scheduler will deliver)
  const dt = parseSendAt(SEND_AT);
  if (!dt) {
    console.error(`Ungültiger Zeitpunkt "${SEND_AT}". Erlaubt: 2026-09-20T17:00 oder 20.09.2026 17:00 (deutsche Zeit)`);
    process.exit(1);
  }

  // Schon vorbei (z.B. im Formular auf admin-push.php "in 1 Minute" gewählt und etwas gebraucht):
  // bis 2h sofort senden, älter ist sicher ein Tippfehler. Ein Fehler hier wäre auf admin-push.php
  // unsichtbar – die Seite meldet Erfolg, sobald GitHub den Workflow angenommen hat.
  const now = DateTime.now().setZone(TZ);
  const lateMinutes = now.diff(dt, "minutes").minutes;
  if (lateMinutes > MAX_LATE_MINUTES) {
    console.error(`Zeitpunkt ${dt.toFormat("dd.LL.yyyy HH:mm")} liegt mehr als 2 Stunden in der Vergangenheit. Für sofort das Feld leer lassen.`);
    process.exit(1);
  }
  if (lateMinutes > 0) {
    console.log(`Zeitpunkt ${dt.toFormat("dd.LL.yyyy HH:mm")} ist schon vorbei – wird sofort gesendet.`);
    await sendNow();
    return;
  }

  const q = loadQueue();

  // Alte, längst fällige Einträge aufräumen
  const cutoff = now.minus({ days: KEEP_DAYS });
  q.items = q.items.filter((it) => {
    const t = DateTime.fromISO(it.sendAt || "", { zone: TZ });
    return !t.isValid || t > cutoff;
  });

  const id = `admin|${dt.toISO()}|${TITLE}|${BODY}`;
  if (q.items.some((it) => it.id === id)) {
    console.log("Dieser Push ist bereits eingeplant:", dt.toISO());
    return;
  }

  q.items.push({
    id,
    sendAt: dt.toISO(),
    title: TITLE,
    body: BODY,
    topic: "all",
    ...(DEEPLINK ? { deeplink: DEEPLINK } : {}),
    createdAt: now.toISO()
  });

  saveQueue(q);
  console.log(`✅ Admin push queued for ${dt.toFormat("dd.LL.yyyy HH:mm")} (${dt.toISO()})`);
})();
