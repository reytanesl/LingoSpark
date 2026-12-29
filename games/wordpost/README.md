# Wordpost Ollie

Przeglądarkowy platformer 2D do nauki angielskiego. Tytuł: **Wordpost Ollie**.

## Uruchomienie

```bash
npm install
npm run dev
```

Wejdź na adres podany przez Vite (zwykle `http://localhost:5173`).

Budowanie wersji produkcyjnej:

```bash
npm run build
npm run preview
```

Gotowy katalog `dist/` to statyczna strona — można ją wrzucić na dowolny hosting plików.

## Sterowanie

- **A / D** albo **← / →** — ruch
- **Spacja / W / ↑** — skok (przytrzymaj, żeby skoczyć wyżej)
- **R** — powtórz wymowę szukanego słowa
- **Enter** — start ze stacji na mapie metra
- **Esc** — powrót
- Na telefonie pojawiają się przyciski dotykowe

## Jak dodać słówka

1. **Worek słówek** jest po prawej stronie ekranu startowego. Listę przewijasz kółkiem myszy albo strzałkami ↑ / ↓.
2. Wpisz parę `EN` i `PL` i kliknij **+ Dodaj** (albo naciśnij Enter).
3. **Wklej listę słówek** przyjmuje separatory `-`, `—`, `=`, `;`, `,` oraz Tab (np. eksport z Quizlet albo Excela). Podgląd pokazuje liczbę rozpoznanych par, które możesz dodać do listy albo zastąpić nimi całą listę.
4. **Wgraj CSV / TXT** importuje plik `.csv` albo `.txt`.
5. Przycisk **Słówka** na mapie metra wczytuje zestaw danej dzielnicy.
6. Gotowe zestawy: *Tamiza i Miasto*, *Hyde Park i Natura*, *Metro i Podróż*, *Soho i Teatr*, *Baker Street*, *Big Ben i Westminster*, *Czasowniki*, *Codzienne*.

Tryby nauki: **PL → EN**, **EN → PL** oraz **AUDIO** (słuchasz angielskiego i wybierasz właściwy napis).

Słówka, ustawienia i dziennik dostaw zapisują się w `localStorage`.

## Gra

Wybierz kuriera (Ollie albo Maya), wejdź na **Mapę trasy kuriera** i wystartuj dostawę. Wszystkie sześć stacji jest grywalnych: Tamiza, Hyde Park, The Tube, Soho, Baker Street i Big Ben.

Na trasie szukaj słowa z paska `SZUKAJ`. Trafienie właściwego znaku od dołu, zbudowanie mostu albo tupnięcie we właściwego ptaka nie zatrzymuje gry. Błąd językowy nie zabija — słowo wraca w strefie powtórki i na ekranie podsumowania.
