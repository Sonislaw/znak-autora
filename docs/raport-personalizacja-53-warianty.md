# Znak Autora · personalizacja 53 wariantów

13 grudnia 2026 r.

## Zakres zmian

Formularz zachowuje pięć kroków i 13 rodzajów pracy. Konfiguracja z pakietu dopasowuje nazwy, przykłady, proponowane części, pytania o AI i kolejność czynności do 53 wariantów. Dodatkowe elementy i media można wskazać w zakresie. Przy ocenie osobnych części formularz bierze pod uwagę medium każdej z nich. Tekst i odszumione fotografie książki nadal mogą mieć odrębne wyniki w jednej deklaracji.

### Naprawy zakresu

- **Fragment filmu i wybrane kwestie.** Przed przejściem do pytań o AI użytkownik potwierdza publiczne oznaczenie obiektu. Film przyjmuje poprawny przedział czasu lub numer albo nazwę sceny. Przy podanym czasie trwania sprawdza również koniec przedziału. Potwierdzony przedmiot i wybrane warstwy są odrębnymi informacjami.
- **Zmiana źródła doprecyzowania.** Formularz pamięta, skąd przeniesiono wartość i do której części trafiła. Po zatwierdzonej zmianie wariantu usuwa nieaktualną kopię. W przypadku aktualizacji numerów proponuje zastąpienie. Przy ręcznie edytowanym dopisku lub części pasującej do poprzedniego wariantu prosi o decyzję przed podglądem.
- **Wspólny opis publiczny.** Zatwierdzony przedmiot zasila widok procesu, znak, tekst alternatywny, metrykę, rejestr oraz eksporty. Widoczność opcjonalnych szczegółów można poprawić bez ponownego odpowiadania o AI. Przy istotnej zmianie obiektu formularz ponownie pyta o proces.
- **Prywatne dane kodu.** Moduł i zestaw zmian można zidentyfikować tytułem i wersją lub publicznym aliasem. Pomocnicza ścieżka i identyfikator rewizji nie trafiają do publicznego zapisu nowego formularza.

## Pokrycie wariantów

| Rodzaj | Liczba | Warianty |
| --- | ---: | --- |
| Tekst | 6 | Artykuł, esej, wywiad, opowiadanie, wiersz, inna forma |
| Książka | 4 | Druk, e-book, audiobook, wydanie łączone |
| Ilustracja | 3 | Pojedyncza ilustracja, cykl, plansza komiksu |
| Fotografia | 3 | Jedno zdjęcie, seria zdjęć, album fotograficzny |
| Grafika | 5 | Plakat, logo, identyfikacja wizualna, grafika cyfrowa, inna grafika |
| Muzyka | 4 | Partytura, utwór, nagranie, album |
| Podcast | 4 | Rozmowa, reportaż, monolog, wideopodcast |
| Film | 4 | Film, odcinek serialu, krótki materiał, wybrany fragment |
| Napisy | 4 | Język nagrania, tłumaczenie, napisy dla osób niesłyszących, wybrane kwestie |
| Rękodzieło | 3 | Pojedynczy przedmiot, kolekcja, sam wzór |
| Projekt | 5 | Architektura, wnętrza, produkt, interfejs, inna dziedzina |
| Kod | 4 | Aplikacja, biblioteka, moduł, zestaw zmian |
| Inna praca | 4 | Jeden obiekt, zbiór, wydarzenie, publikacja cyfrowa |

Próby przeglądarkowe każdego wariantu obejmują wstawienie przykładu, zakres częściowy i pełny, pomoc techniczną po weryfikacji, brak AI, blokadę po potwierdzeniu twórczego wkładu oraz wstrzymanie przy nieznanym procesie. Sprawdzają także zachowanie odpowiedzi po cofnięciu zmiany przed zatwierdzeniem.

## Porównanie przed i po

Zrzuty „Przed” pochodzą z wcześniejszego publicznego demo. Zrzuty „Po” z testów przeglądarkowych zmienionego formularza.

| Przypadek | Przed | Po |
| --- | --- | --- |
| Fragment filmu | [„Cała praca” bez przedziału](../screenshots/personalizacja-53/przed/film-fragment.png) | [Przedział 00:02:15–00:03:20 na znaku](../screenshots/personalizacja-53/po/film-fragment.png) |
| Seria zmieniona na jedno zdjęcie | [Numery kadrów pozostały na znaku](../screenshots/personalizacja-53/przed/fotografia-zmiana.png) | [Podgląd pojedynczego zdjęcia](../screenshots/personalizacja-53/po/fotografia-zmiana.png) |
| Fotografie w książce | [Czynności zaczynają się od korekty tekstu](../screenshots/personalizacja-53/przed/ksiazka-fotografie.png) | [Redukcja szumu i zaznaczenie obszaru na początku](../screenshots/personalizacja-53/po/ksiazka-fotografie.png) |
| Wywiad | [Ogólne części tekstu](../screenshots/personalizacja-53/przed/wywiad.png) | [Osobne pytania prowadzącego i wypowiedzi rozmówcy](../screenshots/personalizacja-53/po/wywiad.png) |
| Partytura | [Pytanie o wygenerowane wykonanie](../screenshots/personalizacja-53/przed/partytura.png) | [Pytanie o kompozycję partytury](../screenshots/personalizacja-53/po/partytura.png) |

## Zapis i zgodność

Każda pozycja pakietu jest mapowana przez istniejący rodzaj, identyfikator selektora i wartość opcji. Zasady kwalifikacji mają nadal wersję 0.1. Serwer odtwarza przedmiot, zakres i plan pytań z żądania, a wynik wylicza dotychczasowym mechanizmem.

Nowe wpisy oznaczane są wersją konfiguracji `personalizacja-1.1`. Zatwierdzony przedmiot jest zapisywany w dotychczasowej kolumnie JSONB `scope_snapshot`. Czytnik obsługuje również wpisy bez nowego pola. Wydane numery, adresy i oświadczenia zachowują swoją historię. Zmiana korzysta z istniejącej migracji zakresu i nie wymaga nowej migracji.

## Testy

Przed zmianami przeszły 162 próby Vitest i 70 prób Playwright lokalnego demo. Osobno uruchomiono testy z pakietu po rozpakowaniu i przejrzeniu kodu. Konfiguracja w projekcie jest identyczna z dołączonym plikiem JSON.

| Środowisko | Polecenie lub tryb | Wynik |
| --- | --- | --- |
| Pakiet referencyjny | `node --test --test-reporter=dot kontekst.test.mjs` | 60 zaliczonych |
| Logika, walidacja i baza PGlite | `corepack pnpm test` | 276 zaliczonych, w tym 114 nowych prób |
| Przeglądarka, wszystkie warianty | `ZNAK_AUTORA_TEST_MODE=variants`, `corepack pnpm test:e2e --workers=4 --retries=1 --timeout=50000` | 124 zaliczone. Po jednym pełnym przebiegu dla 53 wariantów i dziewięć prób przekrojowych na komputerze oraz emulowanym telefonie |
| Przeglądarka, regresja demo | `ZNAK_AUTORA_TEST_MODE=demo`, `corepack pnpm test:e2e --workers=4 --retries=1 --timeout=50000` | 66 zaliczonych |
| Przeglądarka, testowy rejestr | `ZNAK_AUTORA_TEST_MODE=live`, `corepack pnpm test:e2e --workers=2 --retries=1 --timeout=65000` | 22 zaliczone. Obejmują wystawienie, historyczny wpis, rejestr, eksport PNG, SVG i TXT oraz odczyt QR |
| Przeglądarka, awaria usługi | `ZNAK_AUTORA_TEST_MODE=outage`, `corepack pnpm test:e2e --workers=2 --retries=1 --timeout=60000` | 4 zaliczone |
| TypeScript i kompilacja Workera | `corepack pnpm typecheck`, `corepack pnpm build --dotenv tests/support/local.env` | Oba polecenia zakończone poprawnie |

Próby dostępności obejmowały klawiaturę, szerokości 320 i 390 px, emulację powiększenia 200% oraz długie oznaczenie sceny z polskimi znakami. Próby na telefonie wykonano w emulacji Chromium. Deklaracje z numerem, eksportem i kodem QR wystawiano w lokalnym środowisku testowym z PGlite i atrapą usług Supabase.

## Wdrożenie publiczne

13 grudnia 2026 r. o 19:00 czasu warszawskiego Cloudflare opublikował wersję Workera `7ac4ba06-46de-4a31-8649-bcc0a19aa121` dla 100% ruchu. Manifest na publicznym adresie wskazał kompilację Nuxt `1f2642ae-161c-4f42-86e7-f16a69d433d3`. [Formularz w publicznym demo](https://znak-autora.moje-miasto-to-trojmiasto.workers.dev/utworz)

Na opublikowanej wersji sprawdzono wszystkie 53 opcje oraz trzy przebiegi na komputerze i emulowanym telefonie. Fragment filmu wymagał potwierdzenia, a przedział znalazł się w grafice i jej opisie dostępności. Zmiana serii na jedno zdjęcie usunęła poprzednie numery na znaku. Przy samych fotografiach w książce lista zaczynała się od redukcji szumu i zaznaczenia obszaru. Odczyt przykładowego historycznego wpisu i filtrowanie rejestru także przeszły. Na publicznym adresie aktywny jest tryb podglądu demonstracyjnego.

## Pliki

- Konfiguracja z pakietu, mapowanie wariantów i wspólna walidacja. [warianty.pl.json](../shared/warianty.pl.json), [personalizacja.ts](../shared/personalizacja.ts), [formularz.ts](../shared/formularz.ts)
- Kroki formularza, kontrola powiązanych wartości i dobór pytań. [utworz.vue](../app/pages/utworz.vue), [szkic-formularza.ts](../app/utils/szkic-formularza.ts), [PrzedmiotDeklaracji.vue](../app/components/PrzedmiotDeklaracji.vue), [ZakresPracy.vue](../app/components/ZakresPracy.vue), [PoleProfilu.vue](../app/components/PoleProfilu.vue), [ProcesPracy.vue](../app/components/ProcesPracy.vue)
- Widok, odczyt i eksport publicznego zakresu. [MetrykaZnaku.vue](../app/components/MetrykaZnaku.vue), [PodgladZnaku.vue](../app/components/PodgladZnaku.vue), [PozycjaRejestru.vue](../app/components/PozycjaRejestru.vue), [znak.ts](../app/utils/znak.ts), [deklaracje.ts](../shared/deklaracje.ts), [API wystawiania](../server/api/deklaracje/index.post.ts)
- Testy. [personalizacja.test.ts](../tests/unit/personalizacja.test.ts), [warianty.spec.ts](../tests/e2e/warianty.spec.ts), [deklaracje.spec.ts](../tests/e2e/deklaracje.spec.ts)
