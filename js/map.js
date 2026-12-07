// Map layer: MapLibre GL JS + OpenFreeMap. Loaded lazily so the list keeps working if the map fails.
import { config } from './config.js';

const TYPE_COLORS = ['match', ['get', 'type'],
  'library', '#2747ff', 'cafe', '#c2410c', 'coworking', '#7c3aed', 'campus', '#0f766e', '#475569'];

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

async function loadStyle() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(config.map.styleUrl, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`style ${res.status}`);
    const style = await res.json();
    // Our attribution control shows the required credits once, permanently (in Polish).
    // TileJSON referenced by `url` would add its own attribution, so inline it without that field.
    await Promise.all(Object.values(style.sources || {}).map(async (s) => {
      delete s.attribution;
      if (!s.url) return;
      try {
        const tj = await (await fetch(s.url, { signal: ctrl.signal })).json();
        for (const k of ['tiles', 'minzoom', 'maxzoom', 'bounds', 'scheme', 'tileSize', 'encoding']) if (tj[k] !== undefined) s[k] = tj[k];
        if (s.tiles) delete s.url;
      } catch { /* keep url; credits may then appear twice */ }
    }));
    return style;
  } finally { clearTimeout(timer); }
}

function toGeoJSON(places) {
  return {
    type: 'FeatureCollection',
    features: places.map((p) => ({
      type: 'Feature',
      id: undefined,
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: {
        id: p.id, name: p.name, type: p.type,
        state: p.status === 'pending' ? 'pending' : (p.reports?.closed > 0 ? 'flagged' : 'ok'),
      },
    })),
  };
}

export async function createMap(container, { onSelect }) {
  if (!hasWebGL()) throw new Error('webgl');
  const [maplibregl, style] = await Promise.all([
    import('../vendor/maplibre-gl/maplibre-gl.mjs'),
    loadStyle(),
  ]);

  const map = new maplibregl.Map({
    container,
    style,
    bounds: config.map.defaultBounds,
    fitBoundsOptions: { padding: 24 },
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    cooperativeGestures: false,
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: config.map.attribution }), 'bottom-right');
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

  let pickMarker = null;
  let userMarker = null;
  let pickCb = null;

  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), 20000);
    map.once('load', () => { clearTimeout(t); resolve(); });
    map.once('error', (e) => { if (!map.loaded()) { clearTimeout(t); reject(e.error || new Error('map')); } });
  });

  map.addSource('places', {
    type: 'geojson',
    data: toGeoJSON([]),
    cluster: true,
    clusterMaxZoom: config.map.clusterMaxZoom,
    clusterRadius: config.map.clusterRadius,
  });

  map.addLayer({
    id: 'clusters', type: 'circle', source: 'places', filter: ['has', 'point_count'],
    paint: {
      'circle-color': '#14161c',
      'circle-radius': ['step', ['get', 'point_count'], 17, 5, 21, 15, 26],
      'circle-stroke-width': 3,
      'circle-stroke-color': '#d9ff3f',
    },
  });
  map.addLayer({
    id: 'cluster-count', type: 'symbol', source: 'places', filter: ['has', 'point_count'],
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true },
    paint: { 'text-color': '#ffffff' },
  });
  map.addLayer({
    id: 'place-halo', type: 'circle', source: 'places', filter: ['==', ['get', 'id'], ''],
    paint: { 'circle-radius': 18, 'circle-color': '#d9ff3f', 'circle-opacity': 0.9 },
  });
  map.addLayer({
    id: 'places', type: 'circle', source: 'places', filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': ['case', ['==', ['get', 'state'], 'flagged'], '#8a8f98', TYPE_COLORS],
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 6, 14, 10],
      'circle-stroke-width': ['case', ['==', ['get', 'state'], 'pending'], 3, 2],
      'circle-stroke-color': ['case', ['==', ['get', 'state'], 'pending'], '#d9ff3f', '#ffffff'],
    },
  });
  map.addLayer({
    id: 'place-labels', type: 'symbol', source: 'places', minzoom: 13.5, filter: ['!', ['has', 'point_count']],
    layout: {
      'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 12,
      'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-max-width': 10, 'text-optional': true,
    },
    paint: { 'text-color': '#14161c', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 },
  });

  map.on('click', 'clusters', async (e) => {
    const f = map.queryRenderedFeatures(e.point, { layers: ['clusters'] })[0];
    if (!f) return;
    try {
      const zoom = await map.getSource('places').getClusterExpansionZoom(f.properties.cluster_id);
      map.easeTo({ center: f.geometry.coordinates, zoom: zoom + 0.3 });
    } catch { map.easeTo({ center: f.geometry.coordinates, zoom: map.getZoom() + 2 }); }
  });
  map.on('click', 'places', (e) => {
    if (pickCb) return;
    const id = e.features?.[0]?.properties?.id;
    if (id) onSelect(id);
  });
  for (const layer of ['clusters', 'places']) {
    map.on('mouseenter', layer, () => { if (!pickCb) map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', layer, () => { if (!pickCb) map.getCanvas().style.cursor = ''; });
  }
  map.on('click', (e) => {
    if (!pickCb) return;
    const { lng, lat } = e.lngLat;
    setPickMarker(lng, lat);
    const cb = pickCb; pickCb = null;
    map.getCanvas().style.cursor = '';
    cb({ lng, lat });
  });

  function setPickMarker(lng, lat) {
    if (!pickMarker) {
      const el = document.createElement('div');
      el.className = 'pick-marker';
      pickMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' });
    }
    pickMarker.setLngLat([lng, lat]).addTo(map);
  }

  return {
    setPlaces(places) { map.getSource('places').setData(toGeoJSON(places)); },
    select(id) { map.setFilter('place-halo', ['==', ['get', 'id'], id || '']); },
    flyTo(lng, lat, zoom) { map.flyTo({ center: [lng, lat], zoom: zoom ?? map.getZoom(), essential: true, duration: 900 }); },
    fitPlaces(places, maxZoom = 13) {
      if (!places.length) return;
      if (places.length === 1) { this.flyTo(places[0].lng, places[0].lat, config.map.placeZoom - 1); return; }
      const b = new maplibregl.LngLatBounds();
      places.forEach((p) => b.extend([p.lng, p.lat]));
      map.fitBounds(b, { padding: 60, maxZoom, duration: 900 });
    },
    resetView() { map.fitBounds(config.map.defaultBounds, { padding: 24, duration: 900 }); },
    startPick(cb) { pickCb = cb; map.getCanvas().style.cursor = 'crosshair'; },
    cancelPick() { pickCb = null; map.getCanvas().style.cursor = ''; },
    clearPickMarker() { pickMarker?.remove(); },
    showPickMarker: setPickMarker,
    setUser(lng, lat) {
      if (!userMarker) {
        const el = document.createElement('div');
        el.className = 'user-marker';
        el.setAttribute('aria-label', 'Twoja lokalizacja');
        userMarker = new maplibregl.Marker({ element: el });
      }
      userMarker.setLngLat([lng, lat]).addTo(map);
    },
    center() { const c = map.getCenter(); return { lng: c.lng, lat: c.lat, zoom: map.getZoom() }; },
    resize() { map.resize(); },
  };
}
