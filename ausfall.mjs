// Notlösung, wenn Handball4all nicht antwortet (seit 16.12.2026 z.B. 401 auf alle Abfragen): Erinnerungen
// kommen dann aus den zuletzt gespeicherten Spielen (state.events). Ohne Netz testbar:
// node scripts/ausfall-test.mjs
import { DateTime } from "luxon";

// Künftige Spiele eines Teams aus state.events, im Format von loadGames bzw. spieltagEreignisse. Anpfiff und
// Halle unverändert, damit die IDs in state.sent gleich bleiben (keine doppelte Erinnerung nach dem Ausfall).
export function gespeicherteSpiele(events, feed, now, zone) {
  return Object.entries(events)
    .filter(([, e]) => e.teamKey === feed.teamKey && !e.fehlt)
    .map(([eventKey, e]) => ({
      uid: Buffer.from(eventKey, "base64url").toString("utf8"),
      start: DateTime.fromISO(e.kickoff, { zone }),
      location: e.location,
      summary: e.summary,
      homeAway: e.homeAway,
      opponent: e.opponent,
      // E-Jugend: "Spieltag 2027-02-21: A - B / C - A" -> 2 Spiele
      ...(feed.spieltag ? { spieltag: true, anzahl: e.summary.split(" / ").length } : {}),
    }))
    .filter((g) => g.start.isValid && g.start > now)
    .sort((a, b) => a.start - b.start);
}

// Nach erfolgreichem Laden: künftige Spiele, die nicht mehr im Spielplan stehen (abgesagt, Spieltag auf anderen
// Tag verlegt), markieren, damit die Notlösung nicht an sie erinnert. Löschen wäre falsch: Taucht das Spiel
// wieder auf, braucht die Verlegungs-Erkennung den alten Stand (der Eintrag wird dann ohne `fehlt` neu
// geschrieben). Leerer Spielplan: nichts markieren, das ist eher ein Fehler der Schnittstelle.
export function verschwundeneMarkieren(events, feed, games, now) {
  if (!games.length) return;
  const da = new Set(games.map((g) => Buffer.from(g.uid).toString("base64url")));
  for (const [eventKey, e] of Object.entries(events)) {
    if (e.teamKey !== feed.teamKey || e.fehlt || da.has(eventKey)) continue;
    if (DateTime.fromISO(e.kickoff) > now) e.fehlt = true;
  }
}
