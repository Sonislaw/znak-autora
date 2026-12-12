# Plan realizacji MVP Znak Autora

## Cel i punkt wyjścia

Twórca może bezpłatnie opisać proces powstania konkretnej wersji pracy, złożyć oświadczenie i pobrać znak. Odbiorca może zeskanować QR, odczytać podpis, zakres i wyłączenia oraz sprawdzić aktualny status wpisu. Twórca ma dostęp do historii swoich deklaracji i może zareagować na błąd lub zgłoszenie.

Repozytorium przed rozpoczęciem realizacji zawiera README. Projekt Supabase **Znak Autora** (`akthmadsoxlajpzrzgeo`) we Frankfurcie jest aktywny. Schemat `public` ma zero tabel. Docelową domeną jest `znakautora.pl`. Dostęp do DNS, konfigurację Workers i dostarczanie poczty trzeba potwierdzić przed publikacją. [Projekt Supabase](https://supabase.com/dashboard/project/akthmadsoxlajpzrzgeo)

Decyzje produktowe pochodzą z `Znak-Autora-kontekst-dla-agenta-AI.md`. `Znak-Autora-prototyp.html` wyznacza zachowanie formularza i eksportów, a `Znak-Autora-zasady-0.1.pdf` opisuje zasady pilotażu. Prototyp zapisuje wpisy na czas sesji, umieszcza tekst w QR i pobiera zgłoszenie jako TXT. MVP wprowadza trwałe wpisy, adresy w QR oraz rozpatrywanie zgłoszeń.

## Reguły, które implementujemy

| Odpowiedzi o zadeklarowanym zakresie | Zachowanie formularza |
| --- | --- |
| Twórca zna proces i potwierdza, że AI w nim nie użyto | Podpis **Bez użycia AI** |
| Twórca zna proces, użycie obejmuje wyłącznie dozwolone czynności i efekt każdej sprawdzono | Podpis **AI tylko do…** z pełną listą wykonanych czynności |
| AI proponowała pomysły do tej pracy, choćby odrzucone, tworzyła treść albo wykonała czynność spoza listy | Blokada znaku dla tego zakresu |
| Proces, czynność albo jej skutek budzi wątpliwość lub efektu jeszcze nie sprawdzono | Wstrzymanie decyzji i wskazanie, co wyjaśnić |
| Brakuje odpowiedzi wymaganej w bieżącej gałęzi | Formularz wskazuje pole do uzupełnienia |

Osiem czynności i gotowe sformułowania po „AI tylko do” pochodzą z wersji 0.1. Są to poprawa literówek, korekta interpunkcji, redukcja szumu, zaznaczenie obszaru do ręcznej edycji, wyszukanie źródeł, porządkowanie plików, zapis dyktowanej wypowiedzi i transkrypcja. Zachować warunki poszczególnych czynności, kolejność listy i regułę pierwszeństwa wątpliwości przy jednoczesnym wyborze „inna czynność” i „nie mam pewności”.

Formularz zaczyna od twórcy lub podpisu zespołu, tytułu, rodzaju oraz wersji lub daty pracy. Wybór części wymaga wypełnienia zakresu i wyłączeń. Zachowujemy limity 54 znaków na podpisującego, 80 na tytuł, 32 na wersję, 58 na zakres i 72 na wyłączenia. Dane normalizujemy do NFC, porządkujemy odstępy i odrzucamy identyczny zakres i wyłączenia po pominięciu wielkości liter. Pytania obejmują cały proces w obrębie deklaracji, w tym działania współtwórców, materiały z zewnątrz i automatycznie uruchomione funkcje AI. Zmiana wcześniejszej odpowiedzi czyści zależne odpowiedzi i unieważnia potwierdzenie podglądu.

Znak i publiczna strona prezentują oświadczenie twórcy. Status wpisu opisuje jego stan w rejestrze. Ewentualne potwierdzenia tożsamości albo przeglądu materiałów mają własne brzmienie i zakres. W pilotażu informacja o zaufaniu opisuje samą złożoną deklarację.

## Ścieżki użytkowników

| Kto | Ścieżka w MVP | Wynik |
| --- | --- | --- |
| Twórca | Otwiera formularz, opisuje pracę, odpowiada na pytania, ogląda podgląd, loguje się i potwierdza oświadczenie | Otrzymuje numer ZA, stronę wpisu i eksport PNG, SVG oraz TXT. Może skopiować tekst i wrócić po pliki z listy własnych deklaracji |
| Odbiorca | Skanuje QR albo szuka deklaracji w rejestrze | Widzi pracę i jej wersję, podpisującego, udział AI, zakres, wyłączenia, datę, wersję zasad i aktualny status |
| Twórca poprawiający wpis | Wybiera własną deklarację i zgłasza korektę lub wycofuje wpis z uzasadnieniem | Dawny QR nadal prowadzi do wpisu wraz z jego statusem. Przy zastąpieniu wskazuje także nowy wpis |
| Zgłaszający | Otwiera formularz ze strony wpisu i podaje rozbieżność oraz materiał na jej poparcie | Zgłoszenie trafia do kolejki z potwierdzeniem przyjęcia |
| Moderator | Analizuje materiał i odpowiedź twórcy, uzasadnia decyzję i rejestruje jej wynik | Historia pokazuje przejścia statusu. W razie odwołania sprawę rozpatruje inna osoba |

**Założenia robocze do pilotażu.** Do podglądu wystarczy przeglądarka, a do wydania znaku potrzebna jest sesja Supabase Auth. Domyślna propozycja logowania to jednorazowy kod e-mail. Konto daje kontrolę nad własnymi wpisami, podczas gdy widoczny podpis może być nazwiskiem, pseudonimem lub nazwą zespołu.

**Proponowana obsługa wersji.** Zbiór publicznych danych podpisanego oświadczenia zapisujemy po wydaniu jako niezmienny. Nowe wydanie dzieła albo inny zakres otrzymuje własną deklarację. Prawidłowy wpis dla poprzedniego wydania nadal może być aktywny. Korekta błędnego oświadczenia o tej samej wersji tworzy powiązany wpis i oznacza poprzedni jako zastąpiony. Zakres zmian wymagających takiej korekty ustalamy przed implementacją historii.

## Architektura i model danych

| Obszar | Implementacja |
| --- | --- |
| Interfejs | Nuxt 4, Vue 3, TypeScript, Nuxt UI 4 i Tailwind CSS 4. Strony obejmują start, zasady z PDF, formularz, rejestr, szczegół wpisu, konto i kolejkę moderacyjną |
| Reguły | Czyste funkcje TypeScript i schematy Zod w `shared/` do normalizacji danych, kwalifikacji, etykiet i składania tekstu deklaracji. Formularz używa ich do podglądu, a Nitro do ponownej walidacji przy zapisie |
| Serwer | Nitro w tym samym wdrożeniu Workers obsługuje sesję, zapis, wyszukiwanie i zmianę statusu. Dostęp do Supabase odbywa się przez HTTPS. Wydanie numeru, zapis oświadczenia i historia statusu korzystają z transakcji PostgreSQL |
| Dane i konta | Supabase PostgreSQL z migracjami w repozytorium oraz Supabase Auth. Dla sesji SSR przewidujemy `@supabase/ssr` z ciasteczkami i weryfikacją tożsamości po stronie Nitro |
| Hosting | Cloudflare Workers z konfiguracją Nitro i Wrangler, zasobami statycznymi oraz osobną konfiguracją środowisk. Poufne dane dostępowe trafiają do sekretów Workera |
| Uruchamianie i testy | pnpm oraz lockfile w repozytorium. Vitest sprawdza reguły i integrację, a Playwright przechodzi pełne ścieżki w przeglądarce |

Katalog `shared/` jest dostępny dla aplikacji Vue i Nitro. Integracja Workers, obsługa sesji i zasady RLS powinny zostać sprawdzone we wczesnym działającym szkielecie. [Nuxt shared](https://nuxt.com/docs/4.x/directory-structure/shared) · [Nuxt UI](https://ui.nuxt.com/docs/getting-started/installation/nuxt) · [Nuxt na Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/nuxt/) · [Supabase SSR](https://supabase.com/docs/guides/auth/server-side) · [Sekrety Workers](https://developers.cloudflare.com/workers/configuration/secrets/)

| Dane | Co przechowujemy | Dostęp |
| --- | --- | --- |
| Deklaracja | Wewnętrzny identyfikator, publiczny numer ZA, właściciel konta, nazwa podpisującego, metadane dzieła, zakres i wyłączenia, identyfikatory i brzmienie czynności, oświadczenie, wersja zasad, czas wydania, status i ewentualne powiązanie z korektą | Publicznie tylko pola przeznaczone dla odbiorcy. Zarządzanie przez właściciela z aktywną sesją |
| Historia deklaracji | Publikacja, zawieszenie, przywrócenie, korekta lub wycofanie z czasem i uzasadnieniem. Skojarzenie z osobą wykonującą działanie do celów obsługi | Publicznie zatwierdzony status i uzasadnienie. Szczegóły obsługi w części chronionej |
| Zgłoszenie i odwołanie | Numer deklaracji, opis, materiał na poparcie, odpowiedzi, status sprawy i rozstrzygnięcie | Moderator i uprawnieni uczestnicy sprawy. Publiczny wpis pokazuje wynik dotyczący deklaracji w ustalonym zakresie |

Zdefiniować jawne pola odpowiedzi publicznej. E-mail, wewnętrzny identyfikator konta i materiały sprawy przechowywać w części chronionej. Po stronie bazy zastosować RLS i ograniczenia uprawnień, a w Nitro weryfikować sesję i właściciela na każdym zapisie. Interfejs użytkownika korzysta z endpointów Nitro. Jeżeli operacja wymaga klucza serwerowego, wywołanie i parametry pozostają pod kontrolą serwera, a wykonywanie funkcji bazy ograniczamy do potrzebnej roli. [RLS w Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Etapy prac i warunki odbioru

Szacunek wynosi **25–36 dni pracy jednej osoby**. Czas na dostęp do domeny, konfigurację poczty i dostępność uczestników pilotażu zależy od przygotowania tych zasobów. Prace nad domeną i pocztą można prowadzić równolegle z budową formularza.

| Etap | Czas | Zależność | Wynik do odbioru |
| --- | --- | --- | --- |
| 1. Sprawdzenie prototypu i szkielet | 2–3 dni | Materiały projektu | Wyniki prób z podpisami i zakresem. Nuxt uruchamia się lokalnie i buduje dla Workers |
| 2. Reguły i formularz | 3–4 dni | Etap 1 | Wszystkie gałęzie Zasad 0.1 działają w podglądzie |
| 3. Konta, migracje i uprawnienia | 4–5 dni | Etap 1 | Działa logowanie i odbudowa środowiska testowego z migracji. Sprawdzono uprawnienia ról |
| 4. Wydawanie i statusy | 4–6 dni | Etapy 2 i 3 | Serwer zapisuje kwalifikującą się deklarację raz, nadaje numer i udostępnia jej stałą stronę |
| 5. Rejestr i eksporty | 4–5 dni | Etap 4 | Wpis można znaleźć i odczytać z linku. PNG, SVG i TXT odpowiadają tej samej deklaracji |
| 6. Zgłoszenia i odwołania | 3–5 dni | Etapy 3 i 4 | Zgłoszenie przechodzi od odbiorcy przez wyjaśnienie i decyzję do ewentualnego odwołania |
| 7. Testy i wydanie pilotażowe | 3–5 dni | Etapy 5 i 6 oraz domena i poczta | Aplikacja działa na Workers, poczta dostarcza kody, a domena prowadzi do właściwych wpisów |
| 8. Pilotaż i poprawki | 2–3 dni pracy | Etap 7 i uczestnicy | Prawdziwi twórcy umieścili znaki przy pracach, odbiorcy je odczytali, a obserwacje przełożono na poprawki |

### 1. Sprawdzenie prototypu i szkielet

- Na prototypie przejść z twórcą i odbiorcą trzy sytuacje z wersji 0.1. Użyć samodzielnie napisanego tekstu, odszumionych zdjęć oraz książki z okładką poza deklaracją. Sprawdzić, czy odbiorca właściwie odczytuje wersję, wyłączenia i rolę AI.
- Przepisać przypadki kwalifikacji i przykładowe dane z materiałów do zestawu przypadków dla Vitest. Zachować ich oczekiwane wyniki jako punkt odniesienia do przepisywania formularza.
- Zainicjować Nuxt z wybranymi wersjami, pnpm, TypeScript i Nuxt UI. Przygotować konfigurację środowiska z przykładami bez wartości sekretów oraz skrypty do kontroli typów, testów i budowy. Uruchomić prostą stronę i endpoint Nitro w środowisku Workers jeszcze przed rozbudową funkcji.

### 2. Reguły i formularz

- Wydzielić wersję zasad, stałe dziedzinowe, walidację, funkcję decyzji oraz formatowanie podpisów. Utrzymać limit i normalizację pól oraz dokładne nazwy ośmiu czynności z prototypu.
- Przenieść trzy kroki **Praca i zakres**, **Udział AI** oraz **Deklaracja** do aplikacji. Obsłużyć stany oczekiwania, blokady, uzupełniania i błędy. Zachować nagłówek „Pokaż, jak powstała Twoja praca.”, polskie komunikaty, przykłady oraz dostęp do zasad i FAQ.
- Zbudować podgląd z napisem **PODGLĄD**, miejscem na QR i treścią oświadczenia. Po wejściu w proces logowania zachować wypełniony formularz i wyświetlić oświadczenie przed finalnym potwierdzeniem. Sprawdzić obsługę klawiaturą, fokus, etykiety i komunikaty w czytniku ekranu oraz układ na wąskim ekranie.

### 3. Konta, migracje i uprawnienia

- Przygotować odtwarzalne migracje dla deklaracji, historii i uprawnień. Dodać ograniczenia unikalności numeru, spójności zakresu oraz dozwolonych zmian statusu. Migracje zgłoszeń dołączyć w etapie 6. Testy i dane przykładowe uruchamiać na lokalnym lub dedykowanym środowisku testowym. [Migracje Supabase](https://supabase.com/docs/guides/local-development/database-migrations)
- Wdrożyć kod e-mail, obsługę wygaśnięcia i ponownej wysyłki, wylogowanie i pozostawanie w sesji po odświeżeniu. Wydawanie, korekta i wycofanie ustalają konto z sesji zweryfikowanej w Nitro. Odpowiedzi zależne od sesji i odświeżające ciasteczka wykluczyć ze współdzielonego cache.
- Sprawdzić co najmniej trzy role. Anonim odczytuje dane publiczne, twórca zarządza własnymi wpisami, a uprawniony moderator widzi przypisane zgłoszenia. Zablokować bezpośrednią edycję chronionych rekordów i zapis wystawiający znak z pominięciem kwalifikacji.

### 4. Wydawanie i statusy

- Endpoint publikacji pobiera dane pracy, odpowiedzi i potwierdzenie oświadczenia. Ponownie normalizuje je przez Zod i wykonuje reguły 0.1. Tylko wynik kwalifikujący się do znaku może zapisać deklarację. Serwer nadaje trwały numer ZA, czas wydania i wersję zasad oraz utrwala brzmienie oświadczenia.
- Zapisywać numer i wpis oraz pierwsze zdarzenie w jednej transakcji z ograniczeniem unikalności. Każda próba wydania ma klucz idempotencji związany z kontem. Ponowienie tego samego żądania po utracie odpowiedzi zwraca dotychczasowy numer, a zmienione dane z tym samym kluczem wywołują konflikt. Sprawdzić też równoczesne żądania.
- Uruchomić stałą stronę wpisu, np. `/d/<numer-ZA>`, oraz listę **Moje deklaracje**. Obsłużyć stany aktywny, zawieszony, wycofany i zastąpiony. Skorygowanie błędnego wpisu zapisuje nową deklarację i łączy ją ze starą w jednej transakcji. Wycofany wpis zachowuje adres i pokazuje zatwierdzony powód. Zmiany informacji widocznych publicznie mają odpowiadający im wpis w historii.

### 5. Rejestr i eksporty

- Dodać rejestr z wyszukiwaniem po polach publicznych, filtrem rodzaju pracy i udziału AI oraz stronicowaniem. Wyszukiwanie ignoruje wielkość liter i polskie znaki diakrytyczne. Kategoria filtra „Pomoc techniczna AI” grupuje wpisy, a każdy znaleziony wpis pokazuje swój pełny podpis.
- Generować SVG i PNG z tej samej zapisanej deklaracji. Zachować komplet danych, polskie znaki, czytelność QR i zawijanie długiego podpisu. PNG renderować w przeglądarce ze wspólnego SVG. TXT oraz kopiowanie zawierają pełny opis i ten sam adres wpisu.
- QR koduje trwały adres z zatwierdzonej domeny. Przed wydawaniem publicznych znaków sprawdzić zachowanie tego adresu dla aktywnego i wycofanego wpisu. Przykłady przeznaczone do demonstracji mają oznaczenie **DEMO**, a dane do automatycznych prób trafiają do środowiska testowego. Po odświeżeniu strony twórca może pobrać pliki z tym samym podpisem, numerem i wersją pracy.

### 6. Zgłoszenia i odwołania

- Przy wpisie dodać formularz z jego numerem, opisem rozbieżności oraz linkiem lub opisem materiału na poparcie. Walidować numer i treść, ograniczyć częstotliwość zgłoszeń i potwierdzić przyjęcie. W MVP materiał na poparcie opisuje lub wskazuje zgłaszający, a wgląd w szkice obsługujemy prywatnie.
- W kolejce moderator może poprosić twórcę o wyjaśnienie. Właściciel wpisu otrzymuje informację w panelu, widzi opis rozbieżności potrzebny do odpowiedzi i może ją złożyć. Moderator może czasowo zawiesić wpis przy poważnych wątpliwościach, przywrócić go, poprosić o korektę lub go wycofać. Uzasadnienie wynika z materiałów i wyjaśnień. Sama liczba zgłoszeń lub sam wynik detektora AI stanowi niewystarczającą podstawę do wycofania.
- Zapisać odwołanie twórcy i przypisać je innemu recenzentowi. Pokazać odbiorcy aktualny status wpisu w granicach polityki publikacji uzasadnień. Sprawdzić, że publiczne odpowiedzi serwera ograniczają się do danych przeznaczonych do ujawnienia.

### 7. Testy i wydanie pilotażowe

- Uruchomić na CI kontrolę typów, Vitest, budowę Workers i Playwright. Na wersji testowej z izolowanymi danymi przejść logowanie, wydanie, pobranie i odczyt znaku oraz wycofanie. Wydanie pilotażowe przeprowadzić po zaliczeniu prób. [Testowanie Nuxt](https://nuxt.com/docs/4.x/getting-started/testing)
- Skonfigurować domenę, HTTPS, adres kanoniczny i ustawienia sesji. Dla zaplanowanego logowania e-mail ustawić szablon z kodem i własny SMTP dla kont spoza zespołu Supabase. Potwierdzić dostarczenie i ponowienie kodu na rzeczywisty adres testowy. [Wysyłka poczty Supabase Auth](https://supabase.com/docs/guides/auth/auth-smtp)
- Ustalić procedurę wdrożenia zgodnych migracji, kontrolę powdrożeniową, zapisywanie błędów bez treści spraw i sekretów oraz powrót do poprzedniego wydania aplikacji. Statusy wpisów mają aktualizować się od razu na ich stronach, więc zasady cache muszą uwzględniać zmianę statusu. Przed włączeniem wydawania publicznych znaków odczytać testowy QR z gotowego pliku na docelowej domenie.

### 8. Pilotaż i poprawki

- Zaprosić małą grupę twórców z różnymi rodzajami prac i odbiorców do odczytu znaków. Obserwować wydanie, faktyczne umieszczenie znaku przy pracy i poprawne rozpoznanie zakresu, czynności AI oraz charakteru oświadczenia.
- Zebrać liczbę znaków faktycznie użytych przy pracach, trudności na kolejnych krokach i przypadki błędnej interpretacji. Na tej podstawie ustalić pierwsze poprawki w języku, interfejsie lub procesie. Każdą świadomą zmianę kwalifikacji ocenić na konkretnym przykładzie i wydać jako osobną wersję zasad.

## Testy akceptacyjne

| Test | Oczekiwany wynik |
| --- | --- |
| Znany proces i odpowiedź „AI nie użyto” | Podgląd **Bez użycia AI** i możliwość wydania po potwierdzeniu |
| Techniczna pomoc AI, w tym wszystkie 255 niepustych kombinacji ośmiu czynności w Vitest | Pełna lista w ustalonej kolejności, weryfikacja efektu wymagana przed podglądem |
| Brak odpowiedzi, niepewna czynność, czynność spoza listy, odrzucone pomysły AI i niesprawdzony efekt | Komunikat zgodny z właściwą gałęzią. Każda z tych prób pozostawia bazę bez nowej deklaracji |
| Zakres częściowy, te same wyłączenia, spacje w danych, Unicode i cofnięcie w formularzu | Walidacja jak w prototypie, poprawne polskie znaki, zestaw wymaganych danych i ponowne potwierdzenie po zmianie |
| Dwa równoczesne wydania lub ponowienie po przerwanym żądaniu | Jeden wpis dla danej próby wydania i ten sam numer przy ponowieniu |
| Długi znak na komputerze i telefonie, odczyt QR z SVG i PNG, tekst TXT | Oba kody otwierają ten sam adres. Dane na stronie, na znakach i w TXT są zgodne, w tym komplet czynności |
| Żądanie od anonimowego czytelnika, innego twórcy lub osoby bez roli moderatora | Dostęp ograniczony do dozwolonych danych i działań, także przy wywołaniu bezpośrednio przez API |
| Zawieszenie, korekta, wycofanie i odwołanie z testowego zgłoszenia | Wydrukowany wcześniej QR otwiera tę samą stronę z bieżącym statusem. Odwołanie rozpatruje inna osoba |

## Decyzje przed przejściem do pilotażu publicznego

| Decyzja | Kiedy potrzebna |
| --- | --- |
| Sposób logowania dla twórców i dostawca poczty. Plan przyjmuje kod e-mail | Przed implementacją logowania i próbą dostarczania kodów poza zespołem |
| Jak odzyskać kontrolę nad deklaracją po utracie dostępu do skrzynki oraz jak obsłużyć podpisy zespołowe | Przed udostępnieniem zarządzania wpisami uczestnikom pilotażu |
| Co uznać za korektę błędnego wpisu, jak powiązać znak z konkretną publikacją i jakie dane pokazywać przy wycofaniu | Przed implementacją zapisu, korekty i publicznego szczegółu wpisu |
| Kto obsługuje zgłoszenia i odwołania, jaki jest dostęp do materiałów oraz jak długo je przechowywać | Przed uruchomieniem procesu dla odbiorców |
| Kanoniczna domena, dostęp do Cloudflare, treść zasad korzystania i informacji o prywatności | Przed wydaniem pierwszego publicznego znaku i zaproszeniem twórców |
