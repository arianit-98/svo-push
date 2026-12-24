// Teams und Ligen, gemeinsam genutzt von index.mjs (Scheduler) und liga-check.mjs (tägliche Prüfung).

// Teams / Handball4all-Ligen
// Die handball.net-ICS-Feeds gibt es nicht mehr (404). Wir holen den Spielplan der Liga direkt
// von Handball4all – dieselbe Quelle wie h4a-proxy.php auf svohandball.de.
// ⚠️ Die Liga-ID (classId) ändert sich jede Saison und muss dann hier aktualisiert werden.
//    classId steht in der Spielplan-URL auf handball4all.de (Parameter "cl").
// teamMatch: Teil des Mannschaftsnamens, wie er in gHomeTeam/gGuestTeam steht.
// resultMinMinutes: Ergebnis-Push frühestens so lange nach Anpfiff (Spielzeit + Pause + Puffer).
//   Läuft ein Liveticker, stehen während des Spiels schon Zwischenstände in gHomeGoals/gGuestGoals;
//   das Feld "live" sollte das anzeigen, die Grenze ist die zweite Absicherung.
export const H4A_URL = "https://spo.handball4all.de/service/if_g_json.php";

// deeplink: Mannschaftsseite mit Anker #spielplan-<team> (Schlüssel aus svo-widget.php?teams, nicht teamKey) –
// die Seite schaltet aufs Team um und scrollt zu Spielplan & Tabelle (seit 01.12.2026, vorher /de/app/<team>.php;
// die bleibt erreichbar und leitet hierher weiter). Seit 17.12.2026 die neuen Adressen ohne /de/; alte leiten per 301 auf diese
// Seiten weiter, der Anker bleibt dabei erhalten. Muss https auf svohandball.de sein, sonst verwirft die App den Link.
export const FEEDS = [
  {
    teamKey: "herren",
    teamLabel: "Herren 1",
    clubShort: "SVO",
    org: 216,          // Baden-Württembergischer Handball-Verband
    classId: 161161,   // Männer-Landesliga Staffel 1, Saison 26/27
    teamMatch: "SV Obrigheim",
    deeplink: "https://svohandball.de/mannschaften/herren/#spielplan-herren",
    resultMinMinutes: 75, // 2 × 30 min
    // Derby-Modus (derby.mjs): eigene Texte für das Spiel gegen `gegner` am Tag `datum` (Spieltag laut H4A).
    // Bei einer Verlegung auf einen anderen Tag `datum` anpassen. Ohne `deeplink` öffnet die Push die Mannschaftsseite (oben).
    derbys: [
      {
        // Hinspiel: Sa 14.11.2026 20:00, HA Neckarelz – SVO, Pattberghalle
        gegner: /Neckarelz/i,
        datum: "2026-11-14",
        name: "Neckar-Derby",
        deeplink: "https://svohandball.de/neckar-derby",
        zeile: "Germanen gegen Piranhas",
        zeileH1: "Ab in die Pattberghalle!",
        sieg: "Die Neckar-Hoheit liegt in Obrigheim!",
      },
      {
        // Rückspiel: Sa 23.01.2027 18:00, SVO – HA Neckarelz, Neckarhalle. Die Seite zeigt seit 17.12.2026 das Rückspiel
        // (gleiche Adresse); die erste Erinnerung geht am Di 19.01.2027 18:00 raus.
        gegner: /Neckarelz/i,
        datum: "2027-01-23",
        name: "Neckar-Derby",
        deeplink: "https://svohandball.de/neckar-derby",
        zeile: "Germanen gegen Piranhas",
        zeileH1: "Ab in die Neckarhalle!",
        sieg: "Die Neckar-Hoheit liegt in Obrigheim!",
      },
    ],
  },
  {
    teamKey: "herren2",
    teamLabel: "Herren 2",
    clubShort: "SVO 2",
    org: 216,
    classId: 161571,   // Männer 2. Bezirksklasse Gruppe 1, Saison 26/27
    teamMatch: "SV Obrigheim 2",
    deeplink: "https://svohandball.de/mannschaften/herren/#spielplan-herren2",
    resultMinMinutes: 75, // 2 × 30 min
    derbys: [
      {
        // Rückspiel: Sa 23.01.2027 16:00, SVO 2 – TV Mosbach 2, Neckarhalle, direkt vor dem Neckar-Derby (Hinspiel 26:27 verloren).
        // Der Anker führt auf der Derby-Seite zum Abschnitt der Herren 2 (id in derby-vorlage.html, svo-website).
        gegner: /Mosbach/i,
        datum: "2027-01-23",
        name: "Derby der Zweiten",
        deeplink: "https://svohandball.de/neckar-derby#derby-der-zweiten",
        zeile: "Zeit für die Revanche!",
        zeileH1: "Ab in die Neckarhalle!",
        sieg: "Revanche geglückt!",
      },
    ],
  },
  {
    teamKey: "c1",     // Key bleibt "c1", damit bestehende Abos (team_c1_*) weiter funktionieren
    teamLabel: "C-Jugend",
    clubShort: "JSG",
    org: 216,
    classId: 165801,   // mC-Jugend Bezirksklasse Gruppe 1, Saison 26/27
    teamMatch: "Neck-Obrig",   // "JSG Neck-Obrig"
    deeplink: "https://svohandball.de/mannschaften/c-jugend/#spielplan-c1",
    resultMinMinutes: 65, // 2 × 25 min
  },
  {
    teamKey: "b1",
    teamLabel: "B-Jugend",
    clubShort: "JSG",
    org: 216,
    classId: 165711,   // mB-Jugend Bezirksliga Gruppe 1, Saison 26/27
    teamMatch: "Neck-Obrig",
    deeplink: "https://svohandball.de/mannschaften/b-jugend/#spielplan-b1",
    resultMinMinutes: 65, // 2 × 25 min
  },
  {
    teamKey: "d1jugend", // nicht "d1", sonst hieße das Topic team_d1_d1 (Offset heißt auch d1)
    teamLabel: "D1-Jugend",
    clubShort: "JSG",
    org: 216,
    classId: 166111,   // mD-Jugend, Saison 26/27
    teamMatch: "JSG Neck-Obrig",
    deeplink: "https://svohandball.de/mannschaften/d-jugend/#spielplan-d1",
    resultMinMinutes: 55, // 2 × 20 min
  },
  {
    teamKey: "d2jugend",
    teamLabel: "D2-Jugend",
    clubShort: "JSG 2",
    org: 216,
    classId: 166131,   // mD-Jugend, Saison 26/27
    teamMatch: "JSG Neck-Obrig 2",
    deeplink: "https://svohandball.de/mannschaften/d-jugend/#spielplan-d2",
    resultMinMinutes: 55, // 2 × 20 min
  },
  // E-Jugend: Turniere mit mehreren Spielen pro Tag (KO, 6+1 bzw. 4+1, FUN). spieltag: true heißt
  // eine Erinnerung pro Spieltag (erstes Spiel des Tages) und eine Ergebnis-Zusammenfassung.
  {
    teamKey: "e1jugend",
    teamLabel: "E-Jugend (6+1)",
    clubShort: "JSG",
    org: 216,
    classId: 169031,   // gE-Jugend Bezirksoberliga (6+1), Saison 26/27
    teamMatch: "JSG Neck-Obrig",
    deeplink: "https://svohandball.de/mannschaften/e-jugend/#spielplan-e1",
    resultMinMinutes: 30, // nach dem letzten Spiel des Tages
    spieltag: true,
  },
  {
    teamKey: "e2jugend",
    teamLabel: "E-Jugend (4+1)",
    clubShort: "JSG 2",
    org: 216,
    classId: 169196,   // gE-Jugend Bezirksklasse Gruppe 2 Nord (4+1 A), Saison 26/27
    teamMatch: "JSG Neck-Obrig 2",
    deeplink: "https://svohandball.de/mannschaften/e-jugend/#spielplan-e2",
    resultMinMinutes: 30,
    spieltag: true,
  },
];
