// Built-in gazetteer: lets users jump to a city instantly, even when it has no places yet.
// Approximate city-centre coordinates. Extend per country (country code = ISO 3166-1 alpha-2).
export const cities = [
  ['Warszawa', 52.2297, 21.0122], ['Kraków', 50.0614, 19.9372], ['Łódź', 51.7592, 19.456],
  ['Wrocław', 51.1093, 17.0386], ['Poznań', 52.4084, 16.9342], ['Gdańsk', 54.352, 18.6466],
  ['Szczecin', 53.4285, 14.5528], ['Bydgoszcz', 53.1235, 18.0084], ['Lublin', 51.2465, 22.5684],
  ['Białystok', 53.1325, 23.1688], ['Katowice', 50.2649, 19.0238], ['Gdynia', 54.5189, 18.5305],
  ['Częstochowa', 50.8118, 19.1203], ['Radom', 51.4027, 21.1471], ['Toruń', 53.0138, 18.5984],
  ['Sosnowiec', 50.2863, 19.1041], ['Rzeszów', 50.0412, 21.9991], ['Kielce', 50.8661, 20.6286],
  ['Gliwice', 50.2945, 18.6714], ['Olsztyn', 53.7784, 20.4801], ['Zielona Góra', 51.9356, 15.5062],
  ['Opole', 50.6751, 17.9213], ['Gorzów Wielkopolski', 52.7368, 15.2288], ['Bielsko-Biała', 49.8224, 19.0584],
  ['Elbląg', 54.1561, 19.4045], ['Płock', 52.5463, 19.7065], ['Koszalin', 54.1944, 16.1722],
  ['Tarnów', 50.0121, 20.9858], ['Legnica', 51.207, 16.1553], ['Słupsk', 54.4641, 17.0287],
  ['Nowy Sącz', 49.6218, 20.697], ['Zakopane', 49.2992, 19.9496], ['Jelenia Góra', 50.9044, 15.7197],
  ['Sopot', 54.4416, 18.5601], ['Siedlce', 52.1676, 22.2902], ['Kalisz', 51.7611, 18.091],
  ['Piła', 53.1513, 16.7378], ['Przemyśl', 49.7838, 22.7678], ['Zamość', 50.7231, 23.2519],
  ['Lubin', 51.401, 16.2015], ['Wałbrzych', 50.7714, 16.2844], ['Rybnik', 50.0971, 18.5418],
].map(([name, lat, lng]) => ({ name, lat, lng, country: 'PL' }));
