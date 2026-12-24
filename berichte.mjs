// Push „Neuer Spielbericht“ (24.12.2026): Welche Teams bekommen welchen Bericht, und wann? Verschickt wird in index.mjs.
// Die Liste baut die Website (svo-website, src/pages/app/neue-spielberichte.json.ts), nur Spielberichte, nur schon erschienene.
export const BERICHTE_URL = "https://svohandball.de/app/neue-spielberichte.json";

const AB = "2026-12-25T00:00";   // ältere Berichte nie melden (Start der Funktion)
const MAX_STUNDEN = 48;          // so lange nach dem Erscheinen wird noch gemeldet (Nachtruhe, Ausfälle)
const VON_UHR = 8, BIS_UHR = 22; // nachts nicht, solche Berichte kommen am Morgen

const JUGEND = { B: ["b1"], C: ["c1"], D: ["d1jugend", "d2jugend"], D1: ["d1jugend"], D2: ["d2jugend"], E: ["e1jugend", "e2jugend"], E1: ["e1jugend"], E2: ["e2jugend"] };
export const JSG = ["b1", "c1", "d1jugend", "d2jugend", "e1jugend", "e2jugend"];

// "Herren 1" / "D1-Jugend" / "JSG B-Jugend" → { name, teams }; null = kein bestimmtes Team.
// teams leer: bestimmtes Team, das man nicht abonnieren kann (Herren 3, F-Jugend, Knöpfle; A-Jugend bewusst nie in App/Push)
function bestimmtesTeam(s) {
  const t = String(s || "").trim();
  const h = /^Herren\s*(\d)$/i.exec(t);
  if (h) return { name: `Herren ${h[1]}`, teams: { 1: ["herren"], 2: ["herren2"] }[h[1]] || [] };
  const j = /^(?:JSG\s+)?([A-F])(\d?)-?Jugend$/i.exec(t);
  if (j) {
    const k = j[1].toUpperCase();
    return { name: `${k}${j[2]}-Jugend`, teams: JUGEND[k + j[2]] || JUGEND[k] || [] };
  }
  return /^(Knöpfle|Minis)$/i.test(t) ? { name: t, teams: [] } : null;
}

// Empfänger eines Berichts: das Team aus dem Titel („D1-Jugend: …“, genauer als das CMS-Feld), sonst aus dem Feld „Team“.
// Jugend ohne bestimmtes Team („JSG“ oder leer) geht an alle, die irgendeine JSG-Mannschaft abonniert haben (Wunsch 24.12.2026).
export function empfaenger(b) {
  const team = bestimmtesTeam(b.kopf) || bestimmtesTeam(b.team);
  if (team) return team;
  return b.rubrik === "jugend" ? { name: "JSG", teams: JSG } : { name: "", teams: [] };
}

export const nachtruhe = (now) => now.hour < VON_UHR || now.hour >= BIS_UHR;

// Fällige Nachrichten: [{ id, titel, text, deeplink, teams }], ältester Bericht zuerst. now = luxon DateTime in deutscher Zeit
export function faelligeBerichte(liste, now) {
  if (nachtruhe(now)) return [];
  const jetzt = now.toSeconds(), ab = now.constructor.fromISO(AB, { zone: now.zone }).toSeconds();
  return (Array.isArray(liste) ? liste : [])
    .filter((b) => b && b.id && b.titel && /^\/berichte\/[a-z0-9/_-]+\/$/i.test(b.url)
      && b.zeit >= ab && b.zeit <= jetzt && jetzt - b.zeit <= MAX_STUNDEN * 3600)
    .sort((a, b) => a.zeit - b.zeit)
    .map((b) => {
      const { name, teams } = empfaenger(b);
      return { id: b.id, titel: `📰 Neuer Spielbericht – ${name}`, text: String(b.titel).trim(), deeplink: `https://svohandball.de${b.url}`, teams };
    })
    .filter((n) => n.teams.length);
}
