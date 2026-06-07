# Zeiterfassung Kanzlei – Installation & Nutzung

Eine installierbare App (PWA) zur Arbeitszeit- und Tätigkeitsdokumentation.
Funktioniert auf Windows, Mac, iPhone, iPad und Android – offline, ohne laufende Kosten.

## Was ist enthalten
- `index.html` – die App
- `app.js` – die Programmlogik
- `manifest.webmanifest` – macht die App installierbar
- `sw.js` – Service Worker für Offline-Betrieb
- `icon-192.png`, `icon-512.png`, `icon-180.png` – App-Symbole

**Alle Dateien müssen zusammen im selben Ordner liegen.**

## Funktionen
- **Dashboard** mit Tageszeit, Wochenzeit, Monatszeit, Erfassungs-Streak, Soll/Ist-Ring (40 Std./Woche), Wochendiagramm und Kategorie-Verteilung
- **Live-Timer**: Start/Stopp – beim Stoppen wird automatisch ein Eintrag angelegt
- **Manuelle Erfassung** mit Datum, Von/Bis, Tätigkeit und Kategorie
- **Journal** mit Filter nach Zeitraum und Suche
- **Urlaub & Krankheit** mit automatischer Werktagszählung und Resturlaub (30 Tage)
- **Excel-, CSV- und JSON-Export**; JSON-Import zur Wiederherstellung
- **Automatische Sicherungs-Erinnerung** (wöchentlich)

## Installation: einfachster Weg (für die ganze Kanzlei)

Eine PWA muss über eine Web-Adresse (https) bereitgestellt werden, damit sie installierbar ist.
In Ihrer Microsoft-365-Umgebung gibt es zwei praktikable Wege:

### Variante A – SharePoint/Teams als Web-Bereitstellung
1. Den gesamten Ordner in eine SharePoint-Dokumentbibliothek hochladen.
2. `index.html` im Browser öffnen (über die SharePoint-URL).
   Hinweis: Ob SharePoint die App direkt ausführt, hängt von den Tenant-Einstellungen Ihrer IT ab.
   Falls nicht, Variante B nutzen.

### Variante B – kostenloses Hosting über GitHub Pages (zuverlässig installierbar)
1. Kostenloses Konto auf github.com anlegen.
2. Neues Repository erstellen, die Dateien hochladen.
3. Unter Settings → Pages → Branch „main" / Ordner „root" aktivieren.
4. Nach kurzer Zeit erhalten Sie eine https-Adresse. Diese an alle Mitarbeiter geben.
5. Jeder öffnet die Adresse und installiert die App (siehe unten).

### Lokal testen (nur am eigenen PC, ohne Installation)
Einfach `index.html` per Doppelklick öffnen. Die App läuft, ist aber nicht „installierbar"
und der Offline-Cache ist eingeschränkt – für den Dauerbetrieb Variante A oder B nutzen.

## App auf dem Gerät installieren
- **Windows/Mac (Chrome/Edge):** Beim Öffnen erscheint oben in der App ein Banner „Als App installieren" – anklicken. Alternativ das Installations-Symbol in der Adressleiste.
- **Android (Chrome):** Menü → „App installieren" / „Zum Startbildschirm".
- **iPhone/iPad (Safari):** Teilen-Symbol → „Zum Home-Bildschirm".

## Wichtige Hinweise zur Datensicherheit
- Die Daten werden **lokal auf dem jeweiligen Gerät** gespeichert (pro Mitarbeiter getrennt).
- **Nicht im privaten/Inkognito-Modus** nutzen – dort gehen Daten verloren.
- **Wöchentlich die JSON-Sicherung exportieren** und im SharePoint-Ordner ablegen. Die App erinnert daran.
- Zum Gerätewechsel: JSON-Sicherung exportieren und auf dem neuen Gerät importieren.
- Zur zentralen Auswertung: monatlich Excel exportieren und in den gemeinsamen Ordner laden;
  die Leitung führt die Dateien in Excel zusammen (Daten → Abrufen & Transformieren → Aus Ordner).

## Einstellungen anpassen
In `app.js` ganz oben:
- `SOLL_WOCHE` – Wochenarbeitszeit (Standard 40)
- `URLAUB_JAHR` – Urlaubsanspruch in Tagen (Standard 30)
- `BACKUP_TAGE` – nach wie vielen Tagen an Sicherung erinnert wird (Standard 7)
- Liste `KATS` – die Tätigkeitskategorien

## Grenzen
Diese App ist für die persönliche Erfassung pro Mitarbeiter gedacht.
Eine echte zentrale Mehrbenutzer-Datenbank mit Anmeldung und revisionssicherer Protokollierung
(im Sinne der GoBD) leistet nur eine serverbasierte Lösung (z. B. DATEV, Personio, oder
Microsoft Lists/Power Apps). Für die persönliche Dokumentation mit Sammlung in M365 ist diese App geeignet.
