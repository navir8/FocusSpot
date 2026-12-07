// "Chmura nauki" — short study tips. Each tip states its source and how strong the evidence is.
// evidence: 'strong' = supported by meta-analyses/reviews; 'moderate' = supported but more limited;
// 'practice' = popular method without strong research backing (shown as such, not as science).
export const tips = [
  {
    id: 'retrieval',
    title: 'Sprawdzaj się, zamiast tylko czytać',
    text: 'Po przeczytaniu fragmentu zamknij notatki i spróbuj odtworzyć najważniejsze punkty z pamięci albo rozwiąż kilka pytań. Samo przywoływanie wzmacnia zapamiętywanie bardziej niż ponowne czytanie.',
    evidence: 'strong',
    source: 'Roediger & Karpicke (2006), Psychological Science; Dunlosky i in. (2013), Psychological Science in the Public Interest',
    url: 'https://doi.org/10.1177/1529100612453266',
  },
  {
    id: 'spacing',
    title: 'Rozłóż naukę w czasie',
    text: 'Kilka krótszych sesji w odstępach kilku dni zwykle daje trwalsze efekty niż jedna długa sesja dzień przed egzaminem. Zaplanuj powtórki z wyprzedzeniem.',
    evidence: 'strong',
    source: 'Cepeda i in. (2006), Psychological Bulletin — metaanaliza',
    url: 'https://doi.org/10.1037/0033-2909.132.3.354',
  },
  {
    id: 'interleaving',
    title: 'Mieszaj typy zadań',
    text: 'Przy zadaniach z matematyki czy fizyki przeplataj różne typy problemów zamiast rozwiązywać 20 takich samych z rzędu. Uczysz się wtedy rozpoznawać, jaką metodę wybrać.',
    evidence: 'moderate',
    source: 'Rohrer & Taylor (2007), Instructional Science; Dunlosky i in. (2013)',
    url: 'https://doi.org/10.1007/s11251-007-9015-8',
  },
  {
    id: 'explain',
    title: 'Tłumacz sobie „dlaczego”',
    text: 'Zadawaj pytania „dlaczego to działa?” i odpowiadaj własnymi słowami, łącząc nowy materiał z tym, co już wiesz. Dobrze sprawdza się też w nauce w grupie.',
    evidence: 'moderate',
    source: 'Dunlosky i in. (2013) — elaborative interrogation i self-explanation oceniono jako umiarkowanie skuteczne',
    url: 'https://doi.org/10.1177/1529100612453266',
  },
  {
    id: 'highlight',
    title: 'Zakreślacz to za mało',
    text: 'Podkreślanie i wielokrotne czytanie dają poczucie postępu, ale w przeglądzie badań wypadły słabo. Traktuj je jako start, a potem przejdź do sprawdzania się.',
    evidence: 'strong',
    source: 'Dunlosky i in. (2013), Psychological Science in the Public Interest',
    url: 'https://doi.org/10.1177/1529100612453266',
  },
  {
    id: 'sleep',
    title: 'Sen to część nauki',
    text: 'Podczas snu mózg utrwala to, czego się nauczyłeś. Zarwana noc przed egzaminem często kosztuje więcej, niż daje dodatkowa godzina powtórek.',
    evidence: 'strong',
    source: 'Diekelmann & Born (2010), Nature Reviews Neuroscience — przegląd badań',
    url: 'https://doi.org/10.1038/nrn2762',
  },
  {
    id: 'pomodoro',
    title: 'Pracuj w blokach z przerwami',
    text: 'Ustaw minutnik np. na 25 minut skupienia i 5 minut przerwy. To praktyczna metoda organizacji pracy — wiele osób ją lubi, ale nie ma mocnych badań, że 25 minut to optymalna długość.',
    evidence: 'practice',
    source: 'Technika Pomodoro, Francesco Cirillo — metoda praktyczna, nie wynik badań',
    url: 'https://www.pomodorotechnique.com/',
  },
];

export const evidenceLabel = {
  strong: 'Mocne dowody naukowe',
  moderate: 'Umiarkowane dowody',
  practice: 'Praktyka, bez mocnych badań',
};
