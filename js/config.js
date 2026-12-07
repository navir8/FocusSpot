// Central configuration. Everything environment-specific lives here.
export const config = {
  appName: 'FocusSpot',
  locale: 'pl',

  // Map: MapLibre GL JS + OpenFreeMap vector tiles.
  map: {
    styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
    // Default view: the whole of Poland (fitBounds on load).
    defaultBounds: [[14.07, 49.0], [24.15, 54.84]],
    fallbackCenter: [19.4, 52.0],
    fallbackZoom: 5.2,
    cityZoom: 12,
    placeZoom: 15,
    clusterMaxZoom: 13,
    clusterRadius: 48,
    // Shown at all times in the attribution control (style attribution is replaced by this).
    attribution: [
      '<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a>',
      '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a>',
      '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">Dane z OpenStreetMap</a>',
    ],
  },

  // Radius (km) used to match places to a searched city/area that has no exact city match.
  areaRadiusKm: 15,
  nearbyRadiusKm: 5,

  // Fallback geocoder for towns not in the built-in list. Used only after the user presses Enter.
  // Nominatim usage policy: max 1 request/s, no autocomplete — https://operations.osmfoundation.org/policies/nominatim/
  geocoder: {
    enabled: true,
    url: 'https://nominatim.openstreetmap.org/search',
    countryCodes: 'pl', // e.g. 'pl,cz,de' when expanding to other countries
  },

  // 'demo' = bundled sample data + localStorage. 'supabase' = see js/data/store-supabase.js.
  backend: 'demo',
  supabase: {
    url: '',      // https://<project>.supabase.co
    anonKey: '',  // public anon key ONLY. Never put the service_role key in browser code.
  },

  // Data older than this many days is flagged as "może być nieaktualne".
  staleAfterDays: 180,

  // Hooks for later features — intentionally off in the MVP.
  features: {
    savedPlaces: false,
    checkIn: false,       // "jestem tutaj" / crowd level — must always show report time, never "live"
    studyTogether: false,
    reviews: false,
    photos: false,        // no storage configured yet
    languageSwitcher: false,
  },
};
