# Security Policy / Sicherheitsrichtlinie

## 1. Geltungsbereich & Nutzungsgrenzen

Dieses Projekt ist ein **privates, nicht-kommerzielles Open-Source-Hobby- und Lernprojekt**.

- **Kein produktiver Sicherheits- oder Behördeneinsatz:** Diese Anwendung ist **nicht** für den Einsatz in produktiven Sicherheitsumgebungen, kritischen Infrastrukturen (KRITIS), Behörden oder für die Verarbeitung schutzbedürftiger/eingestufter Daten konzipiert oder zertifiziert.
- **Client-seitige Grenzen (Web Crypto & Forensik):**
  - Die AES-256-GCM-Funktion im Krypto-Labor nutzt die native Web Crypto API (`window.crypto.subtle`) ausschließlich zu Lern- und Demonstrationszwecken. Browser-Umgebungen (RAM, Erweiterungen, OS-Zwischenablage) ersetzen keine gehärtete Ende-zu-Ende-Software oder Hardware-Sicherheitsmodule.
  - Das Medienforensik-Labor (SHA-256, Magic-Bytes, EXIF, ELA, Histogramm) arbeitet rein lokal im Browser; ELA- und Metadaten-Ausgaben sind heuristische Prüfhinweise und kein gerichtsverwertbarer Beweis.

## 2. Umgang mit API-Schlüsseln & Umgebungsvariablen

- Hinterlege API-Schlüssel (z. B. `GEMINI_API_KEY`) **ausschließlich** in einer lokalen `.env`-Datei (über `.gitignore` vom Repository ausgeschlossen) oder in serverseitigen Secret-Stores — **niemals** im Client-Code, in Commits oder in Pull Requests.
- Der serverseitige Wissenschafts-Proxy (`/api/science/*`) erzwingt eine strikte HTTPS-Host-Allowlist, blockiert HTTP-Weiterleitungen (`redirect: 'error'` + 3xx-Prüfung) sowie private/interne IP-Bereiche und schützt Endpunkte per Rate-Limiter.
- Setze `TRUST_PROXY=false` im lokalen Betrieb und `TRUST_PROXY=1` nur hinter einem einzelnen vertrauenswürdigen Reverse-Proxy.

## 3. Sicherheitslücken melden

Falls du eine Sicherheitslücke in diesem Repository entdeckst:

1. Bitte **veröffentliche keine aktiven Exploits** vorab in öffentlichen Foren.
2. Melde das Problem verantwortungsbewusst über **GitHub Security Advisories** (`https://github.com/TikTakticus/[EXAKTER-REPO-NAME]/security/advisories/new`) oder — bei unkritischen Härtungsvorschlägen — über ein reguläres **GitHub Issue** (`https://github.com/TikTakticus/[EXAKTER-REPO-NAME]/issues`).
3. Beschreibe nach Möglichkeit die betroffene Datei, die Reproduktionsschritte und die erwartete Auswirkung.

## 4. Unterstützte Versionen

Da es sich um ein privates Hobbyprojekt handelt, werden Korrekturen nach Best-Effort-Prinzip auf dem jeweils aktuellen Stand des `main`-Branches bereitgestellt.
