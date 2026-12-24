// Prüft Ändern und Löschen eingeplanter Admin-Pushes (admin_push_dispatch.mjs) in einem Temp-Ordner, ohne Firebase:
// node scripts/admin-queue-test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const skript = fileURLToPath(new URL("./admin_push_dispatch.mjs", import.meta.url));
const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "svo-queue-"));
const datei = path.join(ordner, "admin_queue.json");
const kuerzel = (id) => createHash("sha256").update(id).digest("hex").slice(0, 24);
const lauf = (env) => spawnSync(process.execPath, [skript], { cwd: ordner, encoding: "utf8", env: { ...process.env, FIREBASE_SA_B64: "", TITLE: "T", BODY: "B", SEND_AT: "", DEEPLINK: "", AKTION: "", EINTRAG: "", ...env } });
const lesen = () => JSON.parse(fs.readFileSync(datei, "utf8")).items;
const ok = (r) => assert.equal(r.status, 0, r.stderr);
const nein = (r, text) => { assert.equal(r.status, 1); assert.match(r.stderr, text); };

// Einplanen (wie bisher)
ok(lauf({ TITLE: "Eins 🔔", BODY: "Zeile 1\nZeile \"2\"", SEND_AT: "2099-01-07T18:00", DEEPLINK: "https://svohandball.de/app/" }));
ok(lauf({ TITLE: "Zwei", SEND_AT: "2099-01-08T18:00" }));
let q = lesen();
assert.equal(q.length, 2);
const eins = kuerzel(q[0].id), erstellt = q[0].createdAt;

// Ändern: Platz, Thema und Anlagezeit bleiben, der Link fällt weg, wenn keiner mitkommt
ok(lauf({ AKTION: "aendern", EINTRAG: eins, TITLE: "Eins neu", SEND_AT: "2099-07-01T09:30" }));
q = lesen();
assert.equal(q.length, 2);
assert.deepEqual([q[0].title, q[0].body, q[0].sendAt, q[0].topic, q[0].createdAt, "deeplink" in q[0]], ["Eins neu", "B", "2099-07-01T09:30:00.000+02:00", "all", erstellt, false]);
assert.equal(q[1].title, "Zwei");
nein(lauf({ AKTION: "aendern", EINTRAG: eins, SEND_AT: "2099-01-07T18:00" }), /nicht \(mehr\)/);
nein(lauf({ AKTION: "aendern", EINTRAG: kuerzel(q[0].id), SEND_AT: "2020-01-01T10:00" }), /vorbei/);
nein(lauf({ AKTION: "aendern", EINTRAG: kuerzel(q[0].id), SEND_AT: "" }), /ungültig/);
nein(lauf({ AKTION: "aendern", EINTRAG: kuerzel(q[0].id), TITLE: "Zwei", SEND_AT: "2099-01-08T18:00" }), /schon eingeplant/);
nein(lauf({ AKTION: "aendern", EINTRAG: kuerzel(q[0].id), SEND_AT: "2099-01-08T18:00", DEEPLINK: "https://evil.com/" }), /Ungültiger Link/);
nein(lauf({ AKTION: "quatsch", EINTRAG: eins }), /Unbekannte Aktion/);
assert.deepEqual(lesen(), q, "Fehler ändern nichts");

// Löschen
ok(lauf({ AKTION: "loeschen", EINTRAG: kuerzel(q[0].id) }));
assert.deepEqual(lesen().map((i) => i.title), ["Zwei"]);

// Schon fällig: weder ändern noch löschen
const alt = { id: "admin|alt", sendAt: "2020-01-01T10:00:00.000+01:00", title: "Alt", body: "B", topic: "all" };
fs.writeFileSync(datei, JSON.stringify({ items: [alt] }));
nein(lauf({ AKTION: "loeschen", EINTRAG: kuerzel(alt.id) }), /schon fällig/);
fs.rmSync(ordner, { recursive: true });
console.log("admin-queue-test: alles ok");
