// Demo backend: real seed places + fictional sample places + this browser's own contributions in localStorage.
// Implements the same interface as store-supabase.js so the UI never knows which one it uses.
import { demoPlaces } from './demo-places.js';
import { seedPlaces } from './seed-places.js';
import { demoReviewsFor } from './demo-reviews.js';
import { storage, todayISO, uid } from '../utils.js';

const KEY = 'focusspot:v1';
const PHOTO_KEY = 'focusspot:photos:v1';
const empty = () => ({ proposals: [], corrections: [], confirmations: {}, reports: {}, ratings: {}, reviews: {} });

// Test reviews exist only for fictional demo places.
const testReviews = Object.fromEntries(demoPlaces.map((p) => [p.id, demoReviewsFor(p)]));

export function createLocalStore() {
  const load = () => ({ ...empty(), ...storage.get(KEY, {}) });
  const save = (s) => storage.set(KEY, s);
  const delay = (v) => new Promise((r) => setTimeout(() => r(v), 150)); // simulate network

  function merge(place, s, photos) {
    const conf = s.confirmations[place.id] || {};
    const verified = { ...place.verified };
    for (const [field, date] of Object.entries(conf)) {
      if (!verified[field] || date > verified[field]) verified[field] = date;
    }
    const rep = s.reports[place.id] || {};
    const reports = { ...place.reports };
    for (const k of Object.keys(rep)) reports[k] = (reports[k] || 0) + rep[k];

    const mine = (s.reviews[place.id] || []).map((r) => ({ ...r, mine: true }));
    const reviews = [...mine, ...(testReviews[place.id] || [])].sort((a, b) => (a.date < b.date ? 1 : -1));
    const rating = reviews.length
      ? { sum: reviews.reduce((a, r) => a + r.rating, 0), count: reviews.length }
      : { sum: 0, count: 0 };

    return {
      ...place,
      verified,
      reports,
      reviews,
      rating,
      myRating: mine[0]?.rating || null,
      photos: [...(place.photos || []), ...(photos[place.id] || [])],
      myConfirmed: conf,
      myReported: Object.keys(rep).length > 0,
      pendingCorrections: s.corrections.filter((c) => c.placeId === place.id).length,
    };
  }

  return {
    kind: 'demo',

    async listPlaces() {
      const s = load();
      const photos = storage.get(PHOTO_KEY, {});
      const all = [...seedPlaces, ...demoPlaces, ...s.proposals];
      return delay(all.map((p) => merge(p, s, photos)));
    },

    async submitPlace(draft) {
      const s = load();
      const today = todayISO();
      const place = {
        ...draft,
        id: uid('prop'),
        isDemo: false,
        source: 'user',
        status: 'pending', // waits for moderation in a real backend
        country: draft.country || 'PL',
        photos: [],
        rating: { sum: 0, count: 0 },
        reports: { closed: 0, outdated: 0, other: 0 },
        verified: { hours: today, cost: today, access: today, mode: today, amenities: today, location: today },
        createdAt: today,
      };
      s.proposals.push(place);
      if (!save(s)) throw new Error('storage');
      return delay(merge(place, s, {}));
    },

    async submitCorrection(placeId, correction) {
      const s = load();
      s.corrections.push({ id: uid('corr'), placeId, ...correction, createdAt: todayISO() });
      if (!save(s)) throw new Error('storage');
      return delay(true);
    },

    async confirmField(placeId, field) {
      const s = load();
      s.confirmations[placeId] = { ...(s.confirmations[placeId] || {}), [field]: todayISO() };
      if (!save(s)) throw new Error('storage');
      return delay(true);
    },

    async report(placeId, { kind, comment }) {
      const s = load();
      const r = (s.reports[placeId] = s.reports[placeId] || {});
      r[kind] = (r[kind] || 0) + 1;
      s.corrections.push({ id: uid('rep'), placeId, field: `report:${kind}`, comment, createdAt: todayISO() });
      if (!save(s)) throw new Error('storage');
      return delay(true);
    },

    // One review per place per browser; a new one replaces the previous.
    async addReview(placeId, { rating, text, author }) {
      const s = load();
      s.reviews[placeId] = [{ id: uid('rev'), rating, text, author: author || 'Ty', date: todayISO() }];
      if (!save(s)) throw new Error('storage');
      return delay(true);
    },

    // Photos are downscaled JPEG data URLs; localStorage holds only a few MB, so this is demo-only.
    async addPhoto(placeId, dataUrl) {
      const photos = storage.get(PHOTO_KEY, {});
      photos[placeId] = [...(photos[placeId] || []), { id: uid('ph'), src: dataUrl, date: todayISO(), mine: true }];
      if (!storage.set(PHOTO_KEY, photos)) throw new Error('quota');
      return delay(true);
    },
  };
}
