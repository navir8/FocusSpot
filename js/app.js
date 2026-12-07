import { config } from './config.js';
import { t, tCount } from './i18n.js';
import { $, $$, esc, norm, distanceKm, formatKm, daysSince, formatDate, todayISO, debounce } from './utils.js';
import { createStore } from './data/store.js';
import { cities } from './data/cities.js';
import { tips, evidenceLabel } from './data/tips.js';

const TYPE_COLOR = { library: '#2747ff', cafe: '#c2410c', coworking: '#7c3aed', campus: '#0f766e', other: '#475569' };
const FILTERS = {
  free: (p) => p.cost === 'free',
  purchase: (p) => p.cost === 'purchase_expected',
  students: (p) => p.access === 'open' || p.access === 'student_id',
  group: (p) => p.mode === 'group' || p.mode === 'both',
  quiet: (p) => !!p.amenities?.quiet,
  wifi: (p) => !!p.amenities?.wifi,
  sockets: (p) => !!p.amenities?.sockets,
};
const FILTER_HELP = { students: 'Miejsca otwarte lub wymagające tylko legitymacji studenckiej' };

const state = {
  places: [],
  filters: new Set(),
  type: '',
  query: '',
  area: null,          // { kind: 'city'|'geo'|'nearby', name, lat, lng, radiusKm }
  user: null,
  selectedId: null,
  view: 'map',
  map: null,
  mapState: 'loading',
};
let store;

/* ---------- helpers ---------- */
const isDesktop = () => matchMedia('(min-width: 900px)').matches;

function toast(msg, kind = '') {
  const el = $('#toast');
  el.textContent = msg;
  el.className = `toast ${kind}`;
  el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.hidden = true; }, 4200);
}

function haystack(p) {
  return norm([p.name, p.city, p.district, p.address, t(`type.${p.type}`)].join(' '));
}
function textMatch(p, q) {
  const tokens = norm(q).split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const h = haystack(p);
  return tokens.every((tk) => h.includes(tk));
}
function inArea(p, area) {
  if (!area) return true;
  if (area.kind === 'city' && norm(p.city) === norm(area.name)) return true;
  return distanceKm(area, p) <= area.radiusKm;
}
function passesFilters(p) {
  for (const f of state.filters) if (!FILTERS[f](p)) return false;
  if (state.type && p.type !== state.type) return false;
  return true;
}
// Map shows filters + text query; list additionally narrows to the chosen area.
const mapPlaces = () => state.places.filter((p) => passesFilters(p) && textMatch(p, state.query));
function listPlaces() {
  const ref = state.area || state.user;
  const list = mapPlaces().filter((p) => inArea(p, state.area));
  if (ref) list.forEach((p) => { p._dist = distanceKm(ref, p); });
  else list.forEach((p) => { delete p._dist; });
  return list.sort((a, b) => (ref ? a._dist - b._dist : a.city.localeCompare(b.city, 'pl') || a.name.localeCompare(b.name, 'pl')));
}
function starsHtml(v) {
  return [1, 2, 3, 4, 5].map((n) => `<span class="s${v >= n - 0.25 ? ' on' : ''}"><svg viewBox="0 0 24 24"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg></span>`).join('');
}
function plOceny(n) {
  const m10 = n % 10, m100 = n % 100;
  return n === 1 ? 'ocena' : (m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14)) ? 'oceny' : 'ocen';
}
function oldestVerified(p) {
  return Object.values(p.verified || {}).filter(Boolean).sort()[0];
}
function isStale(date) {
  const d = daysSince(date);
  return d == null || d > config.staleAfterDays;
}
function agoText(date) {
  const d = daysSince(date);
  if (d == null) return 'brak potwierdzenia';
  if (d <= 0) return 'dziś';
  if (d === 1) return 'wczoraj';
  if (d < 31) return `${d} dni temu`;
  const m = Math.round(d / 30.4);
  if (m < 12) return `${m} mies. temu`;
  const y = Math.floor(d / 365);
  return y === 1 ? 'ponad rok temu' : `ponad ${y} lata temu`;
}
function cityCenter(name) {
  const n = norm(name);
  const c = cities.find((x) => norm(x.name) === n);
  if (c) return c;
  const ps = state.places.filter((p) => norm(p.city) === n);
  if (!ps.length) return null;
  return { name: ps[0].city, lat: ps.reduce((s, p) => s + p.lat, 0) / ps.length, lng: ps.reduce((s, p) => s + p.lng, 0) / ps.length };
}
function knownCities() {
  const m = new Map(cities.map((c) => [norm(c.name), c.name]));
  state.places.forEach((p) => { if (!m.has(norm(p.city))) m.set(norm(p.city), p.city); });
  return [...m.values()];
}

/* ---------- filters UI ---------- */
function buildFilters() {
  $('#chips').innerHTML = Object.keys(FILTERS).map((k) =>
    `<button type="button" class="chip" data-filter="${k}" aria-pressed="false"${FILTER_HELP[k] ? ` title="${esc(FILTER_HELP[k])}"` : ''}>${esc(t(`filter.${k}`))}</button>`).join('');
  $('#typeFilter').insertAdjacentHTML('beforeend',
    ['library', 'cafe', 'coworking', 'campus', 'other'].map((k) => `<option value="${k}">${esc(t(`type.${k}`))}</option>`).join(''));
  $('#chips').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    const k = b.dataset.filter;
    state.filters.has(k) ? state.filters.delete(k) : state.filters.add(k);
    b.setAttribute('aria-pressed', state.filters.has(k));
    render();
  });
  $('#typeFilter').addEventListener('change', (e) => { state.type = e.target.value; render(); });
  $('#clearFilters').addEventListener('click', clearFilters);
}
function clearFilters() {
  state.filters.clear();
  state.type = '';
  $('#typeFilter').value = '';
  $$('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
  render();
}

/* ---------- list ---------- */
function tagsFor(p) {
  const tags = [];
  if (p.status === 'pending') tags.push(['pending', 'Propozycja — czeka na weryfikację']);
  if (p.reports?.closed > 0) tags.push(['warn', 'Zgłoszono: zamknięte']);
  else if (p.reports?.outdated > 0) tags.push(['warn', 'Zgłoszono: nieaktualne']);
  if (p.cost) tags.push(['', t(`cost.${p.cost}`)]);
  if (p.access === 'student_id') tags.push(['', 'Legitymacja']);
  if (p.access === 'other') tags.push(['', 'Wymaga uprawnienia']);
  if (p.mode && p.mode !== 'solo') tags.push(['', p.mode === 'group' ? 'Grupa' : 'Solo i grupa']);
  ['wifi', 'sockets', 'quiet'].forEach((a) => { if (p.amenities?.[a]) tags.push(['', t(`amenity.${a}`)]); });
  if (isStale(oldestVerified(p))) tags.push(['warn', 'Może być nieaktualne']);
  if (p.isDemo) tags.push(['demo', 'Przykład']);
  if (p.source === 'official') tags.push(['src', 'Ze strony uczelni']);
  return tags.map(([c, l]) => `<span class="tag ${c}">${esc(l)}</span>`).join('');
}

function renderList(list) {
  $('#listLoading').hidden = true;
  $('#resultCount').textContent = tCount(list.length) + (state.area ? '' : state.query ? ' pasujących' : ' w Polsce');
  $('#areaChip').hidden = !state.area;
  $('#areaName').textContent = state.area ? state.area.name : '';
  $('#clearFilters').hidden = !(state.filters.size || state.type);

  $('#list').innerHTML = list.map((p) => `
    <li><button type="button" class="card" data-id="${esc(p.id)}"${p.id === state.selectedId ? ' aria-current="true"' : ''}>
      <div class="card-top">
        <span class="type-dot" style="background:${TYPE_COLOR[p.type] || TYPE_COLOR.other}" aria-hidden="true"></span>
        <div>
          <h3>${esc(p.name)}</h3>
          <div class="sub">${esc(t(`type.${p.type}`))} · ${esc([p.district, p.city].filter(Boolean).join(', '))}</div>
        </div>
        ${p._dist != null ? `<span class="dist">${formatKm(p._dist)}</span>` : ''}
      </div>
      <div class="tags">${tagsFor(p)}</div>
    </button></li>`).join('');

  renderEmpty(list);
}

function renderEmpty(list) {
  const el = $('#emptyState');
  let mapEmpty = $('#mapEmpty');
  if (!mapEmpty) {
    mapEmpty = document.createElement('div');
    mapEmpty.id = 'mapEmpty';
    mapEmpty.className = 'map-empty';
    $('#mapPanel').append(mapEmpty);
  }
  if (list.length || state.mapState === 'loading-data') { el.hidden = true; mapEmpty.hidden = true; return; }

  const filtered = state.filters.size || state.type;
  let html;
  if (state.area && !state.places.some((p) => inArea(p, state.area))) {
    const label = state.area.kind === 'nearby' ? 'w Twojej okolicy' : `w miejscu „${esc(state.area.name)}”`;
    const ref = state.area;
    const nearest = state.places.map((p) => ({ p, d: distanceKm(ref, p) })).sort((a, b) => a.d - b.d)[0];
    html = `<h3>Nie ma tu jeszcze miejsc do nauki</h3>
      <p>Nikt nie dodał jeszcze miejsca ${label}. Znasz bibliotekę, kawiarnię albo salę, w której dobrze się uczy? Dodaj ją jako pierwszy/pierwsza.</p>
      <button type="button" class="btn primary" data-empty="add">Dodaj pierwsze miejsce</button>
      ${nearest ? `<p class="muted" style="margin-top:14px">Najbliższe miejsce na mapie: <button type="button" class="linklike" data-empty="nearest" data-id="${esc(nearest.p.id)}">${esc(nearest.p.name)} (${esc(nearest.p.city)}, ${formatKm(nearest.d)})</button></p>` : ''}`;
  } else if (filtered) {
    html = `<h3>Brak miejsc spełniających filtry</h3><p>Spróbuj wyłączyć część filtrów${state.area ? ' albo poszukać w innym mieście' : ''}.</p>
      <button type="button" class="btn" data-empty="clear">Wyczyść filtry</button>`;
  } else {
    html = `<h3>Nic nie znaleziono</h3><p>Nie mamy miejsca pasującego do „${esc(state.query)}”. Sprawdź pisownię lub wpisz nazwę miasta.</p>
      <button type="button" class="btn primary" data-empty="add">Dodaj to miejsce</button>`;
  }
  el.innerHTML = html;
  el.hidden = false;
  mapEmpty.innerHTML = html;
  mapEmpty.hidden = state.mapState !== 'ready';
}

/* ---------- main render ---------- */
function render() {
  const list = listPlaces();
  renderList(list);
  if (state.map) state.map.setPlaces(mapPlaces());
}

/* ---------- detail ---------- */
function factRow(field, label, valueHtml, p, unknown = false) {
  const date = p.verified?.[field];
  const stale = isStale(date);
  const mine = p.myConfirmed?.[field] === todayISO();
  const verb = p.source === 'official' && !mine ? 'Sprawdzono w źródle' : 'Potwierdzono';
  const when = unknown ? 'Nikt jeszcze tego nie uzupełnił'
    : `${verb}: ${date ? `${formatDate(date)} (${agoText(date)})` : 'nigdy'}${stale ? ' — może być nieaktualne' : ''}`;
  const btn = unknown
    ? `<button type="button" class="btn small ghost confirm" data-fill="${field}">Uzupełnij</button>`
    : `<button type="button" class="btn small ghost confirm" data-confirm="${field}"${mine ? ' disabled' : ''}>${mine ? '✓ Potwierdzone' : 'Nadal aktualne'}</button>`;
  return `<li class="fact">
    <span class="k">${esc(label)}</span>
    <span class="v">${valueHtml}</span>
    <span class="when${stale && !unknown ? ' stale' : ''}">${when}</span>
    ${btn}
  </li>`;
}
const UNK = `<span class="unk">${esc(t('unknown'))}</span>`;

function renderDetail(p) {
  const el = $('#detail');
  const avg = p.rating?.count ? (p.rating.sum / p.rating.count) : null;
  const amen = ['wifi', 'sockets', 'quiet', 'accessible'].map((a) => {
    const v = p.amenities?.[a];
    if (v == null) return `<span class="unk">${esc(t(`amenity.${a}`))}: ?</span>`;
    return `<span class="${v ? '' : 'no'}">${esc(t(`amenity.${a}`))}${v ? '' : ' — brak'}</span>`;
  }).join('');
  const osm = `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=18/${p.lat}/${p.lng}`;

  el.innerHTML = `
    <div class="d-head">
      <button type="button" class="back" data-close-detail>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>${isDesktop() || state.view === 'list' ? 'Wróć do listy' : 'Wróć do mapy'}
      </button>
      <span style="flex:1"></span>
      <button type="button" class="icon-btn" data-close-detail aria-label="Zamknij szczegóły"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
    <div class="d-type"><span class="type-dot" style="background:${TYPE_COLOR[p.type] || TYPE_COLOR.other}" aria-hidden="true"></span>${esc(t(`type.${p.type}`))}</div>
    <h2 id="detailTitle" tabindex="-1">${esc(p.name)}</h2>
    <p class="d-addr">${esc(p.address)}${p.district ? `, ${esc(p.district)}` : ''}, ${esc(p.city)}</p>

    ${p.isDemo ? '<div class="alert info"><strong>Przykładowy wpis.</strong> Nazwa, adres, godziny i koszty są wymyślone na potrzeby wersji demo.</div>' : ''}
    ${p.source === 'official' ? '<div class="alert info"><strong>Dane ze strony uczelni.</strong> Godziny mogą się zmieniać w przerwach i w sesji — sprawdź źródło przed wyjściem. Pola „Brak danych” możesz uzupełnić.</div>' : ''}
    ${p.status === 'pending' ? '<div class="alert info"><strong>Twoja propozycja czeka na weryfikację.</strong> W wersji demo widać ją tylko w tej przeglądarce.</div>' : ''}
    ${p.reports?.closed ? `<div class="alert">Zgłoszono, że miejsce może być zamknięte (${p.reports.closed}). Czeka na weryfikację.</div>` : ''}
    ${p.reports?.outdated ? `<div class="alert">Zgłoszono nieaktualne dane (${p.reports.outdated}). Sprawdź przed wyjściem.</div>` : ''}
    ${p.pendingCorrections ? `<div class="alert info">Wysłano ${p.pendingCorrections} poprawek/zgłoszeń — czekają na moderację.</div>` : ''}

    <div class="rating">
      <span class="stars static" aria-hidden="true">${starsHtml(avg || 0)}</span>
      <span><strong>${avg ? avg.toFixed(1).replace('.', ',') : '—'}</strong> / 5 · przydatność do nauki
        <span class="muted">(${p.rating.count ? `${p.rating.count} ${plOceny(p.rating.count)}` : 'brak ocen'})</span></span>
    </div>

    ${p.note ? `<div class="note"><b>${p.source === 'official' ? 'Opis (ze źródła)' : 'Notatka społeczności'}</b>${esc(p.note)}</div>` : ''}

    <section class="d-sec" aria-labelledby="phTitle">
      <div class="sec-head"><h3 id="phTitle">Zdjęcia</h3>
        <label class="btn small ghost" for="photoInput">+ Dodaj zdjęcie</label>
        <input type="file" id="photoInput" accept="image/*" class="sr" data-photo-input>
      </div>
      ${p.photos?.length
        ? `<div class="gallery">${p.photos.map((ph, i) => `<button type="button" class="thumb" data-photo="${i}" aria-label="Powiększ zdjęcie ${i + 1}"><img src="${esc(ph.src)}" alt="Zdjęcie miejsca ${esc(p.name)}" loading="lazy"></button>`).join('')}</div>`
        : `<div class="gallery-empty">Brak zdjęć. Dodaj pierwsze — pokaż innym, jak tu jest.</div>`}
      <p class="muted small-note">W wersji demo zdjęcia zapisują się tylko w tej przeglądarce.</p>
    </section>

    <ul class="facts">
      ${factRow('hours', t('field.hours'), p.hours ? `${esc(p.hours)}${p.hoursNote ? `<small>${esc(p.hoursNote)}</small>` : ''}` : UNK, p, !p.hours)}
      ${factRow('cost', t('field.cost'), p.cost ? `${esc(t(`cost.${p.cost}`))}${p.costNote ? `<small>${esc(p.costNote)}</small>` : ''}` : UNK, p, !p.cost)}
      ${factRow('access', t('field.access'), p.access ? `${esc(t(`access.${p.access}`))}${p.accessNote ? `<small>${esc(p.accessNote)}</small>` : ''}` : UNK, p, !p.access)}
      ${factRow('mode', t('field.mode'), p.mode ? esc(t(`mode.${p.mode}`)) : UNK, p, !p.mode)}
      ${factRow('amenities', t('field.amenities'), `<span class="amen">${amen}</span>`, p, Object.values(p.amenities || {}).every((v) => v == null))}
      ${factRow('location', t('field.location'), `${esc(p.address)}, ${esc(p.city)}<small><a href="${osm}" target="_blank" rel="noopener">Otwórz w OpenStreetMap</a></small>`, p)}
    </ul>

    <section class="d-sec" aria-labelledby="revTitle">
      <div class="sec-head"><h3 id="revTitle">Opinie i komentarze</h3><span class="muted">${p.reviews?.length || 0}</span></div>
      <form class="rev-form" data-review-form>
        <div class="rating" role="radiogroup" aria-label="Twoja ocena przydatności do nauki">
          <span class="muted">${p.myRating ? 'Twoja ocena:' : 'Oceń:'}</span>
          <span class="stars">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star${p.myRating >= n ? ' on' : ''}" role="radio" aria-checked="${p.myRating === n}" aria-label="${n} na 5" data-rstar="${n}"><svg viewBox="0 0 24 24"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg></button>`).join('')}</span>
        </div>
        <input type="hidden" name="rating" value="${p.myRating || ''}">
        <label class="fld"><span class="sr">Komentarz</span><textarea name="text" rows="2" maxlength="500" placeholder="Jak się tu uczy? Cisza, miejsca, gniazdka…"></textarea></label>
        <div class="rev-row">
          <label class="fld"><span class="sr">Podpis</span><input name="author" maxlength="40" placeholder="Podpis (opcjonalnie)"></label>
          <button type="submit" class="btn small primary">${p.myRating ? 'Zaktualizuj opinię' : 'Dodaj opinię'}</button>
        </div>
        <p class="form-error" data-rev-error hidden></p>
      </form>
      ${p.reviews?.length ? `<ul class="reviews">${p.reviews.map((r, i) => `
        <li class="review${i >= 3 ? ' more' : ''}"${i >= 3 ? ' hidden' : ''}>
          <div class="rv-top"><b>${esc(r.author)}</b>${r.mine ? ' <span class="tag pending">Twoja</span>' : ''}${r.isTest ? ' <span class="tag demo">Opinia testowa</span>' : ''}
            <span class="stars static" aria-label="${r.rating} na 5">${starsHtml(r.rating)}</span></div>
          ${r.text ? `<p>${esc(r.text)}</p>` : ''}
          <span class="muted">${formatDate(r.date)}</span>
        </li>`).join('')}</ul>
        ${p.reviews.length > 3 ? `<button type="button" class="linklike" data-more-reviews>Pokaż wszystkie (${p.reviews.length})</button>` : ''}`
        : '<p class="muted">Nikt jeszcze nie ocenił tego miejsca. Bądź pierwszy/pierwsza.</p>'}
    </section>

    <div class="d-actions">
      <button type="button" class="btn" data-action="fix">Zaproponuj poprawkę</button>
      <button type="button" class="btn" data-action="report">Zgłoś problem</button>
      ${!isDesktop() && state.view === 'list' && state.mapState === 'ready' ? '<button type="button" class="btn ghost" data-action="showmap" style="grid-column:1/-1">Pokaż na mapie</button>' : ''}
    </div>
    ${p.sources?.length ? `<div class="sources"><b>Źródła</b><ul>${p.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul></div>` : ''}
    <p class="d-foot">${p.isDemo ? 'Źródło: dane przykładowe (demo).' : p.source === 'user' ? `Dodane przez Ciebie ${formatDate(p.createdAt)}.` : p.source === 'official' ? 'Wpis przygotowany na podstawie stron uczelni.' : 'Źródło: społeczność FocusSpot.'}
      „Nadal aktualne” zapisuje Twoje potwierdzenie danej informacji.</p>`;
  el.hidden = false;
}

function selectPlace(id, { fly = true, focus = true } = {}) {
  const p = state.places.find((x) => x.id === id);
  if (!p) return;
  state.selectedId = id;
  renderDetail(p);
  $$('.card').forEach((c) => c.toggleAttribute('aria-current', c.dataset.id === id));
  $$('.card[aria-current]').forEach((c) => c.setAttribute('aria-current', 'true'));
  if (state.map) {
    state.map.select(id);
    if (fly) state.map.flyTo(p.lng, p.lat, Math.max(config.map.placeZoom, state.map.center().zoom));
  }
  if (focus) $('#detailTitle')?.focus({ preventScroll: true });
}

function closeDetail() {
  const id = state.selectedId;
  state.selectedId = null;
  $('#detail').hidden = true;
  state.map?.select(null);
  $$('.card[aria-current]').forEach((c) => c.removeAttribute('aria-current'));
  const card = id && $(`.card[data-id="${CSS.escape(id)}"]`);
  if (card && card.offsetParent) card.focus();
}

async function refresh() {
  try {
    state.places = await store.listPlaces();
  } catch (e) {
    console.error(e);
    $('#listLoading').hidden = true;
    $('#resultCount').textContent = 'Nie udało się wczytać miejsc';
    $('#emptyState').innerHTML = '<h3>Problem z wczytaniem danych</h3><p>Sprawdź połączenie i spróbuj ponownie.</p><button type="button" class="btn" data-empty="retry">Spróbuj ponownie</button>';
    $('#emptyState').hidden = false;
    return;
  }
  $('#cityList').innerHTML = knownCities().map((c) => `<option value="${esc(c)}">`).join('');
  render();
  if (state.selectedId) {
    const p = state.places.find((x) => x.id === state.selectedId);
    if (p) renderDetail(p);
  }
}

/* ---------- area / search ---------- */
function setArea(area, { fit = true } = {}) {
  state.area = area;
  state.query = '';
  if (area) $('#q').value = area.kind === 'nearby' ? '' : area.name;
  render();
  if (!state.map || !fit) return;
  if (!area) { state.map.resetView(); return; }
  const inside = listPlaces();
  if (inside.length > 1 && area.kind !== 'nearby') state.map.fitPlaces(inside, 14);
  else state.map.flyTo(area.lng, area.lat, area.kind === 'nearby' ? 13 : config.map.cityZoom);
}

function suggestions(q) {
  const n = norm(q);
  if (n.length < 2) return [];
  const out = [];
  const count = (city) => state.places.filter((p) => norm(p.city) === norm(city)).length;
  knownCities()
    .filter((c) => norm(c).startsWith(n) || (n.length >= 3 && norm(c).includes(n)))
    .sort((a, b) => count(b) - count(a) || a.localeCompare(b, 'pl'))
    .slice(0, 5)
    .forEach((c) => { const k = count(c); out.push({ kind: 'city', label: c, meta: k ? tCount(k) : 'brak miejsc — dodaj pierwsze' }); });
  const districts = new Map();
  state.places.forEach((p) => {
    if (p.district && norm(p.district).includes(n)) districts.set(`${p.district}|${p.city}`, p);
  });
  [...districts.keys()].slice(0, 3).forEach((k) => {
    const [d, c] = k.split('|');
    out.push({ kind: 'district', label: `${d}, ${c}`, district: d, city: c, meta: 'okolica' });
  });
  state.places.filter((p) => norm(p.name).includes(n)).slice(0, 5)
    .forEach((p) => out.push({ kind: 'place', label: p.name, id: p.id, meta: p.city }));
  return out;
}

let sugItems = [];
let sugIndex = -1;
function showSuggest(items) {
  sugItems = items;
  sugIndex = -1;
  const ul = $('#suggest');
  const input = $('#q');
  if (!items.length) { ul.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); return; }
  const kindLabel = { city: 'Miasto', district: 'Okolica', place: 'Miejsce' };
  ul.innerHTML = items.map((s, i) =>
    `<li role="option" id="sug-${i}" data-i="${i}" aria-selected="false"><span>${esc(s.label)}</span><span class="kind">${esc(kindLabel[s.kind])} · ${esc(s.meta)}</span></li>`).join('');
  ul.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}
function hideSuggest() { showSuggest([]); }
function moveSuggest(d) {
  if (!sugItems.length) return;
  sugIndex = (sugIndex + d + sugItems.length) % sugItems.length;
  $$('#suggest li').forEach((li, i) => li.setAttribute('aria-selected', i === sugIndex));
  $('#q').setAttribute('aria-activedescendant', `sug-${sugIndex}`);
  $(`#sug-${sugIndex}`)?.scrollIntoView({ block: 'nearest' });
}

function chooseSuggestion(s) {
  hideSuggest();
  if (s.kind === 'city') {
    const c = cityCenter(s.label);
    setArea({ kind: 'city', name: s.label, lat: c.lat, lng: c.lng, radiusKm: config.areaRadiusKm });
  } else if (s.kind === 'district') {
    const ps = state.places.filter((p) => p.district === s.district && p.city === s.city);
    const lat = ps.reduce((a, p) => a + p.lat, 0) / ps.length, lng = ps.reduce((a, p) => a + p.lng, 0) / ps.length;
    setArea({ kind: 'geo', name: s.label, lat, lng, radiusKm: 2 });
  } else if (s.kind === 'place') {
    $('#q').value = s.label;
    state.query = '';
    render();
    selectPlace(s.id);
  }
  announceView();
}

async function geocode(q) {
  if (!config.geocoder.enabled) return null;
  const url = `${config.geocoder.url}?format=jsonv2&limit=1&accept-language=pl&countrycodes=${encodeURIComponent(config.geocoder.countryCodes)}&q=${encodeURIComponent(q)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(String(res.status));
    const [hit] = await res.json();
    return hit ? { name: (hit.name || hit.display_name.split(',')[0]), lat: +hit.lat, lng: +hit.lon } : null;
  } finally { clearTimeout(timer); }
}

async function submitSearch() {
  const q = $('#q').value.trim();
  if (sugIndex >= 0 && sugItems[sugIndex]) return chooseSuggestion(sugItems[sugIndex]);
  hideSuggest();
  if (!q) { setArea(null); return; }
  const city = knownCities().find((c) => norm(c) === norm(q));
  if (city) return chooseSuggestion({ kind: 'city', label: city });
  const matches = state.places.filter((p) => textMatch(p, q));
  if (matches.length) {
    state.area = null;
    state.query = q;
    render();
    state.map?.fitPlaces(matches);
    announceView();
    return;
  }
  // Unknown town or area: ask the geocoder, then show what is around it.
  $('#resultCount').textContent = 'Szukam…';
  try {
    const hit = await geocode(q);
    if (hit) { setArea({ kind: 'geo', name: hit.name, lat: hit.lat, lng: hit.lng, radiusKm: config.areaRadiusKm }); announceView(); return; }
  } catch (e) {
    console.warn('geocoder', e);
    toast('Nie udało się wyszukać lokalizacji. Spróbuj wpisać większe miasto.', 'error');
  }
  state.area = null;
  state.query = q;
  render();
}

function announceView() {
  // On phones, after a search show results in the list unless the map is the active view.
  if (!isDesktop() && state.view === 'list') $('#list').scrollTop = 0;
}

/* ---------- nearby ---------- */
function nearby() {
  const btn = $('#nearbyBtn');
  if (!('geolocation' in navigator)) { toast('Ta przeglądarka nie udostępnia lokalizacji. Wyszukaj miasto ręcznie.', 'error'); return; }
  btn.disabled = true;
  $('#nearbyBtn span').textContent = 'Szukam…';
  navigator.geolocation.getCurrentPosition((pos) => {
    btn.disabled = false;
    $('#nearbyBtn span').textContent = 'W pobliżu';
    const { latitude: lat, longitude: lng } = pos.coords;
    state.user = { lat, lng };
    state.map?.setUser(lng, lat);
    setArea({ kind: 'nearby', name: 'Twoja okolica', lat, lng, radiusKm: config.nearbyRadiusKm });
  }, (err) => {
    btn.disabled = false;
    $('#nearbyBtn span').textContent = 'W pobliżu';
    const msg = err.code === 1 ? 'Brak zgody na lokalizację — możesz wyszukać miasto ręcznie.' : 'Nie udało się ustalić lokalizacji. Wyszukaj miasto ręcznie.';
    toast(msg, 'error');
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 });
}

/* ---------- view toggle ---------- */
function setView(v) {
  state.view = v;
  $('#layout').dataset.view = v;
  $$('.view-toggle button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === v));
  if (v === 'map') requestAnimationFrame(() => state.map?.resize());
  if (state.selectedId && !$('#detail').hidden) renderDetail(state.places.find((p) => p.id === state.selectedId));
}

/* ---------- map ---------- */
async function initMap() {
  const status = $('#mapStatus');
  status.hidden = false;
  status.innerHTML = '<div class="spinner" aria-hidden="true"></div><p>Wczytywanie mapy…</p>';
  try {
    const { createMap } = await import('./map.js');
    state.map = await createMap($('#map'), { onSelect: (id) => selectPlace(id, { fly: false }) });
    state.mapState = 'ready';
    status.hidden = true;
    render();
    if (state.area) setArea(state.area);
  } catch (e) {
    console.error('map', e);
    state.mapState = 'error';
    const webgl = e?.message === 'webgl';
    status.innerHTML = `<h3>Mapa jest chwilowo niedostępna</h3>
      <p>${webgl ? 'Twoja przeglądarka nie obsługuje WebGL, którego wymaga mapa.' : 'Nie udało się połączyć z serwerem map. Sprawdź połączenie z internetem.'} Lista miejsc działa normalnie.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
        ${webgl ? '' : '<button type="button" class="btn" id="mapRetry">Spróbuj ponownie</button>'}
        <button type="button" class="btn primary" id="toList">Pokaż listę</button>
      </div>`;
    $('#mapRetry')?.addEventListener('click', initMap);
    $('#toList').addEventListener('click', () => setView('list'));
    render();
  }
}

/* ---------- add place ---------- */
const addDlg = () => $('#addDialog');
function openAdd(prefill = {}) {
  const f = $('#addForm');
  f.reset();
  $('#addError').hidden = true;
  $$('[aria-invalid]', f).forEach((x) => x.removeAttribute('aria-invalid'));
  f.lat.value = ''; f.lng.value = '';
  if (prefill.city) f.city.value = prefill.city;
  if (prefill.lat) { f.lat.value = prefill.lat; f.lng.value = prefill.lng; }
  updateLocInfo(prefill.lat ? (prefill.approx ? 'approx' : 'set') : null);
  state.map?.clearPickMarker();
  addDlg().showModal();
  (prefill.city ? f.name : f.name).focus();
}
function updateLocInfo(kind) {
  const f = $('#addForm');
  const info = $('#locInfo');
  if (kind === 'set') info.textContent = `Wybrano punkt: ${(+f.lat.value).toFixed(5)}, ${(+f.lng.value).toFixed(5)}`;
  else if (kind === 'approx') info.textContent = 'Ustawiono środek miasta — dla dokładności wskaż punkt na mapie.';
  else info.textContent = state.mapState === 'ready' ? 'Nie wybrano — możesz też użyć środka miasta.' : 'Mapa niedostępna — użyjemy środka podanego miasta.';
}
function startPick() {
  if (state.mapState !== 'ready') { toast('Mapa jest niedostępna. Użyjemy środka podanego miasta.'); return; }
  addDlg().close();
  setView('map');
  const f = $('#addForm');
  const c = cityCenter(f.city.value);
  if (c && state.map.center().zoom < 11) state.map.flyTo(c.lng, c.lat, 14);
  $('#pickBanner').hidden = false;
  $('#mapPanel').classList.add('picking');
  state.map.startPick(({ lng, lat }) => {
    $('#pickBanner').hidden = true;
    $('#mapPanel').classList.remove('picking');
    f.lat.value = lat.toFixed(6); f.lng.value = lng.toFixed(6);
    updateLocInfo('set');
    addDlg().showModal();
    $('#pickOnMap').focus();
  });
}
function cancelPick() {
  state.map?.cancelPick();
  $('#pickBanner').hidden = true;
  $('#mapPanel').classList.remove('picking');
  addDlg().showModal();
}
async function submitAdd(e) {
  e.preventDefault();
  const f = e.target;
  const err = $('#addError');
  const missing = ['name', 'city', 'address', 'type'].filter((k) => !f[k].value.trim());
  $$('[aria-invalid]', f).forEach((x) => x.removeAttribute('aria-invalid'));
  missing.forEach((k) => f[k].setAttribute('aria-invalid', 'true'));
  if (missing.length) {
    err.textContent = 'Uzupełnij wymagane pola: nazwa, miasto, adres i typ miejsca.';
    err.hidden = false;
    f[missing[0]].focus();
    return;
  }
  let lat = parseFloat(f.lat.value), lng = parseFloat(f.lng.value);
  if (Number.isNaN(lat)) {
    const c = cityCenter(f.city.value);
    if (!c) {
      err.textContent = 'Nie znamy jeszcze tego miasta — wskaż miejsce na mapie.';
      err.hidden = false;
      return;
    }
    lat = c.lat; lng = c.lng;
  }
  const draft = {
    name: f.name.value.trim(), city: f.city.value.trim(), district: f.district.value.trim(), address: f.address.value.trim(),
    type: f.type.value, hours: f.hours.value.trim(), lat, lng,
    cost: f.cost.value, costNote: f.costNote.value.trim(), access: f.access.value, accessNote: f.accessNote.value.trim(),
    mode: f.mode.value,
    amenities: { wifi: f.wifi.checked, sockets: f.sockets.checked, quiet: f.quiet.checked, accessible: f.accessible.checked },
    note: f.note.value.trim(),
  };
  const btn = $('#addSubmit');
  btn.disabled = true; btn.textContent = 'Wysyłanie…';
  try {
    const place = await store.submitPlace(draft);
    addDlg().close();
    state.map?.clearPickMarker();
    await refresh();
    toast('Dziękujemy! Propozycja czeka na weryfikację.');
    if (state.area && !inArea(place, state.area)) state.area = null;
    render();
    selectPlace(place.id);
  } catch (ex) {
    console.error(ex);
    err.textContent = 'Nie udało się zapisać propozycji. Spróbuj ponownie.';
    err.hidden = false;
  } finally {
    btn.disabled = false; btn.textContent = 'Wyślij propozycję';
  }
}

/* ---------- corrections / reports / ratings ---------- */
function currentPlace() { return state.places.find((p) => p.id === state.selectedId); }

async function onDetailClick(e) {
  const p = currentPlace();
  if (e.target.closest('[data-close-detail]')) return closeDetail();
  if (!p) return;
  const conf = e.target.closest('[data-confirm]');
  if (conf) {
    conf.disabled = true;
    try { await store.confirmField(p.id, conf.dataset.confirm); await refresh(); toast('Dzięki za potwierdzenie!'); } catch { conf.disabled = false; toast('Nie udało się zapisać potwierdzenia.', 'error'); }
    return;
  }
  const fill = e.target.closest('[data-fill]');
  if (fill) {
    $('#fixForm').reset(); $('#fixError').hidden = true;
    $('#fixPlace').textContent = `Miejsce: ${p.name}, ${p.city}`;
    $('#fixForm').field.value = fill.dataset.fill;
    $('#fixDialog').showModal();
    $('#fixForm').value.focus();
    return;
  }
  const rstar = e.target.closest('[data-rstar]');
  if (rstar) {
    const form = rstar.closest('form');
    const v = +rstar.dataset.rstar;
    form.rating.value = v;
    $$('[data-rstar]', form).forEach((b) => { b.classList.toggle('on', +b.dataset.rstar <= v); b.setAttribute('aria-checked', +b.dataset.rstar === v); });
    return;
  }
  if (e.target.closest('[data-more-reviews]')) {
    $$('#detail .review.more').forEach((li) => { li.hidden = false; });
    e.target.closest('[data-more-reviews]').remove();
    return;
  }
  const ph = e.target.closest('[data-photo]');
  if (ph) {
    $('#photoView').src = p.photos[+ph.dataset.photo].src;
    $('#photoDialog').showModal();
    return;
  }
  const act = e.target.closest('[data-action]')?.dataset.action;
  if (act === 'fix') {
    $('#fixForm').reset(); $('#fixError').hidden = true;
    $('#fixPlace').textContent = `Miejsce: ${p.name}, ${p.city}`;
    $('#fixDialog').showModal();
  } else if (act === 'report') {
    $('#reportForm').reset();
    $('#reportPlace').textContent = `Miejsce: ${p.name}, ${p.city}`;
    $('#reportDialog').showModal();
  } else if (act === 'showmap') {
    setView('map');
    state.map?.flyTo(p.lng, p.lat, config.map.placeZoom);
  }
}

async function onReviewSubmit(e) {
  if (!e.target.matches('[data-review-form]')) return;
  e.preventDefault();
  const f = e.target;
  const err = $('[data-rev-error]', f);
  const rating = +f.rating.value;
  if (!rating) { err.textContent = 'Wybierz ocenę od 1 do 5 gwiazdek.'; err.hidden = false; $('[data-rstar]', f).focus(); return; }
  try {
    await store.addReview(state.selectedId, { rating, text: f.text.value.trim(), author: f.author.value.trim() });
    await refresh();
    toast('Dziękujemy za opinię!');
    $('#revTitle')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  } catch { err.textContent = 'Nie udało się zapisać opinii.'; err.hidden = false; }
}

// Downscale to max 1280 px JPEG so a phone photo fits in demo storage.
function downscale(file, max = 1280) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}
async function onPhotoChange(e) {
  if (!e.target.matches('[data-photo-input]')) return;
  const file = e.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) { toast('To nie jest plik graficzny.', 'error'); return; }
  try {
    const data = await downscale(file);
    await store.addPhoto(state.selectedId, data);
    await refresh();
    toast('Dodano zdjęcie.');
  } catch (ex) {
    toast(ex.message === 'quota' ? 'Brak miejsca w pamięci przeglądarki na kolejne zdjęcia (limit wersji demo).' : 'Nie udało się dodać zdjęcia.', 'error');
  }
}

async function submitFix(e) {
  e.preventDefault();
  const f = e.target;
  if (!f.value.value.trim()) { $('#fixError').textContent = 'Opisz, co się zmieniło.'; $('#fixError').hidden = false; f.value.focus(); return; }
  try {
    await store.submitCorrection(state.selectedId, { field: f.field.value, value: f.value.value.trim() });
    $('#fixDialog').close();
    await refresh();
    toast('Dzięki! Poprawka trafi do weryfikacji.');
  } catch { $('#fixError').textContent = 'Nie udało się wysłać. Spróbuj ponownie.'; $('#fixError').hidden = false; }
}
async function submitReport(e) {
  e.preventDefault();
  const f = e.target;
  try {
    await store.report(state.selectedId, { kind: f.kind.value, comment: f.comment.value.trim() });
    $('#reportDialog').close();
    await refresh();
    toast('Zgłoszenie wysłane. Dziękujemy!');
  } catch { toast('Nie udało się wysłać zgłoszenia.', 'error'); }
}

/* ---------- learning cloud ---------- */
function buildCloud() {
  $('#tipTrack').innerHTML = tips.map((tp, i) => `
    <article class="tip" aria-roledescription="wskazówka" aria-label="${i + 1} z ${tips.length}">
      <span class="ev ${tp.evidence}">${esc(evidenceLabel[tp.evidence])}</span>
      <h3>${esc(tp.title)}</h3>
      <p>${esc(tp.text)}</p>
      <p class="src">Źródło: ${esc(tp.source)}${tp.url ? ` — <a href="${esc(tp.url)}" target="_blank" rel="noopener">link</a>` : ''}</p>
    </article>`).join('');
  const track = $('#tipTrack');
  const idx = () => Math.round(track.scrollLeft / track.clientWidth);
  const upd = () => { $('#tipPos').textContent = `${idx() + 1} / ${tips.length}`; };
  const go = (d) => {
    const i = Math.min(tips.length - 1, Math.max(0, idx() + d));
    track.scrollTo({ left: i * track.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  track.addEventListener('scroll', debounce(upd, 60));
  track.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } });
  $('#tipPrev').addEventListener('click', () => go(-1));
  $('#tipNext').addEventListener('click', () => go(1));
  $('#cloudBtn').addEventListener('click', () => toggleCloud(true));
  $('#cloudClose').addEventListener('click', () => toggleCloud(false));
  upd();
}
function toggleCloud(open) {
  $('#cloudPanel').hidden = !open;
  $('#cloudBtn').setAttribute('aria-expanded', open);
  if (open) { $('#tipPos').textContent = `${Math.round($('#tipTrack').scrollLeft / ($('#tipTrack').clientWidth || 1)) + 1} / ${tips.length}`; $('#cloudClose').focus(); }
  else $('#cloudBtn').focus();
}

/* ---------- wiring ---------- */
function wire() {
  const q = $('#q');
  const onInput = debounce(() => {
    showSuggest(suggestions(q.value));
    // Live text filtering only when no area is active (area searches go through suggestions/Enter).
    if (!q.value.trim()) { state.query = ''; if (!state.area) render(); }
  }, 120);
  q.addEventListener('input', onInput);
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); moveSuggest(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveSuggest(-1); }
    else if (e.key === 'Escape') { hideSuggest(); }
  });
  q.addEventListener('blur', () => setTimeout(hideSuggest, 150));
  $('#searchForm').addEventListener('submit', (e) => { e.preventDefault(); submitSearch(); q.blur(); });
  $('#suggest').addEventListener('mousedown', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) { e.preventDefault(); chooseSuggestion(sugItems[+li.dataset.i]); q.blur(); }
  });

  $('#areaChip').addEventListener('click', () => { $('#q').value = ''; setArea(null); });
  $('#nearbyBtn').addEventListener('click', nearby);
  $('#addBtn').addEventListener('click', () => {
    const prefill = {};
    if (state.area && state.area.kind !== 'nearby') {
      prefill.city = state.area.kind === 'city' ? state.area.name : '';
    }
    openAdd(prefill);
  });
  $('#aboutBtn').addEventListener('click', () => $('#aboutDialog').showModal());
  $('#loginBtn').addEventListener('click', () => $('#loginDialog').showModal());

  $('#list').addEventListener('click', (e) => {
    const c = e.target.closest('.card');
    if (c) selectPlace(c.dataset.id, { fly: isDesktop() });
  });
  const emptyHandler = (e) => {
    const b = e.target.closest('[data-empty]');
    if (!b) return;
    const k = b.dataset.empty;
    if (k === 'clear') clearFilters();
    else if (k === 'retry') refresh();
    else if (k === 'nearest') { setArea(null, { fit: false }); selectPlace(b.dataset.id); }
    else if (k === 'add') {
      const a = state.area;
      openAdd(a ? { city: a.kind === 'nearby' ? '' : (a.kind === 'city' ? a.name : a.name), lat: a.lat.toFixed(6), lng: a.lng.toFixed(6), approx: true } : {});
    }
  };
  $('#emptyState').addEventListener('click', emptyHandler);
  $('#mapPanel').addEventListener('click', (e) => { if (e.target.closest('#mapEmpty')) emptyHandler(e); });
  $('#detail').addEventListener('click', onDetailClick);
  $('#detail').addEventListener('submit', onReviewSubmit);
  $('#detail').addEventListener('change', onPhotoChange);

  $$('.view-toggle button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

  $('#addForm').addEventListener('submit', submitAdd);
  $('#pickOnMap').addEventListener('click', startPick);
  $('#pickCancel').addEventListener('click', cancelPick);
  $('#fixForm').addEventListener('submit', submitFix);
  $('#reportForm').addEventListener('submit', submitReport);
  $$('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (!$('#pickBanner').hidden) { cancelPick(); return; }
    if (!$('#cloudPanel').hidden) { toggleCloud(false); return; }
    if (!$('#detail').hidden) closeDetail();
  });
}

async function main() {
  buildFilters();
  buildCloud();
  wire();
  setView('map');
  try {
    store = await createStore();
  } catch (e) {
    console.error(e);
    toast('Nie udało się połączyć z backendem — pokazuję dane demonstracyjne.', 'error');
    const { createLocalStore } = await import('./data/store-local.js');
    store = createLocalStore();
  }
  $('#demoBanner').hidden = store.kind !== 'demo';
  initMap();
  await refresh();
}

// Small debug handle for manual testing in DevTools.
window.FocusSpot = { state };

main();
