// Supabase backend — TEMPLATE, not yet tested against a live project.
// Uses the PostgREST API directly with the public anon key. Security relies on Row Level Security
// policies (see supabase/schema.sql). NEVER put the service_role key in this file or anywhere in the browser.
import { config } from '../config.js';

export function createSupabaseStore() {
  const { url, anonKey } = config.supabase;
  if (!url || !anonKey) throw new Error('Supabase not configured (config.supabase.url / anonKey)');

  const headers = { apikey: anonKey, Authorization: `Bearer ${anonKey}`, 'Content-Type': 'application/json' };
  const rest = async (path, opts = {}) => {
    const res = await fetch(`${url}/rest/v1/${path}`, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
    if (!res.ok) throw new Error(`Supabase ${res.status}`);
    return res.status === 204 ? null : res.json();
  };
  const insert = (table, row) => rest(table, { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } });

  return {
    kind: 'supabase',
    // places_public is a view exposing approved places with aggregated rating/report counts.
    async listPlaces() {
      const rows = await rest('places_public?select=*');
      return rows.map((r) => ({ ...r, isDemo: false, photos: r.photos || [] }));
    },
    submitPlace: (draft) => insert('place_submissions', { payload: draft }),
    submitCorrection: (placeId, c) => insert('place_corrections', { place_id: placeId, field: c.field, value: c.value, comment: c.comment }),
    confirmField: (placeId, field) => insert('field_confirmations', { place_id: placeId, field }),
    report: (placeId, { kind, comment }) => insert('place_reports', { place_id: placeId, kind, comment }),
    addReview: (placeId, r) => insert('place_reviews', { place_id: placeId, rating: r.rating, text: r.text, author: r.author }),
    // Photos: upload to Supabase Storage (bucket "place-photos", moderated) — TODO, needs auth.
    async addPhoto() { throw new Error('photos-not-configured'); },
  };
}
