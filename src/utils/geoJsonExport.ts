import type { NasaEonetEvent, ProvenanceTag, UsgsEarthquakeEvent } from '../types/intel';
import { computeSha256Hex } from './cryptoEngine';
import {
  computePolygonAreaKm2,
  computePolylineDistanceKm,
  GeoPoint,
  kmToNauticalMiles,
} from './gisMath';

export interface GeoJsonFeature {
  type: 'Feature';
  id?: string;
  geometry:
    | { type: 'Point'; coordinates: [number, number] | [number, number, number] }
    | { type: 'LineString'; coordinates: [number, number][] }
    | { type: 'Polygon'; coordinates: [number, number][][] };
  properties: Record<string, unknown>;
}

export interface GeoJsonFeatureCollectionExport {
  type: 'FeatureCollection';
  metadata: {
    standard: 'RFC-7946';
    exportedAtUtc: string;
    provenance: ProvenanceTag[];
    featureCount: number;
    sha256: string;
  };
  features: GeoJsonFeature[];
}

export interface BuildGeoJsonParams {
  usgsEvents?: UsgsEarthquakeEvent[];
  eonetEvents?: NasaEonetEvent[];
  measurePoints?: GeoPoint[];
  measureMode?: 'navigate' | 'distance' | 'area';
  exportedAtUtc?: string;
}

/**
 * Builds an RFC-7946 compliant GeoJSON FeatureCollection with [longitude, latitude] ordering
 * and a reproducible SHA-256 digest over the canonical features & metadata payload.
 */
export async function buildGeoJsonFeatureCollection(
  params: BuildGeoJsonParams
): Promise<GeoJsonFeatureCollectionExport> {
  const exportedAtUtc = params.exportedAtUtc ?? new Date().toISOString();
  const usgsEvents = params.usgsEvents ?? [];
  const eonetEvents = params.eonetEvents ?? [];
  const measurePoints = params.measurePoints ?? [];
  const measureMode = params.measureMode ?? 'navigate';

  const features: GeoJsonFeature[] = [];
  const provenanceSet = new Set<ProvenanceTag>();

  for (const eq of usgsEvents) {
    provenanceSet.add(eq.provenance);
    features.push({
      type: 'Feature',
      id: `usgs:${eq.id}`,
      geometry: {
        type: 'Point',
        // RFC-7946 order: [longitude, latitude, elevation(negative depth in meters)]
        coordinates: [eq.lng, eq.lat, Math.round(-eq.depthKm * 1000)],
      },
      properties: {
        layer: 'USGS_EARTHQUAKE',
        title: eq.title,
        place: eq.place,
        magnitude: eq.magnitude,
        depthKm: eq.depthKm,
        timeIso: eq.timeIso,
        tsunami: eq.tsunami,
        url: eq.url,
        provenance: eq.provenance,
      },
    });
  }

  for (const ev of eonetEvents) {
    provenanceSet.add(ev.provenance);
    features.push({
      type: 'Feature',
      id: `eonet:${ev.id}`,
      geometry: {
        type: 'Point',
        coordinates: [ev.lng, ev.lat],
      },
      properties: {
        layer: 'NASA_EONET',
        title: ev.title,
        category: ev.category,
        categoryId: ev.categoryId,
        dateIso: ev.dateIso,
        link: ev.link,
        provenance: ev.provenance,
      },
    });
  }

  if (measurePoints.length > 0) {
    provenanceSet.add('LOKALE SIMULATION / DEMO');

    measurePoints.forEach((pt, idx) => {
      features.push({
        type: 'Feature',
        id: `measure-point:${idx + 1}`,
        geometry: {
          type: 'Point',
          coordinates: [pt.lng, pt.lat],
        },
        properties: {
          layer: 'USER_MEASUREMENT_VERTEX',
          index: idx + 1,
          lat: pt.lat,
          lng: pt.lng,
          provenance: 'LOKALE SIMULATION / DEMO',
        },
      });
    });

    if (measureMode === 'distance' && measurePoints.length >= 2) {
      const distanceKm = Number(computePolylineDistanceKm(measurePoints).toFixed(4));
      features.push({
        type: 'Feature',
        id: 'measure-polyline',
        geometry: {
          type: 'LineString',
          coordinates: measurePoints.map((pt) => [pt.lng, pt.lat]),
        },
        properties: {
          layer: 'USER_DISTANCE_MEASUREMENT',
          distanceKm,
          distanceNm: Number(kmToNauticalMiles(distanceKm).toFixed(4)),
          vertexCount: measurePoints.length,
          formula: 'Haversine (IUGG R=6371.0088 km)',
          provenance: 'LOKALE SIMULATION / DEMO',
        },
      });
    } else if (measureMode === 'area' && measurePoints.length >= 3) {
      const closedRing: [number, number][] = [
        ...measurePoints.map((pt): [number, number] => [pt.lng, pt.lat]),
        [measurePoints[0].lng, measurePoints[0].lat],
      ];
      const closedPoints = [...measurePoints, measurePoints[0]];
      const perimeterKm = Number(computePolylineDistanceKm(closedPoints).toFixed(4));
      const areaKm2 = Number(computePolygonAreaKm2(measurePoints).toFixed(4));

      features.push({
        type: 'Feature',
        id: 'measure-polygon',
        geometry: {
          type: 'Polygon',
          coordinates: [closedRing],
        },
        properties: {
          layer: 'USER_AREA_MEASUREMENT',
          areaKm2,
          perimeterKm,
          perimeterNm: Number(kmToNauticalMiles(perimeterKm).toFixed(4)),
          vertexCount: measurePoints.length,
          formula: 'Spherical Excess (Chamberlain & Duquette)',
          provenance: 'LOKALE SIMULATION / DEMO',
        },
      });
    }
  }

  const provenance =
    provenanceSet.size > 0
      ? Array.from(provenanceSet)
      : (['LOKALE SIMULATION / DEMO'] as ProvenanceTag[]);

  const bodyWithoutHash = {
    type: 'FeatureCollection' as const,
    metadata: {
      standard: 'RFC-7946' as const,
      exportedAtUtc,
      provenance,
      featureCount: features.length,
    },
    features,
  };

  const sha256 = await computeSha256Hex(JSON.stringify(bodyWithoutHash));

  return {
    type: 'FeatureCollection',
    metadata: {
      ...bodyWithoutHash.metadata,
      sha256,
    },
    features,
  };
}
