// DEMO DATA — fictional entries for UI testing only.
// Names, addresses ("ul. Przykładowa" etc.), opening hours and prices are made up and do NOT describe
// real places. Coordinates are only roughly placed inside each city so the map has something to show.
// Every record carries isDemo: true and the UI labels it "Przykład".

const A = { wifi: true, sockets: true, quiet: true, accessible: true };
const am = (wifi, sockets, quiet, accessible) => ({ wifi, sockets, quiet, accessible });

// p(id, name, type, city, district, address, lat, lng, extra)
function p(id, name, type, city, district, address, lat, lng, x = {}) {
  const v = x.verified || '2026-10-15';
  return {
    id: `demo-${id}`,
    isDemo: true,
    source: 'demo',
    status: 'active',
    country: 'PL',
    name, type, city, district, address, lat, lng,
    hours: x.hours || 'pn–pt 9:00–20:00, sob 10:00–16:00',
    cost: x.cost || 'free',
    costNote: x.costNote || '',
    access: x.access || 'open',
    accessNote: x.accessNote || '',
    mode: x.mode || 'both',
    amenities: x.amenities || A,
    note: x.note || '',
    photos: [],
    rating: x.rating || { sum: 0, count: 0 },
    verified: {
      hours: x.vHours || v, cost: v, access: v, mode: v, amenities: x.vAmenities || v, location: v,
    },
    reports: { closed: 0, outdated: 0, other: 0 },
  };
}

export const demoPlaces = [
  // Wrocław
  p(1, 'Czytelnia Pod Zegarem', 'library', 'Wrocław', 'Stare Miasto', 'ul. Przykładowa 12', 51.1102, 17.0331,
    { mode: 'solo', note: 'Przykładowa notatka: duża sala, najlepiej rano.', rating: { sum: 23, count: 5 } }),
  p(2, 'Kawiarnia Zeszyt', 'cafe', 'Wrocław', 'Nadodrze', 'ul. Testowa 4', 51.1191, 17.0302,
    { cost: 'purchase_expected', costNote: 'Przykład: wypada zamówić napój co 2 godziny.', amenities: am(true, true, false, true), mode: 'group', rating: { sum: 14, count: 4 } }),
  p(4, 'Cowork Odra Desk', 'coworking', 'Wrocław', 'Przedmieście Świdnickie', 'ul. Wzorcowa 8', 51.1001, 17.0262,
    { cost: 'paid', costNote: 'Przykład: karnet dzienny.', hours: 'codziennie 8:00–22:00', mode: 'both', vHours: '2025-11-02' }),

  // Warszawa
  p(5, 'Biblioteka Na Skarpie', 'library', 'Warszawa', 'Powiśle', 'ul. Przykładowa 3', 52.2391, 21.0254,
    { mode: 'solo', rating: { sum: 28, count: 6 } }),
  p(6, 'Kafejka Notatnik', 'cafe', 'Warszawa', 'Śródmieście', 'ul. Testowa 21', 52.2297, 21.0115,
    { cost: 'purchase_expected', amenities: am(true, false, false, true), mode: 'group' }),
  p(7, 'Strefa Cichej Nauki', 'campus', 'Warszawa', 'Ochota', 'ul. Demonstracyjna 5', 52.2155, 20.9846,
    { access: 'student_id', hours: 'pn–sob 8:00–22:00', rating: { sum: 19, count: 4 } }),
  p(8, 'Hub Praga Desk', 'coworking', 'Warszawa', 'Praga-Północ', 'ul. Wzorcowa 40', 52.2549, 21.0352,
    { cost: 'paid', amenities: am(true, true, false, true), verified: '2025-04-20' }),
  p(9, 'Mediateka Mokotów', 'library', 'Warszawa', 'Mokotów', 'ul. Przykładowa 77', 52.1937, 21.0337,
    { amenities: am(true, true, true, false), mode: 'both' }),

  // Kraków
  p(10, 'Czytelnia Pod Arkadami', 'library', 'Kraków', 'Stare Miasto', 'ul. Przykładowa 9', 50.0627, 19.9353,
    { mode: 'solo', rating: { sum: 25, count: 5 } }),
  p(11, 'Kawiarnia Przypis', 'cafe', 'Kraków', 'Kazimierz', 'ul. Testowa 15', 50.0513, 19.9449,
    { cost: 'purchase_expected', amenities: am(true, true, false, false), mode: 'group' }),
  p(12, 'Sala Samodzielnej Pracy B2', 'campus', 'Kraków', 'Czarna Wieś', 'ul. Demonstracyjna 30', 50.0668, 19.9196,
    { access: 'student_id', hours: 'pn–pt 8:00–20:00' }),
  p(13, 'Cowork Wisła Room', 'coworking', 'Kraków', 'Zabłocie', 'ul. Wzorcowa 2', 50.0478, 19.9612,
    { cost: 'paid', mode: 'group' }),

  // Poznań
  p(14, 'Biblioteka Stary Rynek', 'library', 'Poznań', 'Stare Miasto', 'ul. Przykładowa 18', 52.4095, 16.9335,
    { rating: { sum: 12, count: 3 } }),
  p(15, 'Kawiarnia Margines', 'cafe', 'Poznań', 'Jeżyce', 'ul. Testowa 6', 52.4128, 16.9049,
    { cost: 'purchase_expected', amenities: am(true, true, false, true) }),

  // Gdańsk / Gdynia / Sopot
  p(16, 'Czytelnia Nad Motławą', 'library', 'Gdańsk', 'Śródmieście', 'ul. Przykładowa 1', 54.3489, 18.6553,
    { mode: 'solo' }),
  p(17, 'Strefa Projektowa Oliwa', 'campus', 'Gdańsk', 'Oliwa', 'ul. Demonstracyjna 11', 54.3962, 18.5754,
    { access: 'student_id', mode: 'group' }),
  p(18, 'Cowork Port Desk', 'coworking', 'Gdynia', 'Śródmieście', 'ul. Wzorcowa 14', 54.5186, 18.5401,
    { cost: 'paid' }),

  // Łódź
  p(19, 'Mediateka Piotrkowska', 'library', 'Łódź', 'Śródmieście', 'ul. Przykładowa 100', 51.7655, 19.4571,
    { amenities: am(true, false, true, true) }),
  p(20, 'Kawiarnia Fabryka Notatek', 'cafe', 'Łódź', 'Księży Młyn', 'ul. Testowa 33', 51.7578, 19.4794,
    { cost: 'purchase_expected', mode: 'group' }),

  // Lublin
  p(21, 'Czytelnia Krakowskie', 'library', 'Lublin', 'Śródmieście', 'ul. Przykładowa 44', 51.2481, 22.5617, {}),
  p(22, 'Sala Grupowa Kampus Lublin', 'campus', 'Lublin', 'Czechów', 'ul. Demonstracyjna 2', 51.2559, 22.5418,
    { access: 'other', accessNote: 'Przykład: wejście po rezerwacji w portalu uczelni.', mode: 'group' }),

  // Katowice
  p(23, 'Biblioteka Strefa Kultury', 'library', 'Katowice', 'Śródmieście', 'ul. Przykładowa 7', 50.2649, 19.0261,
    { hours: 'wt–sob 10:00–19:00', rating: { sum: 8, count: 2 } }),
  p(24, 'Cowork Spodek Desk', 'coworking', 'Katowice', 'Koszutka', 'ul. Wzorcowa 19', 50.2701, 19.0313,
    { cost: 'paid', amenities: am(true, true, false, true) }),

  // Szczecin, Białystok, Rzeszów, Toruń, Olsztyn
  p(25, 'Czytelnia Wały', 'library', 'Szczecin', 'Centrum', 'ul. Przykładowa 23', 53.4293, 14.5567, {}),
  p(26, 'Kawiarnia Zakładka', 'cafe', 'Białystok', 'Centrum', 'ul. Testowa 8', 53.1312, 23.1611,
    { cost: 'purchase_expected', amenities: am(true, false, false, true) }),
  p(27, 'Strefa Nauki Kampus Rzeszów', 'campus', 'Rzeszów', 'Pobitno', 'ul. Demonstracyjna 16', 50.0198, 22.0198,
    { access: 'student_id' }),
  p(28, 'Biblioteka Starówka', 'library', 'Toruń', 'Stare Miasto', 'ul. Przykładowa 5', 53.0103, 18.6071,
    { mode: 'solo', vAmenities: '2025-03-10' }),
  p(29, 'Kawiarnia Kortowo Notes', 'cafe', 'Olsztyn', 'Kortowo', 'ul. Testowa 2', 53.7586, 20.4566,
    { cost: 'purchase_expected', mode: 'group' }),
];
