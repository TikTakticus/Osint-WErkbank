import React, { useState, useEffect, useRef } from 'react';
import {
  MapPin,
  ExternalLink,
  Copy,
  Check,
  Globe2,
  CloudRain,
  Activity,
  Flame,
  RefreshCw,
  Ruler,
  Pentagon,
  Navigation,
  Undo2,
  Trash2,
  Download,
  Calendar,
  Sliders,
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { NasaEonetEvent, UsgsEarthquakeEvent } from '../types/intel';
import {
  computePolygonAreaKm2,
  computePolylineDistanceKm,
  decimalToDms,
  formatCoordinate,
  GeoPoint,
  kmToNauticalMiles,
  latLngToUtm,
} from '../utils/gisMath';
import { buildGeoJsonFeatureCollection } from '../utils/geoJsonExport';
import { triggerFileDownload } from '../utils/analyticalStandards';
import { ProvenanceBadge } from './ScientificMetaBar';

interface SatelliteApiInfo {
  id: string;
  name: string;
  provider: string;
  description: string;
  coverage: string;
  updateFrequency: string;
  resolution: string;
  apiType: 'WMTS / WMS' | 'REST / STAC' | 'ODATA' | 'GEOTIFF';
  freeAccess: boolean;
  endpointUrl: string;
  documentationUrl: string;
  tileLayerUrl?: string;
  maxZoom?: number;
  supportsTemporalDate?: boolean;
  attribution: string;
}

const getUtcDateDaysAgo = (daysAgo: number): string => {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  return d.toISOString().slice(0, 10);
};

const SATELLITE_APIS: SatelliteApiInfo[] = [
  {
    id: 'esri-imagery',
    name: 'Esri World Imagery Basemap',
    provider: 'Esri, Maxar, Earthstar Geographics, CNES/Airbus DS',
    description:
      'Hochauflösende weltweite optische Satelliten- und Luftbildmosaike bis in den Submeter-Bereich. Standard für zivile Kartographie und Geodatenanalyse.',
    coverage: 'Weltweit (Global)',
    updateFrequency: 'Regelmäßige Mosaik-Updates (Wochen bis Monate)',
    resolution: 'Bis zu 0.3m – 15m (je nach Region)',
    apiType: 'WMTS / WMS',
    freeAccess: true,
    endpointUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    documentationUrl: 'https://www.esri.com/en-us/arcgis/products/arcgis-platform/services/basemaps',
    tileLayerUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxZoom: 18,
    attribution:
      'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
  },
  {
    id: 'nasa-gibs-modis',
    name: 'NASA GIBS – MODIS Terra TrueColor (Multi-Temporal)',
    provider: 'NASA EOSDIS / Terra Satellit',
    description:
      'Tägliches globales Echtfarben-Satellitenmosaik (MODIS Corrected Reflectance) mit historischem Zeitregler (UTC YYYY-MM-DD) für Veränderungsanalysen (Wolken, Brände, Schneedecke, Fluten).',
    coverage: 'Weltweit (Global, täglich)',
    updateFrequency: 'Täglich (empfohlen: UTC Heute - 2 Tage)',
    resolution: 'ca. 250m / Pixel (Zoom bis 9x)',
    apiType: 'WMTS / WMS',
    freeAccess: true,
    endpointUrl:
      'https://gitc.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/{date}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',
    documentationUrl: 'https://nasa-gibs.github.io/gibs-api-docs/',
    tileLayerUrl:
      'https://gitc.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/{date}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',
    maxZoom: 9,
    supportsTemporalDate: true,
    attribution: 'Imagery &copy; NASA EOSDIS / GIBS (MODIS Terra)',
  },
  {
    id: 'nasa-gibs-night',
    name: 'NASA GIBS – VIIRS Earth at Night (Black Marble)',
    provider: 'NASA EOSDIS / Suomi NPP Satellit',
    description:
      'Nachtaufnahme der Erde (City Lights & Lichtverschmutzung) über den Tag-Nacht-Band-Sensor (DNB) des VIIRS-Instruments.',
    coverage: 'Weltweit (Global)',
    updateFrequency: 'Jährliche / Periodische Verbunddaten',
    resolution: 'ca. 500m / Pixel (Zoom bis 8x)',
    apiType: 'WMTS / WMS',
    freeAccess: true,
    endpointUrl:
      'https://gitc.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_CityLights_2012/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg',
    documentationUrl: 'https://www.earthdata.nasa.gov/eosdis/science-system-description/eosdis-components/gibs',
    tileLayerUrl:
      'https://gitc.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_CityLights_2012/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg',
    maxZoom: 8,
    attribution: 'Imagery &copy; NASA Earthdata / GIBS',
  },
  {
    id: 'esa-copernicus',
    name: 'ESA Copernicus Data Space Ecosystem (Sentinel-1 & 2)',
    provider: 'Europäische Weltraumorganisation (ESA) & EU',
    description:
      'Modernster offener Datenzugang zu Sentinel-2 (Multispektral 10m) und Sentinel-1 (C-Band Radar SAR). Kostenlos über STAC API, OData und openEO.',
    coverage: 'Weltweit (5-Tage Wiederholrate über Europa)',
    updateFrequency: 'Alle 5 Tage (Sentinel-2A/B Zwillinge)',
    resolution: '10m (RGB & NIR), 20m (Rotrand & SWIR)',
    apiType: 'REST / STAC',
    freeAccess: true,
    endpointUrl: 'https://catalogue.dataspace.copernicus.eu/stac',
    documentationUrl: 'https://dataspace.copernicus.eu/',
    attribution: 'Copernicus Sentinel data [2026] / ESA',
  },
  {
    id: 'noaa-goes',
    name: 'NOAA GOES-East (GOES-19) & GOES-West (STAR Geostationary)',
    provider: 'National Oceanic and Atmospheric Administration (NOAA)',
    description:
      'Echtzeit-Wetterbeobachtung aus dem geostationären Orbit (35.786 km). Liefert alle 10 bis 15 Minuten Full-Disk-Aufnahmen der Erdkugel (GeoColor, Infrarot, Wasserdampf).',
    coverage: 'Amerika, Atlantik & Ost-Pazifik',
    updateFrequency: 'Echtzeit (alle 10–15 Minuten aktualisiert)',
    resolution: '0.5km – 2km',
    apiType: 'GEOTIFF',
    freeAccess: true,
    endpointUrl: 'https://cdn.star.nesdis.noaa.gov/GOES19/ABI/FD/GEOCOLOR/latest.jpg',
    documentationUrl: 'https://www.star.nesdis.noaa.gov/goes/',
    attribution: 'NOAA / NESDIS / STAR',
  },
  {
    id: 'usgs-landsat',
    name: 'USGS / NASA Landsat 8 & 9 (M2M & Cloud Optimized)',
    provider: 'U.S. Geological Survey (USGS)',
    description:
      'Längste kontinuierliche Erdbeobachtungsreihe der Menschheit (seit 1972). Frei zugänglich über USGS Machine-to-Machine (M2M) API und AWS Open Data Registry.',
    coverage: 'Globale Landmassen',
    updateFrequency: 'Alle 8 Tage (Landsat 8 + 9 kombiniert)',
    resolution: '15m (Pan) / 30m (Multispektral) / 100m (Thermal)',
    apiType: 'REST / STAC',
    freeAccess: true,
    endpointUrl: 'https://m2m.cr.usgs.gov/api/api/json/stable/',
    documentationUrl: 'https://www.usgs.gov/landsat-missions',
    attribution: 'USGS / NASA Landsat Program',
  },
];

interface SatelliteReconnaissanceProps {
  offlineMode?: boolean;
  isVisible?: boolean;
}

type MeasureMode = 'navigate' | 'distance' | 'area';

function buildSafePopupNode(title: string, lines: string[], linkUrl?: string): HTMLElement {
  const container = document.createElement('div');
  container.style.fontFamily = 'monospace';
  container.style.fontSize = '11px';
  container.style.maxWidth = '240px';

  const badge = document.createElement('div');
  badge.textContent = '[LIVE-WISSENSCHAFTS-API]';
  badge.style.color = '#0e7490';
  badge.style.fontWeight = '700';
  badge.style.fontSize = '10px';
  badge.style.marginBottom = '3px';
  container.appendChild(badge);

  const heading = document.createElement('div');
  heading.textContent = title;
  heading.style.fontWeight = '700';
  heading.style.marginBottom = '4px';
  container.appendChild(heading);

  for (const line of lines) {
    const p = document.createElement('div');
    p.textContent = line;
    p.style.marginBottom = '2px';
    container.appendChild(p);
  }

  if (linkUrl && linkUrl.startsWith('https://')) {
    const anchor = document.createElement('a');
    anchor.href = linkUrl;
    anchor.target = '_blank';
    anchor.rel = 'noreferrer';
    anchor.textContent = 'Primärquelle öffnen ↗';
    anchor.style.color = '#047857';
    anchor.style.display = 'inline-block';
    anchor.style.marginTop = '4px';
    container.appendChild(anchor);
  }

  return container;
}

export const SatelliteReconnaissance: React.FC<SatelliteReconnaissanceProps> = ({
  offlineMode = false,
  isVisible = true,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const currentTileLayerRef = useRef<L.TileLayer | null>(null);
  const hybridOverlayRef = useRef<L.TileLayer | null>(null);
  const usgsLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const eonetLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const measureLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const coordCopyTimerRef = useRef<number | null>(null);
  const measureModeRef = useRef<MeasureMode>('navigate');

  const [activeLayerId, setActiveLayerId] = useState<string>('esri-imagery');
  const [showHybridLabels, setShowHybridLabels] = useState<boolean>(true);
  const [selectedApiInfo, setSelectedApiInfo] = useState<SatelliteApiInfo>(SATELLITE_APIS[0]);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [copiedCoords, setCopiedCoords] = useState<boolean>(false);

  // Multi-temporal NASA GIBS state (Default: Today - 2 days UTC)
  const [gibsDate, setGibsDate] = useState<string>(() => getUtcDateDaysAgo(2));
  const [gibsDaysAgo, setGibsDaysAgo] = useState<number>(2);
  const [layerOpacity, setLayerOpacity] = useState<number>(1.0);

  // Interactive GIS Measurement Tool state
  const [measureMode, setMeasureMode] = useState<MeasureMode>('navigate');
  const [measurePoints, setMeasurePoints] = useState<GeoPoint[]>([]);
  const [geoJsonExportStatus, setGeoJsonExportStatus] = useState<string | null>(null);

  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number; zoom: number }>({
    lat: 52.52,
    lng: 13.405,
    zoom: 6,
  });

  // Live Science Event Overlays (USGS Earthquakes + NASA EONET v3)
  const [showUsgsOverlay, setShowUsgsOverlay] = useState<boolean>(false);
  const [showEonetOverlay, setShowEonetOverlay] = useState<boolean>(false);
  const [usgsEvents, setUsgsEvents] = useState<UsgsEarthquakeEvent[]>([]);
  const [eonetEvents, setEonetEvents] = useState<NasaEonetEvent[]>([]);
  const [scienceLoading, setScienceLoading] = useState<boolean>(false);
  const [scienceError, setScienceError] = useState<string | null>(null);

  const activeMapLayerInfo =
    SATELLITE_APIS.find((a) => a.id === activeLayerId) || SATELLITE_APIS[0];

  useEffect(() => {
    measureModeRef.current = measureMode;
  }, [measureMode]);

  const presetLocations = [
    { name: 'Berlin (Deutschland)', lat: 52.52, lng: 13.405, zoom: 12 },
    { name: 'Frankfurt am Main', lat: 50.1109, lng: 8.6821, zoom: 12 },
    { name: 'Alpen / Zugspitze', lat: 47.4211, lng: 10.9853, zoom: 11 },
    { name: 'Ostsee / Bornholm', lat: 55.15, lng: 14.95, zoom: 8 },
    { name: 'Kiew (Ukraine)', lat: 50.4501, lng: 30.5234, zoom: 11 },
    { name: 'Suezkanal (Ägypten)', lat: 30.5852, lng: 32.2654, zoom: 10 },
    { name: 'Tokio (Japan)', lat: 35.6762, lng: 139.6503, zoom: 11 },
    { name: 'New York (USA)', lat: 40.7128, lng: -74.006, zoom: 11 },
  ];

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [mapCenter.lat, mapCenter.lng],
      zoom: mapCenter.zoom,
      maxZoom: 18,
      minZoom: 2,
      zoomControl: true,
      attributionControl: true,
    });

    map.on('moveend', () => {
      const center = map.getCenter();
      setMapCenter({
        lat: Number(center.lat.toFixed(5)),
        lng: Number(center.lng.toFixed(5)),
        zoom: map.getZoom(),
      });
    });

    map.on('click', (evt: L.LeafletMouseEvent) => {
      if (measureModeRef.current === 'navigate') return;
      const clickedPoint: GeoPoint = {
        lat: Number(evt.latlng.lat.toFixed(5)),
        lng: Number(evt.latlng.lng.toFixed(5)),
      };
      setMeasurePoints((prev) => [...prev, clickedPoint]);
    });

    usgsLayerGroupRef.current = L.layerGroup().addTo(map);
    eonetLayerGroupRef.current = L.layerGroup().addTo(map);
    measureLayerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (coordCopyTimerRef.current !== null) window.clearTimeout(coordCopyTimerRef.current);
      map.remove();
      mapInstanceRef.current = null;
      currentTileLayerRef.current = null;
      hybridOverlayRef.current = null;
      usgsLayerGroupRef.current = null;
      eonetLayerGroupRef.current = null;
      measureLayerGroupRef.current = null;
    };
  }, []);

  // Recompute map layout when tab becomes visible
  useEffect(() => {
    if (isVisible && mapInstanceRef.current) {
      window.setTimeout(() => {
        mapInstanceRef.current?.invalidateSize();
      }, 50);
    }
  }, [isVisible]);

  // Synchronize external tile layers with offlineMode, activeLayerId, gibsDate, and layerOpacity
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (offlineMode) {
      if (currentTileLayerRef.current) {
        map.removeLayer(currentTileLayerRef.current);
        currentTileLayerRef.current = null;
      }
      if (hybridOverlayRef.current) {
        map.removeLayer(hybridOverlayRef.current);
        hybridOverlayRef.current = null;
      }
      return;
    }

    const layerApi = SATELLITE_APIS.find((a) => a.id === activeLayerId) || SATELLITE_APIS[0];
    if (layerApi.tileLayerUrl) {
      if (currentTileLayerRef.current) {
        map.removeLayer(currentTileLayerRef.current);
      }
      const maxZoom = layerApi.maxZoom ?? 18;
      const resolvedUrl = layerApi.supportsTemporalDate
        ? layerApi.tileLayerUrl.replace('{date}', gibsDate)
        : layerApi.tileLayerUrl;

      const newLayer = L.tileLayer(resolvedUrl, {
        attribution: layerApi.attribution,
        maxZoom,
        opacity: layerOpacity,
      }).addTo(map);
      currentTileLayerRef.current = newLayer;

      if (map.getZoom() > maxZoom) {
        map.setZoom(maxZoom);
      }
    }

    if (!hybridOverlayRef.current) {
      hybridOverlayRef.current = L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png',
        {
          subdomains: 'abcd',
          maxZoom: 18,
          opacity: 0.8,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>',
        }
      );
    }

    if (showHybridLabels) {
      if (!map.hasLayer(hybridOverlayRef.current)) {
        hybridOverlayRef.current.addTo(map);
      }
      hybridOverlayRef.current.bringToFront();
    } else if (map.hasLayer(hybridOverlayRef.current)) {
      map.removeLayer(hybridOverlayRef.current);
    }
  }, [offlineMode, activeLayerId, showHybridLabels, gibsDate]);

  // Smoothly update tile layer opacity without reloading tiles
  useEffect(() => {
    if (currentTileLayerRef.current) {
      currentTileLayerRef.current.setOpacity(layerOpacity);
    }
  }, [layerOpacity]);

  // Render interactive measurement vertices, polyline, and polygon on Leaflet map
  useEffect(() => {
    const group = measureLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (measurePoints.length === 0) return;

    const latLngs: [number, number][] = measurePoints.map((p) => [p.lat, p.lng]);

    if (measureMode === 'area' && latLngs.length >= 3) {
      L.polygon(latLngs, {
        color: '#10b981',
        fillColor: '#10b981',
        fillOpacity: 0.2,
        weight: 2,
      }).addTo(group);
    } else if (latLngs.length >= 2) {
      L.polyline(latLngs, {
        color: '#34d399',
        weight: 2.5,
        dashArray: '6, 4',
      }).addTo(group);
    }

    measurePoints.forEach((pt, idx) => {
      const marker = L.circleMarker([pt.lat, pt.lng], {
        radius: 5,
        color: '#ffffff',
        fillColor: '#10b981',
        fillOpacity: 1,
        weight: 2,
      });
      marker.bindTooltip(`P${idx + 1}`, { permanent: true, direction: 'top', offset: [0, -6] });
      marker.addTo(group);
    });
  }, [measurePoints, measureMode]);

  // Fetch USGS Earthquakes via allowlisted backend proxy (strictly gated by offlineMode)
  const loadUsgsEvents = async () => {
    if (offlineMode) {
      setScienceError('Bunker-Modus aktiv: USGS Erdbeben-Abruf ist gesperrt.');
      return;
    }
    setScienceLoading(true);
    setScienceError(null);
    try {
      const res = await fetch('/api/science/earthquakes?minMag=4.5');
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !Array.isArray(json.data)) {
        throw new Error(json?.error || `USGS-Proxyfehler (HTTP ${res.status})`);
      }
      setUsgsEvents(json.data as UsgsEarthquakeEvent[]);
    } catch (err) {
      setScienceError(err instanceof Error ? err.message : 'USGS-Feed konnte nicht geladen werden.');
    } finally {
      setScienceLoading(false);
    }
  };

  // Fetch NASA EONET v3 Events via allowlisted backend proxy (strictly gated by offlineMode)
  const loadEonetEvents = async () => {
    if (offlineMode) {
      setScienceError('Bunker-Modus aktiv: NASA EONET Abruf ist gesperrt.');
      return;
    }
    setScienceLoading(true);
    setScienceError(null);
    try {
      const res = await fetch('/api/science/eonet?limit=25');
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !Array.isArray(json.data)) {
        throw new Error(json?.error || `NASA-EONET-Proxyfehler (HTTP ${res.status})`);
      }
      setEonetEvents(json.data as NasaEonetEvent[]);
    } catch (err) {
      setScienceError(err instanceof Error ? err.message : 'NASA EONET Feed konnte nicht geladen werden.');
    } finally {
      setScienceLoading(false);
    }
  };

  const handleToggleUsgs = () => {
    if (!showUsgsOverlay) {
      if (offlineMode) {
        setScienceError('Bunker-Modus aktiv: Live-Wissenschafts-Overlays sind gesperrt.');
        return;
      }
      setShowUsgsOverlay(true);
      if (usgsEvents.length === 0) {
        void loadUsgsEvents();
      }
    } else {
      setShowUsgsOverlay(false);
    }
  };

  const handleToggleEonet = () => {
    if (!showEonetOverlay) {
      if (offlineMode) {
        setScienceError('Bunker-Modus aktiv: Live-Wissenschafts-Overlays sind gesperrt.');
        return;
      }
      setShowEonetOverlay(true);
      if (eonetEvents.length === 0) {
        void loadEonetEvents();
      }
    } else {
      setShowEonetOverlay(false);
    }
  };

  // Render USGS markers on Leaflet map
  useEffect(() => {
    const group = usgsLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showUsgsOverlay || offlineMode) return;

    for (const eq of usgsEvents) {
      const radius = Math.max(6, Math.min(18, eq.magnitude * 2.4));
      const color = eq.magnitude >= 6 ? '#f43f5e' : eq.magnitude >= 5 ? '#f97316' : '#eab308';
      const marker = L.circleMarker([eq.lat, eq.lng], {
        radius,
        color,
        fillColor: color,
        fillOpacity: 0.45,
        weight: 2,
      });
      marker.bindPopup(
        buildSafePopupNode(
          `USGS M${eq.magnitude.toFixed(1)} – ${eq.place}`,
          [
            `Tiefe: ${eq.depthKm.toFixed(1)} km`,
            `Zeit (UTC): ${eq.timeIso}`,
            `Koordinaten: ${formatCoordinate(eq.lat, 'N', 'S')}, ${formatCoordinate(eq.lng, 'E', 'W')}`,
            eq.tsunami ? 'Tsunami-Hinweis: Aktiv' : 'Tsunami-Hinweis: Nein',
          ],
          eq.url
        )
      );
      marker.addTo(group);
    }
  }, [showUsgsOverlay, usgsEvents, offlineMode]);

  // Render NASA EONET markers on Leaflet map
  useEffect(() => {
    const group = eonetLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showEonetOverlay || offlineMode) return;

    for (const ev of eonetEvents) {
      const marker = L.circleMarker([ev.lat, ev.lng], {
        radius: 7,
        color: '#22d3ee',
        fillColor: '#06b6d4',
        fillOpacity: 0.55,
        weight: 2,
      });
      marker.bindPopup(
        buildSafePopupNode(
          `NASA EONET – ${ev.title}`,
          [
            `Kategorie: ${ev.category}`,
            `Zeitpunkt: ${ev.dateIso}`,
            `Koordinaten: ${formatCoordinate(ev.lat, 'N', 'S')}, ${formatCoordinate(ev.lng, 'E', 'W')}`,
          ],
          ev.link
        )
      );
      marker.addTo(group);
    }
  }, [showEonetOverlay, eonetEvents, offlineMode]);

  const handleSelectLayer = (api: SatelliteApiInfo) => {
    setSelectedApiInfo(api);
    if (!api.tileLayerUrl) return;
    setActiveLayerId(api.id);
  };

  const applyDaysAgo = (days: number) => {
    const clamped = Math.max(2, Math.min(365, days));
    setGibsDaysAgo(clamped);
    setGibsDate(getUtcDateDaysAgo(clamped));
  };

  const handleDateInputChange = (val: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return;
    setGibsDate(val);
    const diffDays = Math.round((Date.now() - new Date(`${val}T00:00:00Z`).getTime()) / 86_400_000);
    if (Number.isFinite(diffDays)) {
      setGibsDaysAgo(Math.max(2, Math.min(365, diffDays)));
    }
  };

  const flyToLocation = (lat: number, lng: number, zoom: number) => {
    if (!mapInstanceRef.current) return;
    const maxZoom = activeMapLayerInfo.maxZoom ?? 18;
    mapInstanceRef.current.flyTo([lat, lng], Math.min(zoom, maxZoom), {
      duration: 1.5,
    });
  };

  const copyUrl = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedUrl(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  // Active reference point for Live Coordinate Converter (last measured point or map center)
  const activeRefPoint: GeoPoint =
    measurePoints.length > 0 ? measurePoints[measurePoints.length - 1] : { lat: mapCenter.lat, lng: mapCenter.lng };
  const refDecimal = `${formatCoordinate(activeRefPoint.lat, 'N', 'S')}, ${formatCoordinate(activeRefPoint.lng, 'E', 'W')}`;
  const refDms = `${decimalToDms(activeRefPoint.lat, true)}, ${decimalToDms(activeRefPoint.lng, false)}`;
  const refUtm = latLngToUtm(activeRefPoint.lat, activeRefPoint.lng);

  const copyConvertedCoords = async () => {
    const text = `WGS84: ${refDecimal} | DMS: ${refDms} | UTM: ${refUtm ? refUtm.formatted : 'N/A'}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCoords(true);
      if (coordCopyTimerRef.current !== null) window.clearTimeout(coordCopyTimerRef.current);
      coordCopyTimerRef.current = window.setTimeout(() => {
        setCopiedCoords(false);
        coordCopyTimerRef.current = null;
      }, 2000);
    } catch {
      setCopiedCoords(false);
    }
  };

  // Live GIS measurement metrics
  const measuredDistanceKm =
    measureMode === 'area' && measurePoints.length >= 3
      ? computePolylineDistanceKm([...measurePoints, measurePoints[0]])
      : computePolylineDistanceKm(measurePoints);
  const measuredDistanceNm = kmToNauticalMiles(measuredDistanceKm);
  const measuredAreaKm2 = measureMode === 'area' && measurePoints.length >= 3 ? computePolygonAreaKm2(measurePoints) : 0;

  const handleExportGeoJson = async () => {
    try {
      const fc = await buildGeoJsonFeatureCollection({
        usgsEvents: showUsgsOverlay && !offlineMode ? usgsEvents : [],
        eonetEvents: showEonetOverlay && !offlineMode ? eonetEvents : [],
        measurePoints,
        measureMode,
      });
      triggerFileDownload(
        `aegis-earth-observation-${new Date().toISOString().slice(0, 10)}.geojson`,
        JSON.stringify(fc, null, 2),
        'application/geo+json;charset=utf-8'
      );
      setGeoJsonExportStatus(
        `GeoJSON exportiert (${fc.metadata.featureCount} Features, SHA-256: ${fc.metadata.sha256.slice(0, 12)}…)`
      );
    } catch {
      setGeoJsonExportStatus('GeoJSON-Export fehlgeschlagen.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
            <Globe2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-mono text-sm font-bold text-white tracking-wider flex flex-wrap items-center gap-2">
              <span>ERDBEOBACHTUNG & GIS-WORKBENCH</span>
              <ProvenanceBadge tag="LIVE-WISSENSCHAFTS-API" compact />
            </h3>
            <p className="text-xs text-slate-400">
              Multi-temporale NASA-GIBS-Zeitreisen, Haversine-/Flächen-Messwerkzeug, WGS84/DMS/UTM-Konverter, USGS/EONET-Feeds & RFC-7946 GeoJSON-Export.
            </p>
          </div>
        </div>

        {/* Export GeoJSON Button */}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={handleExportGeoJson}
            className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 text-emerald-300 font-mono text-xs font-bold flex items-center space-x-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>GEOJSON EXPORT (RFC-7946)</span>
          </button>
        </div>
      </div>

      {geoJsonExportStatus && (
        <div className="px-4 py-2 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 font-mono text-xs">
          {geoJsonExportStatus}
        </div>
      )}

      {/* Main Interactive Map & GIS Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Map (8 cols) */}
        <div className="lg:col-span-8 bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col">
          {/* Map Top Bar: Active Layer + Science Overlays */}
          <div className="bg-slate-950 px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
            <div className="flex items-center space-x-2">
              <span className="text-emerald-400 font-bold">{activeMapLayerInfo.name}</span>
              <span className="text-slate-500">|</span>
              <span className="text-slate-400">{activeMapLayerInfo.resolution}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleToggleUsgs}
                disabled={offlineMode || scienceLoading}
                className={`px-2.5 py-1 rounded border transition text-[11px] flex items-center space-x-1 disabled:opacity-40 ${
                  showUsgsOverlay
                    ? 'bg-orange-500/20 text-orange-300 border-orange-500/50 font-bold'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                <Activity className="w-3 h-3" />
                <span>USGS {showUsgsOverlay ? `(${usgsEvents.length})` : 'AUS'}</span>
              </button>

              <button
                onClick={handleToggleEonet}
                disabled={offlineMode || scienceLoading}
                className={`px-2.5 py-1 rounded border transition text-[11px] flex items-center space-x-1 disabled:opacity-40 ${
                  showEonetOverlay
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 font-bold'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                <Flame className="w-3 h-3" />
                <span>EONET {showEonetOverlay ? `(${eonetEvents.length})` : 'AUS'}</span>
              </button>

              {scienceLoading && <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin" />}

              <button
                onClick={() => setShowHybridLabels((prev) => !prev)}
                className={`px-2.5 py-1 rounded border transition text-[11px] ${
                  showHybridLabels
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                    : 'bg-slate-900 text-slate-500 border-slate-800'
                }`}
              >
                LABELS {showHybridLabels ? 'AN' : 'AUS'}
              </button>
            </div>
          </div>

          {/* Interactive GIS Measurement Toolbar */}
          <div className="bg-slate-950/95 px-4 py-2 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500 text-[10px] mr-1">GIS-WERKZEUG:</span>
              <button
                onClick={() => setMeasureMode('navigate')}
                className={`px-2 py-1 rounded border flex items-center space-x-1 transition ${
                  measureMode === 'navigate'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                <Navigation className="w-3 h-3" />
                <span>Navigation</span>
              </button>
              <button
                onClick={() => setMeasureMode('distance')}
                className={`px-2 py-1 rounded border flex items-center space-x-1 transition ${
                  measureMode === 'distance'
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 font-bold'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                <Ruler className="w-3 h-3" />
                <span>Distanz (Polyline)</span>
              </button>
              <button
                onClick={() => setMeasureMode('area')}
                className={`px-2 py-1 rounded border flex items-center space-x-1 transition ${
                  measureMode === 'area'
                    ? 'bg-violet-500/20 text-violet-300 border-violet-500/50 font-bold'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                <Pentagon className="w-3 h-3" />
                <span>Fläche (Polygon)</span>
              </button>

              {measurePoints.length > 0 && (
                <>
                  <button
                    onClick={() => setMeasurePoints((prev) => prev.slice(0, -1))}
                    className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-amber-300 border border-slate-800 flex items-center space-x-1"
                    title="Letzten Messpunkt rückgängig machen"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span>Undo</span>
                  </button>
                  <button
                    onClick={() => setMeasurePoints([])}
                    className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-rose-300 border border-slate-800 flex items-center space-x-1"
                    title="Alle Messpunkte leeren"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </>
              )}
            </div>

            {/* Live Measurement Readout */}
            <div className="flex items-center space-x-3 text-[11px]">
              <span className="text-slate-400">Punkte: <strong className="text-white">{measurePoints.length}</strong></span>
              {measurePoints.length >= 2 && (
                <span className="text-cyan-300 font-bold">
                  {measureMode === 'area' ? 'Umfang' : 'Distanz'}: {measuredDistanceKm.toFixed(2)} km ({measuredDistanceNm.toFixed(2)} nm)
                </span>
              )}
              {measureMode === 'area' && measurePoints.length >= 3 && (
                <span className="text-violet-300 font-bold">
                  Fläche: {measuredAreaKm2.toFixed(2)} km²
                </span>
              )}
            </div>
          </div>

          {scienceError && (
            <div className="px-4 py-2 bg-rose-950/50 border-b border-rose-500/40 text-rose-300 font-mono text-[11px]">
              WISSENSCHAFTS-OVERLAY: {scienceError}
            </div>
          )}

          {/* Preset Location Quick Jump Bar */}
          <div className="bg-slate-950/90 px-3 py-1.5 border-b border-slate-800 flex items-center space-x-1.5 overflow-x-auto text-[11px] font-mono text-slate-400">
            <span className="text-slate-500 text-[10px] shrink-0 mr-1 flex items-center space-x-1">
              <MapPin className="w-3 h-3 text-emerald-400" />
              <span>SCHNELLNAVIGATION:</span>
            </span>
            {presetLocations.map((loc, idx) => (
              <button
                key={idx}
                onClick={() => flyToLocation(loc.lat, loc.lng, loc.zoom)}
                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 hover:text-white border border-slate-800 whitespace-nowrap transition"
              >
                {loc.name}
              </button>
            ))}
          </div>

          {/* Leaflet Map DOM Element */}
          <div className={`relative aspect-[16/10] w-full bg-slate-950 ${measureMode !== 'navigate' ? 'cursor-crosshair' : ''}`}>
            <div ref={mapContainerRef} className="w-full h-full z-10" />

            {offlineMode && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 bg-amber-950/90 border border-amber-500/50 px-3 py-1.5 rounded-lg text-center font-mono text-[11px] text-amber-300">
                BUNKER-MODUS: Externe Kacheln & USGS/EONET pausiert – lokale GIS-Messung & GeoJSON-Export weiter aktiv.
              </div>
            )}

            <div className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center">
              <div className="w-10 h-10 border border-emerald-500/30 rounded-full flex items-center justify-center">
                <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full shadow-[0_0_8px_#10b981]"></div>
              </div>
            </div>

            <div className="absolute bottom-3 left-3 z-20 bg-slate-950/85 backdrop-blur border border-slate-800 px-3 py-1.5 rounded-lg text-[10px] font-mono text-slate-400 pointer-events-none">
              <span>EPSG:3857 • ZOOM: {mapCenter.zoom}x</span>
              <span className="mx-2">•</span>
              <span className="text-emerald-400">
                {measureMode === 'navigate'
                  ? 'NAVIGATIONSMODUS'
                  : measureMode === 'distance'
                  ? 'KLICK AUF KARTE FÜR DISTANZ-PUNKTE'
                  : 'KLICK AUF KARTE FÜR POLYGON-ECKPUNKTE'}
              </span>
            </div>
          </div>

          {/* Mandatory Open-Data Map Attribution Bar */}
          <div className="bg-slate-950/95 px-4 py-1.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-400">
            <span>
              Karten- &amp; Geodaten-Attribution:{' '}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 hover:underline"
              >
                © OpenStreetMap contributors (ODbL)
              </a>{' '}
              • © CARTO • Esri World Imagery • NASA GIBS / EONET • USGS
            </span>
            <span className="text-slate-500">Leaflet (BSD-2-Clause)</span>
          </div>

          {/* Multi-Temporal NASA GIBS Date Slider & Layer Opacity Controls */}
          <div className="bg-slate-950 px-4 py-3 border-t border-slate-800 space-y-3 font-mono text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-slate-400 text-[11px]">LAYER-DECKKRAFT (OPACITY):</span>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={layerOpacity}
                  onChange={(e) => setLayerOpacity(Number(e.target.value))}
                  className="w-28 accent-emerald-500"
                />
                <span className="text-emerald-300 font-bold w-10">{Math.round(layerOpacity * 100)}%</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-500 text-[10px]">KARTENEBENE:</span>
                {SATELLITE_APIS.filter((a) => a.tileLayerUrl).map((api) => {
                  const isSelected = activeLayerId === api.id;
                  return (
                    <button
                      key={api.id}
                      onClick={() => handleSelectLayer(api)}
                      className={`px-2.5 py-1 rounded border transition text-[11px] ${
                        isSelected
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {api.id === 'esri-imagery'
                        ? 'Esri World Imagery'
                        : api.id === 'nasa-gibs-modis'
                        ? 'NASA GIBS MODIS (Zeitreihe)'
                        : 'NASA Black Marble'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Temporal Date Slider (Active for NASA GIBS MODIS, always visible to jump directly into temporal mode) */}
            <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center space-x-2 text-cyan-300 font-bold">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>NASA GIBS MULTI-TEMPORALER ZEITREGLER (UTC):</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-cyan-500/40 text-white">
                    {gibsDate}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: '-2 Tage', days: 2 },
                    { label: '-7 Tage', days: 7 },
                    { label: '-30 Tage', days: 30 },
                    { label: '-1 Jahr', days: 365 },
                  ].map((preset) => (
                    <button
                      key={preset.days}
                      onClick={() => {
                        applyDaysAgo(preset.days);
                        setActiveLayerId('nasa-gibs-modis');
                        setSelectedApiInfo(SATELLITE_APIS[1]);
                      }}
                      className={`px-2 py-0.5 rounded border text-[10px] transition ${
                        gibsDaysAgo === preset.days && activeLayerId === 'nasa-gibs-modis'
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 font-bold'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  <input
                    type="date"
                    value={gibsDate}
                    max={getUtcDateDaysAgo(2)}
                    onChange={(e) => {
                      handleDateInputChange(e.target.value);
                      setActiveLayerId('nasa-gibs-modis');
                      setSelectedApiInfo(SATELLITE_APIS[1]);
                    }}
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-[10px] text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
              <div className="flex items-center space-x-3 text-[10px] text-slate-400">
                <span>-365T</span>
                <input
                  type="range"
                  min={2}
                  max={365}
                  value={367 - gibsDaysAgo}
                  onChange={(e) => {
                    const days = 367 - Number(e.target.value);
                    applyDaysAgo(days);
                    setActiveLayerId('nasa-gibs-modis');
                    setSelectedApiInfo(SATELLITE_APIS[1]);
                  }}
                  className="flex-1 accent-cyan-500"
                />
                <span>-2T (UTC)</span>
              </div>
            </div>

            {/* Live Coordinate Converter (WGS84 Decimal / DMS / UTM) */}
            <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-emerald-400">
                  LIVE-KOORDINATEN-KONVERTER ({measurePoints.length > 0 ? `MESSPUNKT P${measurePoints.length}` : 'KARTENZENTRUM'})
                </span>
                <button
                  type="button"
                  onClick={copyConvertedCoords}
                  className="px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px] flex items-center space-x-1 transition"
                >
                  {copiedCoords ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCoords ? 'KOPIERT' : 'ALLE FORMATE KOPIEREN'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-[9px] text-slate-500 block">WGS84 DEZIMALGRAD</span>
                  <span className="text-emerald-300 font-bold">{refDecimal}</span>
                </div>
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-[9px] text-slate-500 block">DMS (GRAD / MIN / SEK)</span>
                  <span className="text-cyan-300 font-bold">{refDms}</span>
                </div>
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-[9px] text-slate-500 block">UTM (ZONE / OST / NORD)</span>
                  <span className="text-violet-300 font-bold">
                    {refUtm ? refUtm.formatted : 'Außerhalb UTM (80°S–84°N)'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: API Catalog & NOAA Live Feed Display (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Selected API Details Card */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] text-emerald-400 font-bold uppercase block">
                  {selectedApiInfo.provider}
                </span>
                <h4 className="text-sm font-bold text-white font-sans mt-0.5">
                  {selectedApiInfo.name}
                </h4>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                {selectedApiInfo.apiType}
              </span>
            </div>

            <p className="text-slate-300 font-sans text-xs leading-relaxed">
              {selectedApiInfo.description}
            </p>

            <div className="space-y-1.5 text-[11px] text-slate-400 pt-1">
              <div className="flex justify-between">
                <span>Abdeckung:</span>
                <span className="text-slate-200">{selectedApiInfo.coverage}</span>
              </div>
              <div className="flex justify-between">
                <span>Aktualisierung:</span>
                <span className="text-emerald-400 font-bold">{selectedApiInfo.updateFrequency}</span>
              </div>
              <div className="flex justify-between">
                <span>Auflösung:</span>
                <span className="text-white font-bold">{selectedApiInfo.resolution}</span>
              </div>
              <div className="flex justify-between">
                <span>Zugang:</span>
                <span className="text-emerald-400 font-bold">Kostenlos / Open Data</span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              <span className="text-slate-400 text-[10px] block">SCHNITTSTELLEN-ENDPUNKT / URL:</span>
              <div className="p-2 bg-slate-950 rounded border border-slate-800 text-emerald-300 font-mono text-[10px] break-all select-all flex items-center justify-between gap-2">
                <span className="truncate">{selectedApiInfo.endpointUrl}</span>
                <button
                  onClick={() => copyUrl(selectedApiInfo.endpointUrl)}
                  className="p-1 hover:text-white shrink-0"
                  title="URL kopieren"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              <a
                href={selectedApiInfo.documentationUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center space-x-1 text-emerald-400 hover:underline text-[11px] pt-1"
              >
                <span>Offizielle API-Dokumentation & Entwickler-Portal</span>
                <ExternalLink className="w-3 h-3 ml-0.5" />
              </a>
            </div>
          </div>

          {/* NOAA GOES Geostationary Earth Live Feed Card */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="text-white font-bold flex items-center space-x-1.5">
                <CloudRain className="w-4 h-4 text-emerald-400" />
                <span>NOAA GOES-19 LIVE FULL-DISK (35.786 KM)</span>
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                10-MIN INTERVALL
              </span>
            </div>

            <div className="relative aspect-square w-full rounded-lg overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center">
              {offlineMode ? (
                <div className="p-4 text-center font-mono text-[11px] text-amber-300">
                  OFFLINE-MODUS: Externer NOAA GOES-19 Live-Bildabruf pausiert.
                </div>
              ) : (
                <img
                  src="https://cdn.star.nesdis.noaa.gov/GOES19/ABI/FD/GEOCOLOR/latest.jpg"
                  alt="NOAA GOES-19 Geostationary Full Disk Live"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              )}
              <div className="absolute bottom-2 left-2 right-2 bg-slate-950/80 backdrop-blur px-2.5 py-1 rounded text-[10px] text-slate-400 flex items-center justify-between">
                <span>GOES-EAST (GOES-19) ABI COLOR</span>
                <span className="text-emerald-400 font-bold">LIVE-WISSENSCHAFTS-API</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 font-sans">
              Geostationäre Aufnahme der gesamten sichtbaren Erdhalbkugel (Atlantik, Amerika) zur Überwachung von Wirbelstürmen, Jetstreams und globaler Bewölkung.
            </p>
          </div>

          {/* List of other APIs */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl space-y-2 font-mono text-xs">
            <span className="text-slate-400 font-bold block mb-1">ALLE VERFÜGBAREN SAT-APIS:</span>
            <div className="space-y-1.5">
              {SATELLITE_APIS.map((api) => (
                <div
                  key={api.id}
                  onClick={() => handleSelectLayer(api)}
                  className={`p-2 rounded border cursor-pointer transition flex items-center justify-between ${
                    selectedApiInfo.id === api.id
                      ? 'bg-slate-950 border-emerald-500/50 text-white'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="font-bold text-[11px] truncate">{api.name}</span>
                  <span className="text-[10px] text-emerald-400 shrink-0">{api.apiType}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
