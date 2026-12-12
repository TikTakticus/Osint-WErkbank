# AEGIS-INTEL — Open-Source OSINT-, Erdbeobachtungs- & Medienforensik-Workbench

**Copyright (c) 2026 TikTakticus** · Lizenz: [MIT](./LICENSE) · Status: **Privates, nicht-kommerzielles Hobby-, Lern- und Forschungsprojekt**

> **English Notice (GitHub Summary):**
> This repository is a private, non-commercial hobby, educational, and research web application for open-source geoinformatics (Earth Observation), local browser-based media forensics, client-side Web Crypto (AES-256-GCM), and structured analytical frameworks (NATO Admiralty STANAG 2511, ICD-203, ACH). It has **no affiliation** with any government agency, law enforcement body, or intelligence service. No real surveillance feeds or biometric person databases exist in this software. Licensed under the [MIT License](./LICENSE) ("AS IS", without warranty).

---

## 1. Projektzweck & Epistemische Transparenz

Diese Web-Anwendung dient ausschließlich dem privaten Lernen, Experimentieren und der Demonstration wissenschaftlicher Web-Techniken in den Bereichen **Open-Source-Geoinformatik**, **Client-seitiger Medienforensik** und **strukturierter Lageanalyse**.

Jeder Datensatz in der Oberfläche trägt ein verbindliches Provenienz-Kennzeichen:

| Kennzeichen | Bedeutung |
| :--- | :--- |
| **`[LIVE-WISSENSCHAFTS-API]`** | Echtzeit- oder Archivdaten aus öffentlich zugänglichen, zivilen Wissenschafts- und Open-Data-Schnittstellen (USGS, NASA EONET/GIBS, Open-Meteo, OpenStreetMap Nominatim). |
| **`[KI-SYNTHESE / HYPOTHESE]`** | Optional per serverseitig konfiguriertem `GEMINI_API_KEY` generierte Arbeitshypothesen (nach NATO Admiralty STANAG 2511, ICD-203 & ACH) — keine amtlichen Fakten. |
| **`[LOKALE SIMULATION / DEMO]`** | Statische Demonstrationsdatensätze oder deterministische lokale Browser-Simulationen (z. B. Canvas-Sensor-Testbench, Offline-Fallback). |

---

## 2. Funktionsübersicht

- **Erdbeobachtung & GIS (`SatelliteReconnaissance`)**
  - Interaktive Leaflet-Karte mit Esri World Imagery, **multi-temporalem NASA GIBS MODIS Terra TrueColor** (UTC-Datumswähler, Standard: Heute - 2 Tage, Schnellwahl & Opacity-Regler) und NASA VIIRS Earth at Night.
  - Live-Overlays für **USGS Earthquakes (GeoJSON)** und **NASA EONET v3** Naturereignisse über einen SSRF-gehärteten Server-Proxy.
  - Interaktives geodätisches Messwerkzeug (Polyline-Distanz in `km`/`nm` nach Haversine, sphärische Polygonfläche in `km²`), Live-Koordinatenkonverter (**WGS84 Dezimal / DMS / UTM**) und **RFC-7946 `.geojson`-Export** inkl. SHA-256-Prüfsumme.
- **OSINT-Medienforensik-Labor (`BiometricDatabase`) — 100 % lokal im Browser**
  - SHA-256 Chain-of-Custody, binäre **Magic-Bytes**-Prüfung (MIME-Abgleich), reiner TypeScript-**JPEG APP1/EXIF/GPS-Parser**, **Error Level Analysis (ELA)** mit proportionalem Downscaling ab 2048 px (bei unveränderten Original-Bytes für Hash/EXIF), **RGB- & ITU-R BT.709 Luminanz-Histogramm** sowie JSON-/Markdown-Berichtsexport.
- **Krypto-Labor (`EncryptedCommunication`) — 100 % lokal im Browser**
  - Authentifizierte **AES-256-GCM**-Verschlüsselung über die native Web Crypto API (`crypto.subtle`) mit 256-Bit-Schlüsselverwaltung (Base64/Hex), eindeutigem 96-Bit-IV je Nachricht, integriertem Entschlüsseler und 1-Bit-Manipulationstest.
- **Strukturierte Lage- & Ortsanalyse (`SitrepDashboard`, `SocialSentimentAnalysis`, `LocationIntel`)**
  - Bewertungsrahmen nach STANAG 2511 (Admiralty Code), ICD-203 und Analysis of Competing Hypotheses (ACH) mit reproduzierbarem JSON-/Markdown-Export inkl. SHA-256-Digest; Ortsaufklärung kombiniert reale Nominatim-Geokodierung & Open-Meteo-Wetterdaten.
- **Lokale Sensor-Testbench (`CctvSurveillanceGrid`)**
  - Eindeutig als `[LOKALE SENSOR-SIMULATION]` gekennzeichnete deterministische Canvas-Testumgebung (pausiert automatisch bei verstecktem Tab für 0 % Hintergrund-CPU-Last). Keine echten Kameras oder Überwachungsfeeds.
- **Strikter Bunker-/Offline-Modus**
  - Ein Klick sperrt sämtliche externen Kartenkacheln, Bilder und API-Aufrufe (0 ausgehende Netzwerk-Requests).

---

## 3. Lokale Installation, Start & Tests

Voraussetzungen: **Node.js ≥ 20** (oder **Bun ≥ 1.1** für Tests).

```bash
# 1. Repository klonen
git clone https://github.com/TikTakticus/[EXAKTER-REPO-NAME].git
cd [EXAKTER-REPO-NAME]

# 2. Abhängigkeiten installieren
npm install

# 3. Optionale Umgebungsvariablen anlegen
cp .env.example .env
# Optional: GEMINI_API_KEY in .env eintragen (leer = lokaler Demo-Fallback)

# 4. Entwicklungsserver starten (Port 3000)
npm run dev

# 5. Produktions-Build erstellen & starten
npm run build
npm run start
```

### Qualitätssicherung & Tests

```bash
npm run lint      # TypeScript Strict-Check (tsc --noEmit)
npm run build     # Vite Produktions-Build
bun run test      # Automatisierte Server-, SSRF-, Krypto-, GIS- & Forensik-Tests
```

---

## 4. Datenschutz & Netzwerkverhalten

- **100 % lokal im Browser (keine Uploads, kein Tracking, keine Cookies):**
  - Alle Medienforensik-Analysen (SHA-256, Magic-Bytes, EXIF/GPS, ELA, Histogramm) — hochgeladene Dateien verlassen niemals das Endgerät.
  - Alle AES-256-GCM-Operationen und Schlüsselgenerierungen (`window.crypto.subtle`).
  - Alle geodätischen Berechnungen (Haversine, sphärische Fläche, DMS/UTM, GeoJSON-Export).
  - Aktivierung des **Bunker-Modus** unterbindet sämtliche ausgehenden API- und Kartenkachel-Anfragen.
- **Externe Anfragen bei deaktiviertem Bunker-Modus:**
  - *Serverseitiger Read-Only-Wissenschafts-Proxy (`/api/science/*`, strikte HTTPS-Allowlist, kein Redirect-Following, Rate-Limit & TTL-Cache):* OpenStreetMap Nominatim, Open-Meteo, USGS Earthquake Hazards Program, NASA EONET v3.
  - *Clientseitige Kartenkacheln (nur im Erdbeobachtungs-Tab):* Esri World Imagery, NASA GIBS WMTS, CARTO Voyager Labels.
  - *Optional (nur bei konfiguriertem `GEMINI_API_KEY`):* Serverseitige Anfragen an die Google Gemini API über `/api/intel/*`.

---

## 5. Datenquellen & Pflicht-Attributionen

Dieses Projekt nutzt bzw. verweist auf folgende offene Daten- und Kartendienste (bitte jeweilige Lizenzbedingungen beachten):

- **OpenStreetMap & Nominatim:** `© OpenStreetMap contributors` — Daten verfügbar unter der [Open Database License (ODbL)](https://www.openstreetmap.org/copyright). Bitte Fair-Use-Limits beachten.
- **CARTO Basemap Labels:** `© CARTO`, basierend auf OpenStreetMap-Daten (`© OpenStreetMap contributors`).
- **Open-Meteo Atmospheric Model:** Wetterdaten von [Open-Meteo.com](https://open-meteo.com/) — lizenziert unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **NASA GIBS / EOSDIS / EONET & NOAA STAR:** Erdbeobachtungs- und Naturereignisdaten der NASA / NOAA (U.S. Government Works / Public Domain; Quellenangabe empfohlen).
- **USGS Earthquake Hazards Program:** Erdbeben-GeoJSON-Feeds des U.S. Geological Survey (Public Domain).
- **Esri World Imagery:** Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, IGN, and the GIS User Community.
- **Leaflet:** Open-Source-JavaScript-Kartenbibliothek (BSD-2-Clause).

---

## 6. Rechtlicher Hinweis & Abgrenzung

- **Keine behördliche Verbindung:** Dieses Projekt ist ein rein privates Hobby- und Open-Source-Lernprojekt von **TikTakticus**. Es besteht keinerlei Verbindung, Kooperation oder Autorisierung durch Behörden, Polizeidienststellen, Nachrichtendienste (z. B. BND, BfV, MAD, BKA, Bundespolizei, BSI) oder internationale Organisationen (NATO, Interpol).
- **Keine amtliche Lagebewertung / keine Beratung:** Angezeigte Texte, Kennzahlen, KI-Hypothesen und Forensik-Indikatoren (wie ELA oder fehlende EXIF-Daten) dienen ausschließlich der Demonstration und ersetzen keine fachliche, rechtliche oder sicherheitsbehördliche Prüfung.
- **Gewährleistungsausschluss:** Die Software wird gemäß [MIT-Lizenz](./LICENSE) **„AS IS“** ohne jegliche Gewährleistung für Richtigkeit, Vollständigkeit, Aktualität oder Eignung für einen bestimmten Zweck bereitgestellt. Jegliche missbräuchliche oder rechtswidrige Nutzung ist untersagt.
