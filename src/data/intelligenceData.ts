import {
  AgencyDossier,
  GeopoliticalIncident,
  PoliticalMovement,
  CctvFeed,
  BiometricRecord,
  LocationDetail
} from '../types/intel';

export const AGENCIES_DATA: AgencyDossier[] = [
  {
    id: 'BND',
    name: 'BND',
    fullName: 'Bundesnachrichtendienst',
    ministry: 'Bundeskanzleramt',
    hqLocation: 'Berlin (Chausseestraße) & Pullach',
    jurisdiction: 'Auslandsaufklärung (Ziviler & militärischer Auslandsnachrichtendienst)',
    focusAreas: [
      'Strategische Auslandsaufklärung & Früherkennung globaler Krisen',
      'SIGINT (Fernmeldeaufklärung / Satellitenüberwachung)',
      'Spionageabwehr im Ausland & Terrorismusnetzwerke',
      'Cyber-Angriffsvektoren fremder Staaten (APT-Gruppen)',
      'Proliferation von Massenvernichtungswaffen'
    ],
    headcountEst: 'ca. 6.500 Mitarbeiter',
    currentAlertStatus: 'ELEVATED',
    recentOperations: [
      'OP CERBERUS: Aufdeckung von Sabotage-Netzwerken an Ostsee-Unterseekabeln',
      'SIGINT-Korridor Ostflanke: Echtzeit-Erfassung militärischer Truppenverlegungen',
      'Cyber-Counterstrike gegen staatliche Phishing-Infrastrukturen (Sandworm/APT29)'
    ],
    politicalThreatsTracked: [
      'Staatliche hybride Kriegsführung (Russland, China, Iran)',
      'Gezielte Einflussoperationen auf Wahlen & kritische Infrastruktur',
      'Internationale Rüstungsschmuggel-Routen'
    ],
    legalBasis: 'BND-Gesetz (BNDG), parlamentarische Kontrolle durch PKGr'
  },
  {
    id: 'BfV',
    name: 'BfV',
    fullName: 'Bundesamt für Verfassungsschutz',
    ministry: 'Bundesministerium des Innern und für Heimat (BMI)',
    hqLocation: 'Köln-Volkhovener Weg & Berlin',
    jurisdiction: 'Inlandsnachrichtendienst & Verfassungsschutzverbund (Bund & 16 LfV)',
    focusAreas: [
      'Spionageabwehr & Abwehr fremder Einflussnahme im Inland',
      'Rechtsextremismus, Reichsbürger & Delegitimierung des Staates',
      'Islamistischer Terrorismus & Salafismus-Netzwerke',
      'Linksextremismus & autonome Sabotage-Gruppierungen',
      'Wirtschaftsschutz & Schutz von KRITIS-Unternehmen'
    ],
    headcountEst: 'ca. 4.300 Mitarbeiter (Bund)',
    currentAlertStatus: 'HIGH',
    recentOperations: [
      'Aktion KREML-SCHATTEN: Identifikation verdeckter Agenten unter Diplomatenstatus',
      'Reichsbürger-Netzwerk-Zerschlagung (Präventivzugriffe)',
      'Monitoring von KI-generierten Desinformationskampagnen in Messenger-Diensten'
    ],
    politicalThreatsTracked: [
      'Rechtsextremistische Umsturzphantasien & Waffenfunde',
      'Islamistische Einzeltäter & Online-Radikalisierung Jugendlicher',
      'Gezielte Industriespionage in Quanten- und Chip-Technologie'
    ],
    legalBasis: 'Bundesverfassungsschutzgesetz (BVerfSchG)'
  },
  {
    id: 'MAD',
    name: 'MAD / BAMAD',
    fullName: 'Bundesamt für den Militärischen Abschirmdienst',
    ministry: 'Bundesministerium der Verteidigung (BMVg)',
    hqLocation: 'Köln (Konrad-Adenauer-Kaserne) & 7 Regionalstellen',
    jurisdiction: 'Militärischer In- und Auslandsabschirmdienst der Bundeswehr',
    focusAreas: [
      'Spionage- und Sabotageabwehr in militärischen Liegenschaften & Schiffen',
      'Sicherheitsüberprüfungen (SÜG) aller Soldatinnen und Soldaten',
      'Abwehr von Extremismus in den Streitkräften (Rechts, Links, Islamismus)',
      'Militärischer Geheimschutz bei Auslandseinsätzen (KFOR, EUNAVFOR, Mali)',
      'Drohnenabwehr & Aufklärung über Truppenübungsplätzen'
    ],
    headcountEst: 'ca. 1.400 Planstellen',
    currentAlertStatus: 'HIGH',
    recentOperations: [
      'OP DRONEN-SCHILD: Abwehr verdächtiger Drohnenüberflüge an Bundeswehr-Munitionsdepots',
      'Sicherheitsaudits für NATO-Verlegungskorridore und Waffentransporte',
      'Ausschluss extremistischer Reservisten-Netzwerke'
    ],
    politicalThreatsTracked: [
      'Ausspähung von Waffensystemen (Leopard 2, IRIS-T, F-35 Lieferketten)',
      'Infiltration durch ausländische Nachrichtendienste (GRU, MSS)',
      'Extremistische Unterwanderung von Spezialeinheiten'
    ],
    legalBasis: 'MAD-Gesetz (MADG)'
  },
  {
    id: 'BKA',
    name: 'BKA',
    fullName: 'Bundeskriminalamt',
    ministry: 'Bundesministerium des Innern und für Heimat (BMI)',
    hqLocation: 'Wiesbaden, Berlin & Meckenheim',
    jurisdiction: 'Zentralstelle der deutschen Kriminalpolizei, internationaler Rechtshilfeverkehr',
    focusAreas: [
      'Gemeinsames Terrorismusabwehrzentrum (GTAZ in Berlin-Treptow)',
      'Nationales Cyber-Abwehrzentrum (Cyber-AZ)',
      'Personenschutz Bundeskanzler, Bundespräsident & Staatsgäste',
      'Organisierte Kriminalität, Drogenkartelle & Geldwäsche',
      'Interpol National Central Bureau (NCB Wiesbaden)'
    ],
    headcountEst: 'ca. 8.200 Mitarbeiter',
    currentAlertStatus: 'ELEVATED',
    recentOperations: [
      'OP DARK-NET FORGE: Beschlagnahme von Ransomware-Server-Infrastruktur',
      'GTAZ-Gefährder-Screening vor Großveranstaltungen',
      'Einsatz von Bundestrojaner / Quellen-TKÜ bei schweren Staatsgefährdungen'
    ],
    politicalThreatsTracked: [
      'Politisch motivierte Kriminalität (PMK -rechts-, -links-, -ausländische Ideologie-)',
      'Cyber-Erpressung kritischer kommunaler Versorger',
      'Waffenhandel via verschlüsselte Marktplätze'
    ],
    legalBasis: 'Bundeskriminalamtgesetz (BKAG)'
  },
  {
    id: 'BUNDESPOLIZEI',
    name: 'Bundespolizei',
    fullName: 'Bundespolizei (BPOL) & GSG 9',
    ministry: 'Bundesministerium des Innern (BMI)',
    hqLocation: 'Potsdam & Sankt Augustin',
    jurisdiction: 'Grenzschutz, Bahnpolizei, Luftsicherheit, Spezialeinsatzkommando GSG 9',
    focusAreas: [
      'Grenzüberwachung & Bekämpfung grenzüberschreitender Kriminalität',
      'Sicherung von Flughäfen & Eisenbahnknotenpunkten (KRITIS)',
      'GSG 9 Spezialeinsatzkommando für Geiselbefreiung & Terrorbekämpfung',
      'Maritime Sicherheit (Bundespolizei See in Warnemünde, Neustadt, Cuxhaven)'
    ],
    headcountEst: 'ca. 54.000 Bedienstete',
    currentAlertStatus: 'ELEVATED',
    recentOperations: [
      'Schutz maritimer Gas-Pipelines & Offshore-Windparks in Nord-/Ostsee',
      'Fahndungsnetzwerk an Schengener Außengrenzen',
      'GSG 9 Bereitschaftsstellungen an Hochrisiko-Stationen'
    ],
    politicalThreatsTracked: [
      'Grenzübertritte gesuchter Terrorverdächtiger',
      'Sabotage an Schienennetzen (Kabelstrang-Durchtrennungen)'
    ],
    legalBasis: 'Bundespolizeigesetz (BPolG)'
  },
  {
    id: 'NATO',
    name: 'NATO Intel',
    fullName: 'NATO Joint Intelligence and Security Division (JISD)',
    ministry: 'NATO Headquarters, Brüssel',
    hqLocation: 'Brüssel (Belgien) & Mons (SHAPE)',
    jurisdiction: 'Militärische & zivile Gesamtaufklärung des Bündnisses (32 Mitgliedstaaten)',
    focusAreas: [
      'Artikel 5 Frühwarnsysteme & nukleare Abschreckungsüberwachung',
      'Allied Air Command (Ramstein) - Luftraumüberwachung',
      'Maritime Command (Northwood) - Überwachung feindlicher U-Boot-Verbände',
      'Hybrides Lagezentrum gegen feindliche Cyber- & Weltraum-Attacken'
    ],
    headcountEst: 'Kombinierte Bündnis-Kräfte',
    currentAlertStatus: 'HIGH',
    recentOperations: [
      'Baltic Air Policing & Enhanced Forward Presence Sensor Fusion',
      'Überwachung atlantischer Kommunikationskabel mit P-8A Poseidon Aufklärern',
      'Space-Domain-Awareness für militärische Satellitenkonstellationen'
    ],
    politicalThreatsTracked: [
      'Eskalationsmuster an der Ostflanke',
      'ASAT (Anti-Satelliten-Waffentests fremder Mächte)',
      'Globale Allianzen autoritärer Staaten'
    ],
    legalBasis: 'Nordatlantikvertrag (Washington Treaty)'
  }
];

export const POLITICAL_MOVEMENTS: PoliticalMovement[] = [
  {
    id: 'pm-1',
    name: 'Rechtsextremismus & Neue Rechte',
    category: 'RECHTSEXTREMISMUS',
    threatLevel: 'HIGH',
    memberEstimate: 'ca. 38.800 Personen (davon ~14.000 gewaltorientiert)',
    violencePotential: 'Sehr Hoch',
    keyChannels: ['Telegram-Kanäle', 'X (Twitter)', 'Alternative Videoplattformen (Odysee/BitChute)', 'Geschlossene Kampfsportnetzwerke'],
    coreNarratives: [
      '„Großer Austausch“ / Ethnopluralistische Verschwörungstheorien',
      'Delegitimierung der Verfassungsorgane und staatlichen Gerichte',
      'Bewaffnung für einen vermeintlichen „Tag X“'
    ],
    currentWatchlistAlert: 'BfV-Warnstufe 4: Erhöhte Radikalisierungsdynamik im Umfeld von Schein-Bürgerwehren und Prepper-Zellen.'
  },
  {
    id: 'pm-2',
    name: 'Reichsbürger & Selbstverwalter',
    category: 'REICHSBUERGER',
    threatLevel: 'HIGH',
    memberEstimate: 'ca. 23.000 Personen (stetiger Zulauf)',
    violencePotential: 'Hoch',
    keyChannels: ['Eigene illegale Ämterdruckereien', 'Verschlüsselte Messenger', 'Regionale Stammtische'],
    coreNarratives: [
      'Nicht-Anerkennung der Bundesrepublik als souveräner Staat („GmbH-Theorie“)',
      'Verweigerung von Steuer- und Bußgeldzahlungen',
      'Bildung illegaler militärischer „Heimatschutzverbände“'
    ],
    currentWatchlistAlert: 'Bundesweite Waffenbeschlagnahmungen laufen. Erheblicher Waffenbesitz festgestellt.'
  },
  {
    id: 'pm-3',
    name: 'Islamistischer Extremismus & Terrorismus',
    category: 'ISLAMISMUS',
    threatLevel: 'HIGH',
    memberEstimate: 'ca. 27.200 Personen (GTAZ stuft ~490 als Gefährder ein)',
    violencePotential: 'Sehr Hoch',
    keyChannels: ['TikTok Kurzvideos', 'Instagram Reels', 'Telegram Bot-Kanäle', 'ISKP Propaganda-Agenturen (z.B. Voice of Khorasan)'],
    coreNarratives: [
      'Ablehnung westlicher Demokratien zugunsten theokratischer Kalifatsordnung',
      'Aufrufe zu Einzeltäter-Anschlägen mit Fahrzeugen und Hiebwaffen',
      'Instrumentalisierung von geopolitischen Konflikten im Nahen Osten'
    ],
    currentWatchlistAlert: 'ISKP-Zellen im Fokus der Bundesanwaltschaft. Großveranstaltungen unter erhöhter Polizeipräsenz.'
  },
  {
    id: 'pm-4',
    name: 'Linksextremismus & Militante Autonome',
    category: 'LINKSEXTREMISMUS',
    threatLevel: 'ELEVATED',
    memberEstimate: 'ca. 36.500 Personen (davon ~10.800 gewaltbereit)',
    violencePotential: 'Mittel',
    keyChannels: ['Indymedia', 'Autonome Zentren', 'Flyer und Untergrundbroschüren'],
    coreNarratives: [
      'Antifaschistischer Kampf mit militanten Mitteln („Hammerbande“-Strukturen)',
      'Sabotage an Schienen-, Strom- und Rüstungsinfrastruktur („Vulkangruppen“)',
      'Bekämpfung von Gentrifizierung und Polizei als Repressionsorgan'
    ],
    currentWatchlistAlert: 'Besondere Überwachung von Brandstiftungen an Kabeltrassen der Deutschen Bahn und Tesla-Werksversorgung.'
  },
  {
    id: 'pm-5',
    name: 'Hybride Desinformations- & Bot-Netzwerke',
    category: 'HYBRID_DESINFORMATION',
    threatLevel: 'CRITICAL',
    memberEstimate: 'Hunderttausende automatisierte Konten / staatlich gelenkt',
    violencePotential: 'Mittel',
    keyChannels: ['X/Twitter Bot-Cluster (Doppelgänger)', 'TikTok Algorithmus-Manipulation', 'Gefälschte Nachrichtenportale (Spiegel/Welt Klone)'],
    coreNarratives: [
      'Spaltung der Gesellschaft bei Energiethemen, Rüstung und Migration',
      'Systematisches Schüren von Angst vor Stromausfällen und Kriegseintritt',
      'Gezielte Diffamierung von Bundespolitikern und Ermittlungsbehörden'
    ],
    currentWatchlistAlert: 'BSI und Verfassungsschutz warnen vor kontinuierlichen KI-generierten Kampagnen zur Schwächung des Vertrauens.'
  }
];

export const GEOPOLITICAL_INCIDENTS: GeopoliticalIncident[] = [
  {
    id: 'INC-2026-0901',
    title: 'Ostsee-Pipeline & Datenkabel Sensor-Alarm',
    region: 'Ostsee (Kieler Bucht / Bornholm-Becken)',
    country: 'Deutschland / Dänemark',
    coordinates: [55.15, 14.95],
    timestamp: '2026-10-05 19:42:10 UTC',
    severity: 'CRITICAL',
    agency: 'BND',
    category: 'KRITIS',
    description: 'Akustische Hydrophone der Bundesmarine und Bundespolizei See registrieren verdächtige Verweildauer eines nicht identifizierten Frachters mit abgeschaltetem AIS über Tiefsee-Glasfasertrassen.',
    actionTaken: 'Seestreitkräfte P-3C Orion Aufklärer entsandt, Fregatte Sachsen auf Abfangkurs. NATO Maritime Command informiert.',
    sourceVerification: 'Sonar-Telemetry + Satellitenradar (Sentinel-1 SAR)',
    isLive: true
  },
  {
    id: 'INC-2026-0902',
    title: 'Verteilte Cyber-Infiltration gegen DE-CIX Frankfurt',
    region: 'Frankfurt am Main',
    country: 'Deutschland',
    coordinates: [50.1109, 8.6821],
    timestamp: '2026-10-05 18:15:33 UTC',
    severity: 'HIGH',
    agency: 'BfV',
    category: 'CYBER',
    description: 'BSI und BfV Spionageabwehr identifizieren koordinierte BGP-Hijacking-Versuche und Zero-Day-Exploits gegen Kantenrouter des weltweit größten Internetknotens.',
    actionTaken: 'Traffic Scrubbing aktiviert, Notfall-Routing über Ersatzknoten München und Amsterdam eingeleitet. Keine Datenabflüsse bestätigt.',
    sourceVerification: 'BSI CSIRT Incident Log #8832',
    isLive: true
  },
  {
    id: 'INC-2026-0903',
    title: 'Drohnenaufklärung über Truppenübungsplatz Munster',
    region: 'Niedersachsen (Munster / Bergen)',
    country: 'Deutschland',
    coordinates: [52.9889, 10.0886],
    timestamp: '2026-10-05 17:03:19 UTC',
    severity: 'HIGH',
    agency: 'MAD',
    category: 'MILITAER',
    description: 'Drei unbemannte Flugsysteme (UAS) im Tiefflug über Ausbildungseinrichtungen für schwere Panzerbesatzungen gesichtet. Elektronische Störsender im Einsatz.',
    actionTaken: 'BAMAD Sicherungszug und Drohnenabwehrgerät HP 47 Jammer aktiv. Ein Fluggerät durch Richtfunk neutralisiert und geborgen.',
    sourceVerification: 'Optische Sensorik + MAD Kaserne Julius-Leber',
    isLive: true
  },
  {
    id: 'INC-2026-0904',
    title: 'Interpol Red Notice Festnahme am Flughafen Frankfurt',
    region: 'Flughafen Frankfurt (FRA)',
    country: 'Deutschland',
    coordinates: [50.0379, 8.5622],
    timestamp: '2026-10-05 15:48:00 UTC',
    severity: 'ELEVATED',
    agency: 'BKA',
    category: 'SPIONAGE',
    description: 'Biometrischer Gesichtsabgleich an den automatisierten EasyPass-Grenzschleusen schlägt mit 98,7% Übereinstimmung bei einem gesuchten GRU-Finanzkurier mit gefälschtem bulgarischen Pass an.',
    actionTaken: 'Bundespolizei und BKA Spezialeinheit vollstreckten Festnahme ohne Zwischenfälle. Krypto-Wallets und Hardware-Token sichergestellt.',
    sourceVerification: 'BKA Biometrie-Zentrale & Interpol NCB',
    isLive: false
  },
  {
    id: 'INC-2026-0905',
    title: 'Sabotageversuch an Bahnknotenpunkt Berlin-Gesundbrunnen',
    region: 'Berlin',
    country: 'Deutschland',
    coordinates: [52.5489, 13.3884],
    timestamp: '2026-10-05 14:12:45 UTC',
    severity: 'ELEVATED',
    agency: 'BUNDESPOLIZEI',
    category: 'KRITIS',
    description: 'Brandvorrichtung an Signalschächten der Ringbahn vor Zündung durch Überwachungskamera und Streifen entdeckt. Zuordnung zu linksextremen Bekennerschreiben wird geprüft.',
    actionTaken: 'Sperrung von Gleisen für 40 Minuten, Entschärfung durch USBV-Kräfte der Bundespolizei. Spurensicherung läuft.',
    sourceVerification: 'BPOL Leitstelle Berlin & LKA 5',
    isLive: false
  },
  {
    id: 'INC-2026-0906',
    title: 'Taiwan-Straße: Marine- und Luftraumkonzentration',
    region: 'Straße von Taiwan',
    country: 'Taiwan / China',
    coordinates: [24.2, 119.5],
    timestamp: '2026-10-05 12:20:00 UTC',
    severity: 'HIGH',
    agency: 'NATO',
    category: 'MILITAER',
    description: 'Militärische Verbände führen koordinierte Einkreisungsmanöver mit Flugzeugträgergruppen durch. GPS-Spoofing für zivile Seeschifffahrt festgestellt.',
    actionTaken: 'BND Fernost-Lagezentrum schaltet 24/7 Krisenstab zu. NATO Allied Maritime Command erhöht Sensorerfassung.',
    sourceVerification: 'US Space Command Radar & BND SIGINT',
    isLive: true
  },
  {
    id: 'INC-2026-0907',
    title: 'Kiew Regierungsdistrikt: Abwehr von ballistischen Drohnenschwärmen',
    region: 'Kiew (Petschersk)',
    country: 'Ukraine',
    coordinates: [50.435, 30.54],
    timestamp: '2026-10-05 11:05:00 UTC',
    severity: 'CRITICAL',
    agency: 'BND',
    category: 'MILITAER',
    description: 'Mehrere Wellen von Shahed-136 Drohnen und Marschflugkörpern durch Patriot- und IRIS-T Luftverteidigungssysteme über der Hauptstadt neutralisiert.',
    actionTaken: 'Lagebeurteilung für deutsche Botschaft Kiew: Bunkerstufe bleibt auf Maximalschutz.',
    sourceVerification: 'BND Residentur Kiew & Bundeswehr Verbindungskommando',
    isLive: true
  }
];

export const CCTV_FEEDS_DATA: CctvFeed[] = [
  {
    id: 'CAM-BER-01',
    title: 'Berlin - Brandenburger Tor & Regierungsviertel',
    location: 'Pariser Platz / Ebertstraße',
    city: 'Berlin',
    country: 'Deutschland',
    coordinates: '52.5163° N, 13.3777° E',
    feedType: 'REGIERUNGSVIERTEL',
    status: 'ONLINE',
    fps: 30,
    detectedObjects: [
      { label: 'Personen im Perimeter', count: 142, threatScore: 12 },
      { label: 'Fahrzeuge Bundespolizei', count: 4, threatScore: 0 },
      { label: 'Unbekannte Drohne (Verdacht)', count: 0, threatScore: 0 }
    ],
    nightVisionAvailable: true,
    thermalAvailable: true,
    sampleVideoType: 'street'
  },
  {
    id: 'CAM-BER-02',
    title: 'Berlin - Alexanderplatz & Fernsehturm Vorfeld',
    location: 'Alexanderplatz / S-Bahnhof Vorplatz',
    city: 'Berlin',
    country: 'Deutschland',
    coordinates: '52.5219° N, 13.4132° E',
    feedType: 'STRASSE',
    status: 'ONLINE',
    fps: 60,
    detectedObjects: [
      { label: 'Personengruppe (Demonstration)', count: 28, threatScore: 45 },
      { label: 'Gepäckstücke unbewacht', count: 0, threatScore: 0 },
      { label: 'Gesichter gescannt (BKA Match 0)', count: 184, threatScore: 5 }
    ],
    nightVisionAvailable: true,
    thermalAvailable: false,
    sampleVideoType: 'crowd'
  },
  {
    id: 'CAM-FRA-01',
    title: 'Frankfurt am Main - Bankenviertel & EZB',
    location: 'Mainzer Landstraße / Taunusanlage',
    city: 'Frankfurt am Main',
    country: 'Deutschland',
    coordinates: '50.1136° N, 8.6702° E',
    feedType: 'KRITIS',
    status: 'ONLINE',
    fps: 30,
    detectedObjects: [
      { label: 'Werttransporter gesichert', count: 2, threatScore: 10 },
      { label: 'Kfz Kennzeichen erfasst (LPR)', count: 87, threatScore: 2 },
      { label: 'Anomalie im Verkehrsfluss', count: 1, threatScore: 20 }
    ],
    nightVisionAvailable: true,
    thermalAvailable: true,
    sampleVideoType: 'traffic'
  },
  {
    id: 'CAM-HAM-01',
    title: 'Hamburg - Containerterminal Altenwerder (CTA)',
    location: 'Hafen Hamburg / Waltershof',
    city: 'Hamburg',
    country: 'Deutschland',
    coordinates: '53.5042° N, 9.9297° E',
    feedType: 'HAFEN',
    status: 'ONLINE',
    fps: 25,
    detectedObjects: [
      { label: 'Containerschiffe am Kai', count: 3, threatScore: 5 },
      { label: 'Automatische AGV Fahrzeuge', count: 24, threatScore: 0 },
      { label: 'Perimeter-Alarm Drahtüberwachung', count: 0, threatScore: 0 }
    ],
    nightVisionAvailable: true,
    thermalAvailable: true,
    sampleVideoType: 'port'
  },
  {
    id: 'CAM-LON-01',
    title: 'London - Westminster & Houses of Parliament',
    location: 'Parliament Square / Whitehall',
    city: 'London',
    country: 'Großbritannien',
    coordinates: '51.5007° N, 0.1246° W',
    feedType: 'REGIERUNGSVIERTEL',
    status: 'ONLINE',
    fps: 30,
    detectedObjects: [
      { label: 'Passanten', count: 96, threatScore: 8 },
      { label: 'Polizeifahrzeuge MET', count: 3, threatScore: 0 },
      { label: 'Anomalie Wärmebild', count: 0, threatScore: 0 }
    ],
    nightVisionAvailable: true,
    thermalAvailable: true,
    sampleVideoType: 'building'
  },
  {
    id: 'CAM-KIE-01',
    title: 'Kiew - Maidan Nesaleschnosti',
    location: 'Chreschtschatyk / Unabhängigkeitsplatz',
    city: 'Kiew',
    country: 'Ukraine',
    coordinates: '50.4501° N, 30.5234° E',
    feedType: 'STRASSE',
    status: 'ENCRYPTED',
    fps: 20,
    detectedObjects: [
      { label: 'Militärische Patrouillen', count: 6, threatScore: 15 },
      { label: 'Luftraumüberwachung Optik', count: 1, threatScore: 50 }
    ],
    nightVisionAvailable: true,
    thermalAvailable: true,
    sampleVideoType: 'street'
  },
  {
    id: 'CAM-BOS-01',
    title: 'Istanbul - Bosporus Meerenge Schiffsverkehr',
    location: 'Sarıyer / Rumeli Hisarı',
    city: 'Istanbul',
    country: 'Türkei',
    coordinates: '41.0847° N, 29.0569° E',
    feedType: 'GRENZE',
    status: 'ONLINE',
    fps: 30,
    detectedObjects: [
      { label: 'Öltanker mit Dunkel-Tracking', count: 1, threatScore: 65 },
      { label: 'Küstenschutzboote', count: 2, threatScore: 10 }
    ],
    nightVisionAvailable: true,
    thermalAvailable: true,
    sampleVideoType: 'port'
  },
  {
    id: 'CAM-TOK-01',
    title: 'Tokio - Shibuya Crossing & Shinjuku Süd',
    location: 'Shibuya Kreuzung',
    city: 'Tokio',
    country: 'Japan',
    coordinates: '35.6595° N, 139.7004° E',
    feedType: 'STRASSE',
    status: 'ONLINE',
    fps: 60,
    detectedObjects: [
      { label: 'Dichte Personenmasse', count: 320, threatScore: 5 },
      { label: 'Fluchtwegs-Blockaden', count: 0, threatScore: 0 }
    ],
    nightVisionAvailable: false,
    thermalAvailable: false,
    sampleVideoType: 'crowd'
  }
];

export const BIOMETRIC_RECORDS: BiometricRecord[] = [
  {
    id: 'SYNTH-001',
    targetCode: 'SYNTH-PROFILE-A',
    alias: 'Synthetischer Demo-Datensatz A (keine reale Person)',
    realNameEncrypted: 'DEMO_SCHEMA::PLACEHOLDER_A',
    nationality: 'Fiktiv / Demo-Szenario',
    status: 'OBSERVED_BfV',
    threatLevel: 'GUARDED',
    facialMeshPoints: 128,
    pupilDistanceMm: 63.0,
    biometricMatchConfidence: 0.0,
    lastKnownCoordinates: '52.5200° N, 13.4050° E (Demo-Referenzpunkt)',
    affiliations: ['DEMO-SZENARIO'],
    fingerprintHash: 'DEMO-SHA256-PLACEHOLDER-001',
    photoUrl: '',
    notes: 'Abstrakter Schema-Platzhalter ohne Personenbezug. Das Medienforensik-Labor arbeitet ausschließlich lokal auf vom Nutzer ausgewählten Bilddateien.'
  },
  {
    id: 'SYNTH-002',
    targetCode: 'SYNTH-PROFILE-B',
    alias: 'Synthetischer Demo-Datensatz B (keine reale Person)',
    realNameEncrypted: 'DEMO_SCHEMA::PLACEHOLDER_B',
    nationality: 'Fiktiv / Demo-Szenario',
    status: 'OBSERVED_BfV',
    threatLevel: 'LOW',
    facialMeshPoints: 128,
    pupilDistanceMm: 62.5,
    biometricMatchConfidence: 0.0,
    lastKnownCoordinates: '50.1109° N, 8.6821° E (Demo-Referenzpunkt)',
    affiliations: ['DEMO-SZENARIO'],
    fingerprintHash: 'DEMO-SHA256-PLACEHOLDER-002',
    photoUrl: '',
    notes: 'Abstrakter Schema-Platzhalter ohne Personenbezug zu Demonstrations- und Testzwecken.'
  }
];

export const CITIES_DATA: LocationDetail[] = [
  {
    city: 'Berlin',
    country: 'Deutschland',
    coordinates: '52.5200° N, 13.4050° E',
    kritisIndex: 96,
    threatLevel: 'HIGH',
    overview: 'Politisches Führungszentrum der Bundesrepublik Deutschland. Hochkonzentration diplomatischer Vertretungen, Ministerien und Nachrichtendienste.',
    criticalInfrastructures: [
      { name: 'Regierungsnetz IVBB / Glasfasertrassen', type: 'Kommunikation & Führung', protectionStatus: 'BSI-GESICHERT' },
      { name: 'Flughafen BER & Luftraum Berlin', type: 'Luftfahrt & Logistik', protectionStatus: 'BUNDESPOLIZEI KONTROLLIERT' },
      { name: 'S- & U-Bahn-Netz Berlin', type: 'Personenverkehr', protectionStatus: 'ERHÖHTE SICHERHEIT' },
      { name: 'Heizkraftwerk Klingenberg / Stromnetz', type: 'Energieversorgung', protectionStatus: 'KRITIS-STATUS 1' }
    ],
    intelligenceHubs: [
      'BND Zentrale Chausseestraße (Satellitenauswertung, SIGINT, Lagezentrum)',
      'BfV Außenstelle Berlin (Spionageabwehr)',
      'MAD Regionalstelle 1 (Julius-Leber-Kaserne)',
      'GTAZ Gemeinsames Terrorismusabwehrzentrum Treptow',
      'BSI Verbindungsbüro Bundesverwaltung'
    ],
    activeSensors: 412,
    recentEvents: [
      'Abwehr von APT29 Phishing-Wellen gegen Bundesministerien',
      'Verstärkte Video- und Sensorüberwachung an Botschaftsgeländen'
    ]
  },
  {
    city: 'Frankfurt am Main',
    country: 'Deutschland',
    coordinates: '50.1109° N, 8.6821° E',
    kritisIndex: 98,
    threatLevel: 'ELEVATED',
    overview: 'Finanzhauptstadt der Europäischen Union und wichtigster Internetknotenpunkt Europas (DE-CIX). Europäische Zentralbank (EZB) und Bundesbank.',
    criticalInfrastructures: [
      { name: 'DE-CIX Internet Exchange', type: 'Globales Backbone-Routing', protectionStatus: 'KRITIS MAXIMALSCHUTZ' },
      { name: 'Flughafen Frankfurt FRA', type: 'Globaler Luftverkehrsknoten', protectionStatus: 'BPOL / GSG 9 BEREITSCHAFT' },
      { name: 'EZB & Deutsche Bundesbank', type: 'Finanzinfrastruktur', protectionStatus: 'HOCHSICHERHEITSTRÄGER' }
    ],
    intelligenceHubs: [
      'BfV Spionageabwehr Finanz- und Cybersektor',
      'BKA Hauptstelle Wiesbaden / Frankfurt Cybercrime-Zentrum',
      'US Konsulat General (Größtes US-Konsulat weltweit, CIA/NSA Liaison)'
    ],
    activeSensors: 628,
    recentEvents: [
      'DDOS-Abwehr auf Finanztransaktions-Gateways (SWIFT-Brücken)',
      'Gezielte Festnahme an den EasyPass-Gates durch BKA'
    ]
  },
  {
    city: 'Köln & Bonn',
    country: 'Deutschland',
    coordinates: '50.9375° N, 6.9603° E',
    kritisIndex: 92,
    threatLevel: 'ELEVATED',
    overview: 'Zentrale der deutschen Inlands- und Militärgeheimdienste (BfV in Köln, BAMAD in Köln, BSI & BMVg in Bonn). Hohe strategische Bedeutung für die nationale Sicherheit.',
    criticalInfrastructures: [
      { name: 'BSI Bundesamt für Sicherheit in der Informationstechnik (Bonn)', type: 'Nationale Cybersicherheit', protectionStatus: 'HOCHSICHERHEIT' },
      { name: 'Flughafen Köln/Bonn (Militärischer Teil Flugbereitschaft)', type: 'Regierungsflugbetrieb', protectionStatus: 'FELDJÄGER / BPOL' },
      { name: 'Chemiepark Leverkusen / Dormagen', type: 'Gefahrgut & Chemie', protectionStatus: 'WERKSCHUTZ & KRITIS' }
    ],
    intelligenceHubs: [
      'Bundesamt für Verfassungsschutz (BfV Zentrale Köln-Volkhoven)',
      'Bundesamt für den Militärischen Abschirmdienst (BAMAD Zentrale Konrad-Adenauer-Kaserne)',
      'BMVg Zweitsitz Hardthöhe Bonn'
    ],
    activeSensors: 295,
    recentEvents: [
      'Drohnendetektion über Liegenschaften der Hardthöhe abgewehrt',
      'Erweiterung der Post-Quantum Kryptoverbindungen zum Kanzleramt'
    ]
  },
  {
    city: 'Kiew',
    country: 'Ukraine',
    coordinates: '50.4501° N, 30.5234° E',
    kritisIndex: 100,
    threatLevel: 'CRITICAL',
    overview: 'Hauptstadt der Ukraine im Zustand anhaltender militärischer und nachrichtendienstlicher Bedrohung. Zentraler Brennpunkt europäischer Geopolitik.',
    criticalInfrastructures: [
      { name: 'Regierungsviertel Petschersk', type: 'Staatsführung & Ministerien', protectionStatus: 'LUFTABWEHR PATRIOT & IRIS-T' },
      { name: 'Kiewer Wasserkraftwerk Dnjepr', type: 'Energie & Staudamm', protectionStatus: 'KRITISCHE MILITÄRSICHERUNG' }
    ],
    intelligenceHubs: [
      'SBU (Sicherheitsdienst der Ukraine Zentrale)',
      'GUR (Militärischer Geheimdienst der Ukraine)',
      'BND / NATO Verbindungsoffiziere und diplomatische Residentur'
    ],
    activeSensors: 1840,
    recentEvents: [
      'Permanente Sensor- und Radarbeobachtung von ballistischen Bedrohungen',
      'Austausch von Echtzeit-Zieldaten mit NATO-Aufklärern'
    ]
  },
  {
    city: 'Taipeh',
    country: 'Taiwan',
    coordinates: '25.0330° N, 121.5654° E',
    kritisIndex: 99,
    threatLevel: 'HIGH',
    overview: 'Globales Epizentrum der Halbleiterindustrie (TSMC). Strategischer Schnittpunkt für globale Versorgungsrouten und asiatisch-pazifische Sicherheitsarchitektur.',
    criticalInfrastructures: [
      { name: 'Hsinchu Science Park & TSMC Fabs', type: 'Globale Halbleiterfertigung', protectionStatus: 'MILITÄRISCHER SCHUTZSCHILD' },
      { name: 'Tadpole Glasfaserkabel Untersee-Anbindung', type: 'Globale Datenkabel', protectionStatus: 'SEEKONTROLLE' }
    ],
    intelligenceHubs: [
      'National Security Bureau (NSB Taiwan)',
      'Westliche Militär- und Handelsmissionen'
    ],
    activeSensors: 890,
    recentEvents: [
      'Tägliche Registrierung von ADIZ-Luftraumverletzungen durch Kampfflugzeuge',
      'Cyber-Abwehr gegen staatliche Infiltrationsversuche in Chipdesign-Labore'
    ]
  }
];
