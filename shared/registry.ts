import type { DescriptionDoc } from './description'

// All category selectors, public labels and examples follow this order.
export const categoryLabels = {
  literatura: 'Literatura',
  dziennikarstwo: 'Dziennikarstwo i publicystyka',
  copywriting: 'Tekst i copywriting',
  fotografia: 'Fotografia',
  grafika: 'Grafika i ilustracja',
  'sztuki-wizualne': 'Malarstwo i sztuki wizualne',
  muzyka: 'Muzyka',
  podcast: 'Podcast i audio',
  film: 'Film i wideo',
  oprogramowanie: 'Aplikacja i oprogramowanie',
  gra: 'Gra',
  design: 'Design i projektowanie',
  rekodzielo: 'Rękodzieło i rzemiosło',
  'strona-internetowa': 'Strona internetowa',
  inne: 'Inne',
} as const
export type Category = keyof typeof categoryLabels
export const categories = Object.keys(categoryLabels) as Category[]

export const methods = ['human', 'assisted', 'collaboration'] as const
export const pageSize = 12
export const descriptionLimit = 3000

export function isValidWorkLink(value: string) {
  if (!value) return true
  if (value.length > 2048 || !/^https?:\/\/[^\s\\]+$/i.test(value)) return false
  try {
    const url = new URL(value)
    return !url.username && !url.password && Boolean(url.hostname) && url.href.length <= 2048
  } catch {
    return false
  }
}

const entryRules = new Intl.PluralRules('pl-PL')
export function entryCount(count: number) {
  const form = entryRules.select(count)
  return count + ' ' + (form === 'one' ? 'wpis' : form === 'few' ? 'wpisy' : 'wpisów')
}

export type Method = typeof methods[number]

export interface Declaration {
  author: string
  title: string
  category: Category
  description: string
  descriptionDoc?: DescriptionDoc
  link: string
  method: Method
  code: string
  published_at: string
}

export interface RegistryResults {
  items: Declaration[]
  total: number
}

export function formattedDate(iso: string) {
  return new Intl.DateTimeFormat('pl-PL', { dateStyle: 'long', timeZone: 'Europe/Warsaw' }).format(new Date(iso))
}

export const termsVersion = '2026-12-25'
export type EditableDeclaration = Omit<Declaration, 'published_at'>
export type DeclarationFields = Record<'author' | 'title' | 'category' | 'description' | 'link' | 'method', string> & Pick<Declaration, 'descriptionDoc'>
export type DeclarationInput = DeclarationFields & { consent: boolean, termsAccepted: boolean, termsVersion: string }

const exampleByCategory = {
  literatura: {
    method: 'assisted', author: 'Jan Lis', title: 'Listy z poddasza',
    description: 'Punktem wyjścia do tych opowiadań były rozmowy z babcią. Sam wymyśliłem bohaterów i napisałem wszystkie teksty. AI pomogła mi wychwycić powtórzenia. O każdej poprawce zdecydowałem sam.',
  },
  dziennikarstwo: {
    method: 'human', author: 'Zofia Wolska', title: 'Ostatni autobus do domu',
    description: 'Przez miesiąc jeździłam ostatnim kursem z miasta do okolicznych wsi. Nagrałam rozmowy z pasażerami i kierowcami, sprawdziłam rozkłady w archiwum gminy i samodzielnie napisałam reportaż.',
  },
  copywriting: {
    method: 'assisted', author: 'Adam Rudzik', title: 'Chleb na jutro',
    description: 'Po nocy spędzonej z piekarzami napisałem hasło kampanii i opisy sześciu bochenków. AI wskazała w tekstach fachowe słowa, które mogły być niezrozumiałe dla klientów. Sam dobrałem prostsze określenia.',
  },
  fotografia: {
    method: 'human', author: 'Klara Brzeg', title: 'Zanim ruszą promy',
    description: 'Przez sześć poranków wracałam z aparatem na ten sam pomost. Wybrałam kadr, w którym światło z okna promu odbija się w wodzie. Sama wywołałam negatyw i zrobiłam odbitkę w ciemni.',
  },
  grafika: {
    method: 'collaboration', author: 'Pracownia Paproć', title: 'Nocny zielnik',
    description: 'Rośliny narysowaliśmy tuszem, a faktury tła wygenerowaliśmy z pomocą AI. Z kilkudziesięciu wariantów wybraliśmy trzy. Połączyliśmy je ze skanami rysunków i ręcznie zaprojektowaliśmy liternictwo.',
  },
  'sztuki-wizualne': {
    method: 'human', author: 'Mila Wrzos', title: 'Światło na schodach',
    description: 'Sześć obrazów olejnych namalowałam na tej samej klatce schodowej. Codziennie o innej porze mieszałam farby na miejscu, żeby uchwycić zmieniający się odcień białej ściany.',
  },
  muzyka: {
    method: 'human', author: 'Iga Nurt', title: 'Dwa brzegi',
    description: 'Pierwszy motyw wystukałam palcami na pudle gitary. Rozwinęłam go w utwór na gitarę i wiolonczelę, rozpisałam obie partie i nagrałam je z wiolonczelistką w małej sali koncertowej.',
  },
  podcast: {
    method: 'assisted', author: 'Studio Pogłos', title: 'Od kuchni',
    description: 'Do odcinka o pracy w szkolnej stołówce sami napisaliśmy pytania, nagraliśmy rozmowy i zmontowaliśmy materiał. AI przygotowała roboczą transkrypcję, dzięki której łatwiej było odnaleźć wybrane wypowiedzi.',
  },
  film: {
    method: 'collaboration', author: 'Olek Kadr', title: 'Miasto pod wodą',
    description: 'Napisałem scenariusz i nakręciłem sceny na ulicach portowego miasta. W sekwencjach snu wykorzystałem animacje wygenerowane przez AI na podstawie moich szkiców. Sam zmontowałem film i opracowałem kolorystykę.',
  },
  oprogramowanie: {
    method: 'collaboration', author: 'Lena Północ', title: 'Atlas spacerów',
    description: 'Zaprojektowałam aplikację do zapisywania tras i napisałam moduł mapy. AI wygenerowała część kodu eksportu danych. Przejrzałam go, poprawiłam obsługę błędów i sprawdziłam działanie aplikacji w terenie.',
  },
  gra: {
    method: 'human', author: 'Duet Kostka', title: 'Wyspa latarników',
    description: 'Pierwszą planszę narysowaliśmy na odwrocie pudełka. Sami opracowaliśmy zasady, ilustracje i teksty kart. Po kilkunastu rozgrywkach z rodzinami zmieniliśmy sposób poruszania się po wyspie.',
  },
  design: {
    method: 'assisted', author: 'Pracownia Forma', title: 'Droga do czytelni',
    description: 'Zaprojektowaliśmy oznakowanie biblioteki, od piktogramów po rozmieszczenie tablic. AI pomogła nam pogrupować anonimowe uwagi czytelników. Na ich podstawie sami poprawiliśmy projekt i wykonaliśmy prototypy.',
  },
  rekodzielo: {
    method: 'human', author: 'Alicja Glina', title: 'Kubki z odciskiem liścia',
    description: 'Każdy kubek wytoczyłam na kole garncarskim. W wilgotnej glinie odcisnęłam liście zebrane w ogrodzie. Po pierwszym wypale nałożyłam pędzlem szkliwo, które opracowałam w swojej pracowni.',
  },
  'strona-internetowa': {
    method: 'collaboration', author: 'Zespół Splot', title: 'Archiwum sąsiedzkie',
    description: 'Sami zaplanowaliśmy układ strony, zeskanowaliśmy zdjęcia i napisaliśmy opisy. AI wygenerowała pierwszą wersję kodu galerii. Dostosowaliśmy ją do obsługi klawiaturą i przetestowaliśmy na telefonach.',
  },
  inne: {
    method: 'human', author: 'Teatr Chwila', title: 'Ruchome cienie',
    description: 'Stworzyliśmy uliczny spektakl łączący taniec z teatrem cieni. Podczas improwizacji wymyśliliśmy układy ruchowe, wycięliśmy figury z kartonu i ustawiliśmy światła na placu, gdzie odbył się pokaz.',
  },
} satisfies Record<Category, Pick<Declaration, 'method' | 'author' | 'title' | 'description'>>

export const examples = categories.map(category => ({ category, ...exampleByCategory[category] }))

export const serviceTerms = [
  {
    title: 'Jak działa Znak Autora',
    paragraphs: [
      'Znak Autora to prywatna, niezarobkowa inicjatywa Andrzeja Sobczyka. Możesz bezpłatnie opisać sposób powstania dzieła, opublikować deklarację w rejestrze, pobrać oznaczenie SVG lub PNG z kodem QR i zarządzać swoim wpisem. Każdy może przeglądać i przeszukiwać rejestr bez zakładania konta.',
      'Deklaracja jest oświadczeniem osoby, która ją składa. Potwierdzenie adresu e-mail sprawdza dostęp do skrzynki. Serwis nie bada autorstwa, tożsamości, praw do dzieła ani rzeczywistego wykorzystania AI. Wpis nie ustanawia praw autorskich i nie jest certyfikatem ani gwarancją autentyczności.',
    ],
  },
  {
    title: 'Złożenie i publikacja deklaracji',
    paragraphs: [
      'Do złożenia i obsługi deklaracji potrzebujesz aktualnej przeglądarki z włączonym JavaScriptem, połączenia z internetem i własnej skrzynki e-mail. Przed wysłaniem możesz poprawić dane, przeczytać regulamin i zapisać go lub wydrukować. Wysłanie formularza po akceptacji regulaminu rozpoczyna korzystanie z usługi obsługi deklaracji.',
      'Podaj imię i nazwisko lub pseudonim, e-mail, tytuł, dziedzinę i sposób powstania dzieła. Opis oraz odnośnik są dobrowolne. Kliknięcie linku potwierdzającego w wiadomości w ciągu 24 godzin uruchamia publikację na czas nieoznaczony. Bez potwierdzenia zgłoszenie wygasa. Jeśli zgłoszenie nie pochodzi od Ciebie, zignoruj wiadomość.',
      'Rejestr wyświetla wszystkie podane informacje o dziele i podpisie wraz z datą publikacji oraz kodem. Adres z pola e-mail pozostaje prywatny. Publiczne dane mogą trafić do wyszukiwarek i kopii innych osób. Nie wpisuj prywatnego adresu e-mail ani poufnych informacji do pól publicznych.',
    ],
  },
  {
    title: 'Treści i oznaczenia',
    paragraphs: [
      'Składaj prawdziwe deklaracje we własnym imieniu lub z odpowiednim upoważnieniem. Publikuj tylko treści, do których masz prawa. Nie podszywaj się pod inne osoby, nie publikuj cudzych danych bez podstawy prawnej, treści bezprawnych, spamu, złośliwych linków ani reklam niezwiązanych z dziełem. Nie obchodź zabezpieczeń ani limitów wysyłki.',
      'Zachowujesz prawa do dzieła i treści deklaracji. Na czas udostępniania wpisu zezwalasz operatorowi nieodpłatnie i niewyłącznie na utrwalanie treści deklaracji w pamięci serwerów, tworzenie kopii technicznych oraz publiczne udostępnianie ich w internecie na żądanie odbiorcy na całym świecie, w zakresie potrzebnym do działania rejestru. Nie przenosisz praw do samego dzieła.',
      'Możesz bezpłatnie umieszczać pobrane oznaczenie przy zadeklarowanym dziele, także w druku i sprzedaży. Zachowaj czytelność, proporcje i właściwy cel kodu QR. Nie sugeruj, że operator niezależnie zweryfikował dzieło. Po usunięciu wpisu przestań używać oznaczenia w nowych publikacjach.',
    ],
  },
  {
    title: 'Dostęp, poprawki i zakończenie usługi',
    paragraphs: [
      'W wiadomości z prośbą o potwierdzenie publikacji znajdziesz osobny, prywatny link do edycji. Po publikacji możesz korzystać z niego wielokrotnie. Nie udostępniaj go innym osobom. Każdy, kto ma link, może zmienić lub usunąć wpis.',
      'Możesz poprawić podpis, tytuł, dziedzinę, opis, link do dzieła i sposób jego powstania. W edytorze nie można wyświetlić ani zmienić potwierdzonego adresu e-mail. Kod i data pierwszej publikacji pozostają bez zmian. Późniejsze poprawki nie są dowodem treści pierwotnego wpisu.',
      'Możesz zakończyć usługę w każdej chwili, usuwając wpis w edytorze po przepisaniu jego kodu. Usunięcie jest nieodwracalne w serwisie i wyłącza publiczny adres oraz dostęp do oznaczenia. Jeśli utracisz dostęp do skrzynki lub podejrzewasz przejęcie linku, skontaktuj się z operatorem. Przed wykonaniem żądania może być konieczne potwierdzenie uprawnień.',
    ],
  },
  {
    id: 'zgloszenia',
    title: 'Zgłaszanie treści i reklamacje',
    paragraphs: [
      'Aby zgłosić naruszenie, wybierz „Zgłoś naruszenie” przy deklaracji i wypełnij formularz. Zgłoszenie lub reklamację możesz też przesłać na podany poniżej adres e-mail. Podaj dokładny adres URL lub kod wpisu, wyjaśnij problem i wskaż oczekiwane rozwiązanie. Nie przesyłaj prywatnych linków dostępu.',
      'W zgłoszeniu bezprawnej treści podaj imię i nazwisko lub nazwę oraz kontakt e-mail, chyba że przysługuje Ci wyjątek, w szczególności przy zgłaszaniu przestępstw seksualnych wobec dzieci. Dołącz uzasadnienie oraz oświadczenie, że w dobrej wierze uznajesz informacje i zarzuty za prawidłowe i kompletne. Nie dołączaj nielegalnych materiałów.',
      'Po wysłaniu formularza na ekranie pojawi się numer zgłoszenia. Operator potwierdza odbiór zgłoszenia drogą elektroniczną, sprawdza sprawę bez zbędnej zwłoki i przekazuje zgłaszającemu decyzję wraz z informacją o możliwości jej zakwestionowania. Na reklamacje dotyczące działania serwisu odpowiada w ciągu 14 dni. Kontakt i obsługa zgłoszeń odbywają się po polsku.',
      'Operator może ograniczyć dostęp do wpisu lub usunąć go z powodu naruszenia prawa, praw innych osób, spamu albo naruszenia regulaminu. Ocenia sprawę indywidualnie, z uwzględnieniem praw stron. Jeśli to możliwe i prawnie dozwolone, przekazuje autorowi uzasadnienie decyzji. Obie strony mogą poprosić o ponowne rozpatrzenie sprawy przez e-mail i skorzystać z drogi sądowej.',
    ],
  },
  {
    title: 'Bezpieczeństwo i dostępność',
    paragraphs: [
      'Sprawdzaj, czy adres strony zaczyna się od https://znakautora.pl/. Chroń skrzynkę przed dostępem osób trzecich. Uważaj na fałszywe wiadomości, utratę dostępu do poczty i odnośniki umieszczone przez użytkowników. Operator nie prosi o hasło do poczty. Limity prób ograniczają automatyczne zgłoszenia.',
      'Prace techniczne i awarie mogą czasowo utrudniać korzystanie z rejestru. Zmiany regulaminu są publikowane z datą obowiązywania. O istotnych zmianach dla istniejących wpisów lub planowanym zakończeniu usługi operator powiadomi użytkowników e-mailem z wyprzedzeniem, jeśli będzie to możliwe. Regulamin nie ogranicza praw wynikających z obowiązujących przepisów.',
    ],
  },
]

export const privacyNotice = [
  {
    title: 'Kto odpowiada za dane',
    paragraphs: [
      'Administratorem danych jest Andrzej Sobczyk, który prowadzi Znak Autora jako prywatną inicjatywę niezarobkową. W sprawach danych osobowych, sprostowania wpisu lub usunięcia danych napisz na adres kontaktowy podany na tej stronie.',
    ],
  },
  {
    title: 'Dane, cele i podstawy prawne',
    paragraphs: [
      'Na Twoją prośbę obsługujemy deklarację, weryfikujemy dostęp do e-maila, publikujemy wpis, udostępniamy kod QR oraz umożliwiamy edycję i usunięcie. Przetwarzamy podpis lub pseudonim, e-mail, tytuł, dziedzinę, sposób powstania dzieła, ewentualny opis i link, kod wpisu, daty operacji, wersję zaakceptowanego regulaminu i techniczne identyfikatory dostępu. Podstawą są działania na Twoje żądanie przed zawarciem umowy i jej wykonanie (art. 6 ust. 1 lit. b RODO).',
      'Podanie danych jest dobrowolne. Bez podpisu, e-maila, tytułu, dziedziny, sposobu powstania, potwierdzenia prawdziwości i akceptacji regulaminu nie możemy przyjąć zgłoszenia. Opis i link pozostają opcjonalne. Adresu używamy do obsługi wpisu i odpowiedzi na zgłoszenia. Nie wysyłamy reklam.',
      'Ochrona przed spamem, bezpieczne działanie, ocena zgłoszeń, kontakt z osobami reprezentującymi inne podmioty oraz ustalenie i obrona roszczeń to prawnie uzasadnione interesy administratora (art. 6 ust. 1 lit. f RODO). W tym celu mogą być przetwarzane adres IP, czas i parametry żądania, skrót adresu e-mail, dane techniczne przeglądarki oraz korespondencja. Gdy przepis wymaga określonych działań, np. realizacji praw z RODO, podstawą jest art. 6 ust. 1 lit. c RODO.',
      'Zwykle dane otrzymujemy od Ciebie. Jeśli inna osoba podała Twój adres lub dane w deklaracji albo zgłoszeniu naruszenia, źródłem jest ta osoba. W celu sprawdzenia uprawnienia, ochrony przed nadużyciem lub rozpatrzenia sprawy przetwarzamy przekazane dane na podstawie art. 6 ust. 1 lit. f RODO. Nie potwierdzaj cudzego zgłoszenia.',
    ],
  },
  {
    title: 'Co jest publiczne i kto otrzymuje dane',
    paragraphs: [
      'Po potwierdzeniu każdy, również poza Europejskim Obszarem Gospodarczym, może zobaczyć Twój podpis, dane o dziele, opis, link, deklarowany sposób pracy, kod i datę publikacji. Dotyczy to także wyszukiwarek i publicznego interfejsu rejestru. Adres z pola e-mail i prywatne linki nie są publikowane. Jeśli chcesz ograniczyć rozpoznawalność, użyj pseudonimu.',
      'Usługi techniczne zapewniają Cloudflare (obsługa strony, ruchu i zabezpieczeń), Supabase (baza danych w regionie Frankfurt i obsługa funkcji serwerowych) oraz Resend (dostarczenie wiadomości). Wiadomości z linkami otrzymuje też Twój dostawca poczty. Dane mogą zostać udostępnione uprawnionym organom, jeśli wymaga tego prawo.',
      'Obsługa infrastruktury i poczty może wiązać się z przekazaniem danych poza EOG, w tym do USA. Stosownie do dostawcy i transferu podstawą jest decyzja Komisji Europejskiej o odpowiednim poziomie ochrony, w tym dla podmiotów uczestniczących w EU–US Data Privacy Framework, lub standardowe klauzule umowne i wymagane zabezpieczenia. Informacje o stosowanych zabezpieczeniach i ich kopię można uzyskać u administratora.',
    ],
  },
  {
    title: 'Jak długo przechowujemy dane',
    paragraphs: [
      'Niepotwierdzone deklaracje wygasają po 24 godzinach od pierwszego zgłoszenia. Ponowne wysłanie wiadomości nie przedłuża tego terminu. Usuwamy je podczas najbliższego automatycznego porządkowania, planowanego co 10 minut. W bazie przechowujemy tylko skrót prywatnego linku do edycji. Usuwamy go razem z deklaracją. Dane limitów wysyłki służą do kontroli ostatniej godziny.',
      'Dane aktywnego wpisu, e-mail i informację o akceptacji warunków przechowujemy do usunięcia wpisu lub zakończenia usługi. Przy usunięciu kasujemy deklarację i powiązane dane dostępu z bieżącej bazy. Kopie zapasowe są zastępowane według cyklu dostawcy. Dzienniki techniczne służą wyłącznie utrzymaniu i bezpieczeństwu przez okres retencji właściwy dla usługi, a Resend standardowo przechowuje wiadomości i dzienniki przez 30 dni.',
      'Zgłoszenia naruszeń zawierające kod deklaracji, opis sprawy, oświadczenie i podane dane kontaktowe zapisujemy w niepublicznej części bazy. Zgłoszenia i korespondencję zachowujemy przez czas potrzebny do rozpatrzenia sprawy. Dane niezbędne na potrzeby uzasadnionych roszczeń lub obowiązków prawnych mogą pozostać do przedawnienia roszczeń albo upływu wymaganego prawem terminu. Nie kontrolujemy pobranych wcześniej oznaczeń, wydruków, kopii w skrzynkach pocztowych ani niezależnych kopii wykonanych przez inne osoby.',
    ],
  },
  {
    title: 'Twoje prawa',
    paragraphs: [
      'Możesz zażądać dostępu do danych i ich kopii, sprostowania, usunięcia oraz ograniczenia przetwarzania. Możesz również przenieść dostarczone nam dane, jeżeli przetwarzamy je automatycznie w celu realizacji umowy i spełnione są warunki art. 20 RODO.',
      'Masz prawo w dowolnym momencie wnieść sprzeciw z przyczyn związanych ze swoją szczególną sytuacją wobec przetwarzania opartego na prawnie uzasadnionym interesie administratora. Po sprzeciwie musimy zaprzestać takiego przetwarzania, chyba że wykażemy nadrzędne ważne podstawy lub jest ono potrzebne do ustalenia, dochodzenia lub obrony roszczeń.',
      'Z żądaniem zwróć się do administratora. Wystarczy podać kod wpisu i opisać sprawę, bez przekazywania prywatnego linku. W razie uzasadnionych wątpliwości możemy poprosić o potwierdzenie tożsamości. Masz prawo wnieść skargę do Prezesa Urzędu Ochrony Danych Osobowych (uodo.gov.pl).',
    ],
  },
  {
    title: 'Przeglądarka i automatyzacja',
    paragraphs: [
      'Znak osadzony na stronie twórcy jest serwowany z domeny znakautora.pl — zliczamy wyłącznie jego wyświetlenia, anonimowo, bez ciasteczek śledzących i bez zapisywania adresów IP odwiedzających w liczniku.',
      'Szkic nowej deklaracji, w tym e-mail, wybory i zaznaczenia zgód, zapisujemy w pamięci sesji tej karty przeglądarki. Szkic można wyczyścić. Jest usuwany po udanym wysłaniu formularza lub zamknięciu karty. Serwis nie wykorzystuje reklamowych ani analitycznych plików cookie. Dostęp do edycji działa w pamięci otwartej karty. Nie zapisujemy prywatnych kluczy w pamięci trwałej przeglądarki. Dostawca infrastruktury może stosować mechanizmy techniczne niezbędne do bezpieczeństwa usługi.',
      'System automatycznie sprawdza ważność linków i limity wysyłki. Nie profilujemy użytkowników i nie podejmujemy wyłącznie automatycznych decyzji wywołujących skutki prawne lub podobnie istotnie na nich wpływających.',
    ],
  },
]
