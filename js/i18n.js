// Minimal i18n. Add a locale object and set config.locale to switch.
// Missing keys fall back to Polish.
import { config } from './config.js';

const pl = {
  'type.library': 'Biblioteka',
  'type.cafe': 'Kawiarnia',
  'type.coworking': 'Coworking',
  'type.campus': 'Przestrzeń uczelniana',
  'type.other': 'Inne',

  'unknown': 'Brak danych',
  'cost.free': 'Bezpłatnie',
  'cost.paid': 'Płatne',
  'cost.purchase_expected': 'Wypada coś kupić',

  'access.open': 'Bez legitymacji',
  'access.student_id': 'Wymagana legitymacja studencka',
  'access.other': 'Wymagane inne uprawnienie',

  'mode.solo': 'Nauka w pojedynkę',
  'mode.group': 'Nauka w grupie',
  'mode.both': 'Samemu i w grupie',

  'amenity.wifi': 'Wi-Fi',
  'amenity.sockets': 'Gniazdka',
  'amenity.quiet': 'Cisza',
  'amenity.accessible': 'Dostępne dla osób z niepełnosprawnościami',

  'filter.free': 'Bezpłatne',
  'filter.purchase': 'Wymaga zakupu',
  'filter.students': 'Dla studentów',
  'filter.group': 'Dobre do grupy',
  'filter.quiet': 'Ciche',
  'filter.wifi': 'Wi-Fi',
  'filter.sockets': 'Gniazdka',

  'field.hours': 'Godziny otwarcia',
  'field.cost': 'Koszty',
  'field.access': 'Dostęp',
  'field.mode': 'Tryb nauki',
  'field.amenities': 'Udogodnienia',
  'field.location': 'Adres i lokalizacja',

  'count.one': '{n} miejsce',
  'count.few': '{n} miejsca',
  'count.many': '{n} miejsc',
};

const en = {
  'type.library': 'Library', 'type.cafe': 'Café', 'type.coworking': 'Coworking', 'type.campus': 'Campus space', 'type.other': 'Other',
  'cost.free': 'Free', 'cost.paid': 'Paid', 'cost.purchase_expected': 'Buy something',
};

const locales = { pl, en };

export function t(key, vars = {}) {
  const dict = locales[config.locale] || pl;
  const s = dict[key] ?? pl[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

// Polish plural forms.
export function tCount(n) {
  const mod10 = n % 10, mod100 = n % 100;
  const form = n === 1 ? 'one' : (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) ? 'few' : 'many';
  return t(`count.${form}`, { n });
}
