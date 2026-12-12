# Znak Autora

Znak Autora pozwala twórcy zadeklarować, jak powstała konkretna wersja pracy lub jej część. Formularz stosuje Zasady 0.1. Publiczny kod QR prowadzi do wpisu z bieżącym statusem.

[Wersja demonstracyjna na Cloudflare Workers](https://znak-autora.moje-miasto-to-trojmiasto.workers.dev)

## Uruchomienie lokalne

Potrzebujesz Node.js 22.12+ lub 24 oraz pnpm 10. Projekt przypina wersję pnpm w `package.json`.

```sh
corepack pnpm install
corepack pnpm dev
```

Otwórz `http://127.0.0.1:3000`. Zasady, przykładowy rejestr oraz podgląd znaku działają od razu. Wydawanie trwałych deklaracji, konto i moderacja korzystają z Supabase.

## Supabase

- Wzorcem ustawień lokalnych jest [`.env.example`](.env.example). W lokalnym `.env` ustaw URL projektu, klucz publishable i klucz serwerowy. Klucz serwerowy przechowuj w `NUXT_SUPABASE_SECRET_KEY` po stronie Nitro. Dla Workers użyj zasobu Secret o tej samej nazwie.
- Projekt pilotażu ma identyfikator `akthmadsoxlajpzrzgeo`. Historię bazy dokumentują [migracje](supabase/migrations). Do pracy z lokalnym Supabase uruchom `supabase start` z zainstalowanym Dockerem i użyj danych połączenia z lokalnego projektu.
- Logowanie używa sześciocyfrowego kodu. W Supabase Auth ustaw [szablon kodu](supabase/templates/kod.html) dla wiadomości Magic Link i Confirm signup. Wysyłkę do odbiorców spoza zespołu uruchom po skonfigurowaniu SMTP i sprawdzeniu dostarczania kodu. [Dokumentacja Supabase Auth](https://supabase.com/docs/guides/auth/auth-email-passwordless)
- Role moderatora nadaje operator bazy przez wpis UUID konta w `public.moderators`. Odwołanie rozpatruje inne konto moderatora niż to, które rozstrzygnęło sprawę.

## Testy i Workers

```sh
corepack pnpm typecheck
corepack pnpm test
corepack pnpm exec playwright install chromium
corepack pnpm test:e2e
corepack pnpm build
corepack pnpm preview:worker
```

Vitest sprawdza reguły i uruchamia migracje w lokalnej instancji PostgreSQL opartej na PGlite. Playwright korzysta wyłącznie z lokalnych danych. Przechodzi przez formularz, testowe logowanie, endpointy Nitro, zapis do tej bazy i odczyt QR z pobranego PNG. Wysyłkę prawdziwej poczty sprawdza się osobną próbą w środowisku pilotażowym.

Build tworzy plik `.output/server/wrangler.json` używany przez `preview:worker` i `deploy:worker`. Domyślny tryb demonstracyjny oznacza testowe wpisy jako **DEMO**. Publiczne wydawanie aktywuje `NUXT_PUBLIC_REGISTRY_LIVE=true` z `NUXT_PUBLIC_SITE_URL=https://znakautora.pl`, po potwierdzeniu działania domeny, Auth i trwałych stron wpisu.

Dalsze kroki i warunki uruchomienia pilotażu są w [planie MVP](PLAN-MVP.md).
