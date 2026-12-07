# FocusSpot

> Wersja online: [navir8.github.io/FocusSpot](https://navir8.github.io/FocusSpot/)

Społecznościowa mapa miejsc do nauki — biblioteki, kawiarnie, coworki i przestrzenie uczelniane w całej Polsce.

> **Wersja demonstracyjna.** Wpisy w `js/data/seed-places.js` opisują prawdziwe miejsca na podstawie stron uczelni (z linkami do źródeł; czego źródło nie podaje, jest `null` = „Brak danych”). Wpisy w `js/data/demo-places.js` są wymyślone (adresy typu „ul. Przykładowa”), a aplikacja oznacza je jako „Przykład”. To nie są prawdziwe, zweryfikowane miejsca.

## Uruchomienie

**Na Macu najprościej:** kliknij dwukrotnie `Uruchom FocusSpot.command`. Otworzy się okno Terminala (serwer) i Safari z aplikacją (inną przeglądarkę ustawisz w tym pliku, np. `open -a "Google Chrome"`). Zamknięcie okna Terminala zatrzymuje serwer. Przy pierwszym uruchomieniu macOS może zapytać o zgodę — wtedy kliknij plik prawym przyciskiem → Otwórz.

Otwarcie `index.html` dwuklikiem (adres `file://`) nie zadziała, bo przeglądarki blokują wtedy moduły JavaScript.

Projekt nie wymaga budowania. Potrzebny jest dowolny serwer plików statycznych (moduły ES nie działają z `file://`):

```bash
cd focusspot
python3 -m http.server 8080      # albo: node scripts/serve.mjs 8080
```

Następnie otwórz <http://localhost:8080>. Do publikacji wystarczy wgrać cały folder (bez `node_modules`) na dowolny hosting statyczny: GitHub Pages, Netlify, Cloudflare Pages, serwer uczelniany.

## Stos technologiczny

- **HTML + CSS + JavaScript (moduły ES), bez frameworka i bez kroku budowania.** Łatwo to hostować, łatwo przejąć i łatwo przenieść później do Vite/React lub Next.js, jeśli projekt urośnie.
- **MapLibre GL JS 6.19.0** dołączony lokalnie w `vendor/maplibre-gl/` (bez zależności od CDN).
- **OpenFreeMap**, styl `liberty`. Atrybucja (OpenFreeMap, © OpenMapTiles, Dane z OpenStreetMap) jest zawsze widoczna i nie zwija się.

## Struktura

```
index.html                 układ, dialogi (dodaj / popraw / zgłoś)
css/app.css                style, mobile-first, tryb ciemny
js/config.js               konfiguracja: mapa, geokoder, backend, flagi funkcji
js/app.js                  stan, wyszukiwanie, filtry, lista, szczegóły, formularze, Chmura nauki
js/map.js                  MapLibre: klastrowanie, wybór punktu, lokalizacja (ładowany leniwie)
js/i18n.js                 słowniki (pl, szkic en), odmiana liczebników
js/data/store.js           wybór backendu
js/data/store-local.js     backend demo: dane przykładowe + localStorage
js/data/store-supabase.js  szablon backendu Supabase (nietestowany)
js/data/seed-places.js     prawdziwe miejsca ze źródłami (Wrocław: SON PWr, A-1 PWr, BUWr)
js/data/demo-places.js     28 przykładowych wpisów z 14 miast
js/data/cities.js          lista ~40 miast (szybkie przejście do miasta bez wpisów)
js/data/tips.js            wskazówki do Chmury nauki ze źródłami i siłą dowodów
supabase/schema.sql        proponowany schemat z RLS
scripts/serve.mjs          prosty serwer lokalny bez zależności
```

## Podłączenie backendu (Supabase)

1. Utwórz projekt i wykonaj `supabase/schema.sql`.
2. W `js/config.js` ustaw `backend: 'supabase'`, `supabase.url` i **wyłącznie** `supabase.anonKey`. Klucza `service_role` nie umieszczaj w kodzie przeglądarki.
3. Dopracuj mapowanie pól w `store-supabase.js` (snake_case → camelCase, `verified` z `field_confirmations`).
4. Przed produkcją: limitowanie zapytań/captcha, jedna ocena na użytkownika, panel moderacji.

## Rozszerzanie na inne kraje

- Pole `country` w danych; `config.geocoder.countryCodes` (np. `'pl,cz,de'`); `cities.js` można rozszerzyć o miasta innych krajów.
- `config.map.defaultBounds` ustala domyślny widok.
- Teksty dynamiczne idą przez `t()` w `js/i18n.js`. Teksty statyczne w `index.html` trzeba jeszcze przenieść do słownika.

## Przygotowane na później (flagi w `config.features`, domyślnie wyłączone)

`savedPlaces`, `checkIn` (zawsze z czasem zgłoszenia, bez udawania danych na żywo), `studyTogether`, `reviews`, `photos`, `languageSwitcher`.

## Geokoder

Dla miejscowości spoza wbudowanej listy, po naciśnięciu Enter, aplikacja pyta Nominatim (OSM). Zgodnie z [zasadami użycia](https://operations.osmfoundation.org/policies/nominatim/) zapytanie idzie tylko po zatwierdzeniu wyszukiwania, bez autouzupełniania. Przy większym ruchu użyj własnej instancji lub komercyjnego dostawcy.
