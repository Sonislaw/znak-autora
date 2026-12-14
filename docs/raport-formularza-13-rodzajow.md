# Znak Autora · raport z realizacji formularza

13 grudnia 2026 r.

## Zakres zmian

Formularz `/utworz` ma pięć kroków. Po wyborze jednego z 13 rodzajów pokazuje jego pola, przykład, listę części i pytania o użycie AI. Podpisujący może opisać wspólny proces, ocenić części osobno, dodać własną część i doprecyzować zakres numerami ujęć, nazwą modułu lub innym oznaczeniem. Po sprawdzeniu wszystkich grup formularz wylicza jeden podpis i pokazuje pełny zakres w podglądzie.

Konfigurację odtworzono z całego katalogu w `Znak-Autora-formularz-13-rodzajow.md`. Dostępne archiwum zawierało wcześniejszy kontekst, prototyp HTML i PDF Zasad 0.1. Osobne pliki `profiles.pl.json`, `form-core.mts` i zestaw 124 prób referencyjnych były niedostępne. Przypadki z Markdownu przeniesiono do testów Vitest i Playwright uruchamianych na kodzie aplikacji. PDF w projekcie ma identyczną sumę SHA-256 jak PDF z archiwum.

W książce „Latarnia na wydmie” deklaracja obejmuje tekst główny i fotografie ze stron 8–12, a okładka jest poza zakresem. Tekst ma ocenę „Bez użycia AI”, fotografie mają ocenę „AI tylko do redukcji szumu”. Podpis zbiorczy wymienia tylko redukcję szumu. Pytania o okładkę i głos lektora pozostają poza oceną tego zakresu.

## Odbiór poszczególnych profili

Każda pozycja w tabeli odpowiada próbie wykonanej w lokalnym demo na komputerze i emulowanym telefonie. Kolumna „Pomoc techniczna” wskazuje czynność wybraną podczas próby. Vitest sprawdził też cztery pytania każdego profilu i pytanie uzupełniające w wariantach „Tak”, „Nie wiem” i bez odpowiedzi oraz obie sytuacje twórców opisane w katalogu.

| Rodzaj i klucz profilu | Dane i warunki | Zakres | Bez AI | Pomoc techniczna | Wstrzymanie | Brak znaku | Podgląd |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Tekst · `text` | OK | OK | OK | Poprawa literówek | OK | OK | OK |
| Książka · `book` | OK | OK | OK | Poprawa literówek | OK | OK | OK |
| Ilustracja · `illustration` | OK | OK | OK | Zaznaczenie obszaru | OK | OK | OK |
| Fotografia · `photo` | OK | OK | OK | Redukcja szumu | OK | OK | OK |
| Grafika · `graphic` | OK | OK | OK | Zaznaczenie obszaru | OK | OK | OK |
| Muzyka · `music` | OK | OK | OK | Redukcja szumu | OK | OK | OK |
| Podcast · `podcast` | OK | OK | OK | Redukcja szumu | OK | OK | OK |
| Film · `film` | OK | OK | OK | Redukcja szumu | OK | OK | OK |
| Napisy · `subtitles` | OK | OK | OK | Transkrypcja nagrania | OK | OK | OK |
| Rękodzieło · `craft` | OK | OK | OK | Wyszukanie źródeł | OK | OK | OK |
| Projekt · `design` | OK | OK | OK | Wyszukanie źródeł | OK | OK | OK |
| Kod · `code` | OK | OK | OK | Wyszukanie źródeł | OK | OK | OK |
| Inna praca · `other` | OK | OK | OK | Wyszukanie źródeł | OK | OK | OK |

## Dane i zgodność wsteczna

- Klucze z pierwszej kolumny tabeli mapują się na dotychczasowe polskie wartości `kind` w PostgreSQL i filtrach rejestru. Żądania nowego formularza są oznaczone `schemaVersion=2` i `profileVersion=1.0`. Oba formaty żądania stosują Zasady 0.1.
- Migracja dodaje `scope_snapshot`, który przechowuje zatwierdzone części, doprecyzowania, wyłączenia, wyniki grup i szczegóły publiczne. Wystawienie, przydział numeru i korekta nadal korzystają z jednej transakcji. Serwer wylicza wynik i zapis publiczny na podstawie danych z formularza. Zapis roboczy pozostaje w pamięci formularza.
- Historyczne `scope` i `exclude` pozostają gotowymi opisami wraz z pierwotnym oświadczeniem. Przy korekcie starszego wpisu formularz pokazuje ten opis i prosi o świadome rozpisanie części. Nowe wpisy przechowują pełne listy, a dotychczasowe pola tekstowe zawierają ich pełny opis dla starszych czytników.
- Migrację należy zastosować przed aktualizacją aplikacji połączonej z bazą. Przed pierwszym zapisem w nowym formacie wycofanie może odtworzyć poprzedni RPC i ograniczenia bazy. Po zapisaniu nowych wpisów należy zachować kolumnę z zakresem, RPC i czytnik tego formatu oraz w razie potrzeby wycofać ścieżkę wystawiania. Zachowuje to treść pod stabilnymi adresami.

## Testy

Przed zmianami przeszły 24 próby Vitest i 32 próby Playwright w lokalnym demo.

| Środowisko | Polecenie | Wynik |
| --- | --- | --- |
| Logika, walidacja i PGlite | `corepack pnpm test` | 162 zaliczone, w tym 137 dla nowego formularza i 6 bazodanowych |
| Lokalne demo | `ZNAK_AUTORA_TEST_MODE=demo`, `corepack pnpm test:e2e --workers=4 --retries=1 --timeout=50000` | 70 zaliczonych w Chromium i emulowanym telefonie |
| Wystawianie z testową bazą i zastępczym API Supabase | `ZNAK_AUTORA_TEST_MODE=live`, `corepack pnpm test:e2e --workers=2 --retries=1 --timeout=65000` | 18 zaliczonych, w tym zapis i filtr rejestru dla każdego rodzaju, idempotencja, korekta, wycofanie, zgłoszenie i odwołanie |
| Symulacja niedostępności usług | `ZNAK_AUTORA_TEST_MODE=outage`, `corepack pnpm test:e2e --workers=2 --retries=1 --timeout=60000` | 4 zaliczone, w tym zachowanie podglądu |
| Typy i kompilacja | `corepack pnpm typecheck` oraz `corepack pnpm build --dotenv tests/support/local.env` | Oba polecenia zakończone poprawnie |
| Lokalny Cloudflare Worker po kompilacji | `corepack pnpm preview:worker --local --ip 127.0.0.1 --port 3163 --env-file tests/support/local.env --var NUXT_PUBLIC_REGISTRY_LIVE:false` | HTTP 200 dla formularza, filtrowanego rejestru i historycznego wpisu. W Chromium przeszedł podgląd książki przy powiększeniu 200% i szerokości 320 CSS px, bez poziomego przewijania |

Test eksportu porównał znak, TXT i publiczny wpis z testowej bazy. Odczytał adres z kodu QR w PNG, sprawdził odstęp tekstu od QR w SVG i potwierdził obecność wszystkich ośmiu czynności technicznych oraz pełnych wyłączeń, w tym długiego ciągu bez spacji. Osobne testy objęły klawiaturę, cofnięcie zmian w formularzu, zmianę rodzaju, odświeżenie demo oraz szerokość 320 px.

W trakcie odbioru poprawiono normalizację kolejności publikowanych szczegółów, rozdzielenie dostępnych nazw i opisów opcji zakresu oraz selektory prób przeglądarkowych. Vite wyświetla ostrzeżenie o przestarzałej opcji `css.devSourcemap`, a Rollup ostrzeżenia dotyczące adnotacji w Zod. Końcowe przebiegi testów i kompilacja zakończyły się poprawnie.

Wystawianie deklaracji, korekty i migrację sprawdzono w środowisku testowym. Publiczna instancja działa w trybie demo z przykładowym rejestrem.

## Publiczne demo

13 grudnia 2026 r. wdrożono wersję Cloudflare Worker `5750ed9d-2305-413b-a3de-fcd9e56232f8` dla 100% ruchu. Manifest Nuxt pod publicznym adresem zgadza się z kompilacją `8391415b-57c0-4b67-9bce-37edce6441c7`. [Otwórz formularz](https://znak-autora.moje-miasto-to-trojmiasto.workers.dev/utworz)

Na publicznym adresie sprawdzono ścieżkę bez AI we wszystkich 13 profilach w Chromium na komputerze i emulowanym telefonie. Na obu widokach przeszedł też przypadek książki z osobną oceną tekstu i odszumionych fotografii. Sprawdzono stronę główną, filtr Fotografia, historyczny wpis `ZA-2026-0001` i zakończenie formularza na podglądzie demo.

## Widoki odbioru

| Scenariusz | Komputer | Telefon |
| --- | --- | --- |
| Książka z osobnym procesem tekstu i fotografii | [Podgląd](../screenshots/formularz-13-rodzajow/ksiazka-komputer.png) | [Podgląd](../screenshots/formularz-13-rodzajow/ksiazka-telefon.png) |
| Zdjęcia z serii, kadry 03–07 | [Podgląd](../screenshots/formularz-13-rodzajow/fotografia-komputer.png) | [Podgląd](../screenshots/formularz-13-rodzajow/fotografia-telefon.png) |
| Film, przedział 00:02:15–00:03:20 | [Podgląd](../screenshots/formularz-13-rodzajow/film-komputer.png) | [Podgląd](../screenshots/formularz-13-rodzajow/film-telefon.png) |
| Kod, moduł `src/calendar` | [Podgląd](../screenshots/formularz-13-rodzajow/kod-komputer.png) | [Podgląd](../screenshots/formularz-13-rodzajow/kod-telefon.png) |
| Inna praca, instalacja dźwiękowa | [Podgląd](../screenshots/formularz-13-rodzajow/inna-praca-komputer.png) | [Podgląd](../screenshots/formularz-13-rodzajow/inna-praca-telefon.png) |

## Pliki

- Konfiguracja, mapowanie, walidacja i publiczna reprezentacja. [profiles.pl.json](../shared/profiles.pl.json), [profiles.ts](../shared/profiles.ts), [formularz.ts](../shared/formularz.ts), [teksty-pl.json](../shared/teksty-pl.json), [deklaracje.ts](../shared/deklaracje.ts)
- Pięć kroków formularza i wspólne komponenty pól. [utworz.vue](../app/pages/utworz.vue), [PoleProfilu.vue](../app/components/PoleProfilu.vue), [ZakresPracy.vue](../app/components/ZakresPracy.vue), [ProcesPracy.vue](../app/components/ProcesPracy.vue), [PytanieTakNie.vue](../app/components/PytanieTakNie.vue)
- Widok wpisu i renderowanie znaku. [MetrykaZnaku.vue](../app/components/MetrykaZnaku.vue), [PodgladZnaku.vue](../app/components/PodgladZnaku.vue), [znak.ts](../app/utils/znak.ts)
- Wystawienie, odczyt, zabezpieczenia żądania i migracja. [index.post.ts](../server/api/deklaracje/index.post.ts), [registry.ts](../server/utils/registry.ts), [api.ts](../server/utils/api.ts), [api-safety.ts](../server/middleware/api-safety.ts), [20261213160000_profiled_scope.sql](../supabase/migrations/20261213160000_profiled_scope.sql)
- Testy. [formularz.test.ts](../tests/unit/formularz.test.ts), [testy bazy](../tests/db/deklaracje.test.ts), [profile.spec.ts](../tests/e2e/profile.spec.ts), [demo.spec.ts](../tests/e2e/demo.spec.ts), [deklaracje.spec.ts](../tests/e2e/deklaracje.spec.ts), [outage.spec.ts](../tests/e2e/outage.spec.ts), [wizard.ts](../tests/support/wizard.ts), [playwright.config.ts](../playwright.config.ts)
