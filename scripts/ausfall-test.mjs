// Test der Notlösung ohne Netz und ohne Firebase: node scripts/ausfall-test.mjs
import assert from "node:assert/strict";
import { DateTime } from "luxon";
import { gespeicherteSpiele, verschwundeneMarkieren } from "../ausfall.mjs";

const zone = "Europe/Berlin";
const now = DateTime.fromISO("2026-12-18T12:31", { zone });
const key = (uid) => Buffer.from(uid).toString("base64url");
const spiel = (teamKey, kickoff, mehr = {}) => ({ teamKey, kickoff, location: "Halle", summary: "A - B", homeAway: "away", opponent: "A", ...mehr });
const herren = { teamKey: "herren" }, ejugend = { teamKey: "e1jugend", spieltag: true };
const events = {
  [key("h4a|1")]: spiel("herren", "2026-12-20T15:00:00.000+01:00"),
  [key("h4a|2")]: spiel("herren", "2026-12-19T15:00:00.000+01:00"),
  [key("h4a|3")]: spiel("herren", "2026-12-12T15:00:00.000+01:00"),
  [key("h4a|4")]: spiel("herren2", "2026-12-19T16:00:00.000+01:00"),
  [key("h4a-tag|e1jugend|2027-02-21")]: spiel("e1jugend", "2027-02-21T12:00:00.000+01:00", { homeAway: "tag", summary: "Spieltag 2027-02-21: A - B / C - A / D - A" }),
};

let g = gespeicherteSpiele(events, herren, now, zone);
assert.deepEqual(g.map((x) => x.uid), ["h4a|2", "h4a|1"], "nur eigene, künftige Spiele, nach Anpfiff");
assert.equal(g[1].start.toISO(), "2026-12-20T15:00:00.000+01:00", "Anpfiff unverändert (ID in state.sent)");
assert.equal(key(g[1].uid), key("h4a|1"), "gleicher Event-Key");
assert.equal(g[0].spieltag, undefined);

g = gespeicherteSpiele(events, ejugend, now, zone);
assert.equal(g[0].anzahl, 3);
assert.equal(g[0].spieltag, true);

verschwundeneMarkieren(events, herren, [], now);
assert.equal(gespeicherteSpiele(events, herren, now, zone).length, 2, "leerer Spielplan markiert nichts");
verschwundeneMarkieren(events, herren, [{ uid: "h4a|1" }], now);
assert.deepEqual(gespeicherteSpiele(events, herren, now, zone).map((x) => x.uid), ["h4a|1"], "verschwundenes Spiel fällt weg");
assert.equal(events[key("h4a|3")].fehlt, undefined, "vergangene Spiele bleiben unberührt");
assert.equal(events[key("h4a|4")].fehlt, undefined, "andere Teams bleiben unberührt");

console.log("Ausfall-Test: alles in Ordnung");
