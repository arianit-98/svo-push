// Prüft die Push „Neuer Spielbericht“ (berichte.mjs) ohne Website und ohne Firebase: node scripts/berichte-test.mjs
import assert from "node:assert/strict";
import { DateTime } from "luxon";
import { FEEDS } from "../feeds.mjs";
import { empfaenger, faelligeBerichte, JSG } from "../berichte.mjs";

const zeit = (iso) => DateTime.fromISO(iso, { zone: "Europe/Berlin" });
const an = (rubrik, team, kopf = team || "Jugend") => empfaenger({ rubrik, team, kopf });

// Empfänger
assert.deepEqual(an("herren", "Herren 1"), { name: "Herren 1", teams: ["herren"] });
assert.deepEqual(an("herren", "Herren 2"), { name: "Herren 2", teams: ["herren2"] });
assert.deepEqual(an("herren", "Herren 3").teams, [], "Herren 3 kann man nicht abonnieren");
assert.deepEqual(an("herren", "", "Herren").teams, [], "Herren ohne Team: niemand");
assert.deepEqual(an("jugend", "B-Jugend"), { name: "B-Jugend", teams: ["b1"] });
assert.deepEqual(an("jugend", "C-Jugend").teams, ["c1"]);
assert.deepEqual(an("jugend", "D-Jugend").teams, ["d1jugend", "d2jugend"]);
assert.deepEqual(an("jugend", "D-Jugend", "D1-Jugend"), { name: "D1-Jugend", teams: ["d1jugend"] }, "Titel genauer als das Feld");
assert.deepEqual(an("jugend", "", "JSG B-Jugend").teams, ["b1"]);
assert.deepEqual(an("jugend", "C-Jugend", "JSG").teams, ["c1"], "Feld gilt, wenn der Titel nur JSG sagt");
assert.deepEqual(an("jugend", "E-Jugend").teams, ["e1jugend", "e2jugend"]);
assert.deepEqual(an("jugend", ""), { name: "JSG", teams: JSG }, "ohne Team: alle JSG");
assert.deepEqual(an("jugend", "JSG"), { name: "JSG", teams: JSG });
for (const t of ["A-Jugend", "F-Jugend", "Knöpfle"]) assert.deepEqual(an("jugend", t).teams, [], `${t}: niemand, nicht alle`);
// Jedes JSG-Team aus feeds.mjs ist dabei, kein Herren-Team
assert.deepEqual([...JSG].sort(), FEEDS.filter((f) => f.clubShort.startsWith("JSG")).map((f) => f.teamKey).sort());

// Zeitpunkt
const b = { id: "2026-27/x", url: "/berichte/2026-27/x/", rubrik: "herren", team: "Herren 1", kopf: "Herren 1", titel: "Heimsieg", zeit: zeit("2027-01-10T21:55").toSeconds() };
const n = (iso, x = b) => faelligeBerichte([x], zeit(iso)).length;
assert.equal(n("2027-01-10T21:54"), 0, "noch nicht erschienen");
assert.equal(n("2027-01-10T21:57"), 1);
assert.equal(n("2027-01-10T22:00"), 0, "Nachtruhe");
assert.equal(n("2027-01-11T07:59"), 0);
assert.equal(n("2027-01-11T08:00"), 1, "am Morgen nachgeholt");
assert.equal(n("2027-01-12T21:56"), 0, "nach 48 h nicht mehr");
assert.equal(n("2026-12-25T10:00", { ...b, zeit: zeit("2026-12-24T18:00").toSeconds() }), 0, "vor dem Start erschienen");
assert.equal(n("2027-01-10T21:57", { ...b, url: "//evil.com/" }), 0, "nur eigene Berichte");
assert.deepEqual(faelligeBerichte([b], zeit("2027-01-10T21:57"))[0], { id: b.id, titel: "📰 Neuer Spielbericht – Herren 1", text: "Heimsieg", deeplink: "https://svohandball.de/berichte/2026-27/x/", teams: ["herren"] });
assert.deepEqual(faelligeBerichte(undefined, zeit("2027-01-10T12:00")), []);
console.log("berichte-test: alles ok");
