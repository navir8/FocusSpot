// TEST DATA — invented reviews for the fictional demo places only (never for real places).
// Generated deterministically so every demo place gets 3–5 reviews; each is marked isTest: true.

const AUTHORS = ['Ola K.', 'Michał W.', 'Zuzia', 'Bartek P.', 'Natalia R.', 'Kuba', 'Wiktoria S.', 'Paweł D.',
  'Ania M.', 'Szymon', 'Julia T.', 'Igor N.', 'Magda L.', 'Kacper Z.', 'Hania', 'Tomek B.'];

const POOL = {
  library: [
    [5, 'Najlepsze miejsce przed kolokwium. Cisza jak makiem zasiał, a wifi nie rwie.'],
    [4, 'Dobre biurka i lampki, ale po 16 trudno o miejsce przy gniazdku.'],
    [5, 'Przychodzę tu co tydzień z notatkami. Obsługa pomocna, można zostawić kurtkę w szatni.'],
    [3, 'Trochę za zimno na sali, warto wziąć bluzę. Poza tym spokojnie.'],
    [4, 'Fajna sala z dużymi oknami. W sesji robi się tłoczno, lepiej przyjść rano.'],
    [5, 'Wolny dostęp do książek z mojego kierunku to ogromny plus.'],
    [4, 'Krzesła wygodne na kilka godzin. Brakuje tylko automatu z kawą.'],
  ],
  cafe: [
    [4, 'Dobra kawa i nikt nie wygania po godzinie. Muzyka czasem za głośna.'],
    [5, 'Idealne na naukę w parze — duże stoły i gniazdka przy ścianie.'],
    [3, 'Klimat super, ale w weekendy tłok i trudno się skupić.'],
    [4, 'Wypada coś zamówić co jakiś czas, ale ceny w porządku.'],
    [5, 'Moje ulubione miejsce na powtórki z grupą. Ciasto marchewkowe polecam.'],
    [2, 'Za głośno na samodzielną naukę, raczej na luźne spotkanie projektowe.'],
    [4, 'Szybkie wifi, miła obsługa. Wieczorem robi się bardziej gwarno.'],
  ],
  coworking: [
    [5, 'Karnet dzienny się opłaca przed obroną — cisza, monitor, kawa w cenie.'],
    [4, 'Profesjonalne warunki, sala na spotkania do zarezerwowania. Cena raczej nie na co dzień.'],
    [4, 'Dobre miejsce na długą pracę nad projektem w grupie.'],
    [3, 'Wygodnie, ale trzeba pilnować rezerwacji, bo boksy szybko znikają.'],
    [5, 'Świetna atmosfera, poznałam tu ludzi z innych kierunków.'],
  ],
  campus: [
    [5, 'Blisko zajęć, więc idealne między wykładami. Dużo gniazdek.'],
    [4, 'Dobre na naukę w grupie, ale nie licz na ciszę w przerwach.'],
    [4, 'Legitymacja przy wejściu i jesteś w środku. Wygodne pufy i tablice.'],
    [3, 'W sesji brakuje miejsc, trzeba przyjść przed 9.'],
    [5, 'Sale do pracy grupowej to złoto przy projektach zaliczeniowych.'],
  ],
  other: [
    [4, 'Spokojne miejsce, warto sprawdzić godziny przed wyjściem.'],
    [3, 'W porządku na godzinę, dwie.'],
    [5, 'Zaskakująco dobre warunki do nauki.'],
  ],
};

// Small deterministic PRNG so the data looks the same on every load.
function rng(seed) {
  let x = 0;
  for (const c of seed) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export function demoReviewsFor(place) {
  const r = rng(place.id);
  const pool = POOL[place.type] || POOL.other;
  const n = 3 + Math.floor(r() * 3); // 3–5
  const used = new Set();
  const out = [];
  for (let i = 0; i < n; i++) {
    let k = Math.floor(r() * pool.length);
    while (used.has(k) && used.size < pool.length) k = (k + 1) % pool.length;
    used.add(k);
    const [rating, text] = pool[k];
    const daysAgo = 3 + Math.floor(r() * 200);
    const d = new Date(2026, 11, 6 - daysAgo);
    out.push({
      id: `${place.id}-r${i}`,
      author: AUTHORS[Math.floor(r() * AUTHORS.length)],
      rating,
      text,
      date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      isTest: true,
    });
  }
  return out;
}
