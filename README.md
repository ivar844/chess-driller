# Skákbyrjanir — Opening Driller

Vafraforrit til að æfa skákbyrjanir í anda Lotus Chess / ChessBook, byggt á raunverulegum skákum frá Chess.com og Stockfish Cloud Eval (Lichess). Keyrir 100% í vafranum án bakenda — hver notandi slær inn sitt eigið Chess.com notandanafn og öll gögn vistast staðbundið í hans eigin vafra.

## Keyra á eigin vél

```bash
npm install
npm run dev
```

Opnaðu `http://localhost:5173` í vafranum.

## Hýsa á Vercel

1. Ýttu verkefninu á GitHub repo.
2. Farðu á [vercel.com](https://vercel.com) → **Add New Project** → veldu repo-ið → smelltu á **Deploy**.
3. Vercel greinir Vite sjálfkrafa (`npm run build` → `dist/`).

## Helstu eiginleikar

- **Chess.com samstilling:** Sækir skákir beint af opna Chess.com API-inu (Rapid / Blitz / Bullet, valfrjálst tímabil 6–24 mán. eða allt), sýnir algengustu byrjanirnar og greinir stærstu „lekana“.
- **Hagnýtur (Human) + Stockfish Cloud Eval:** Velur sjálfgefið góða og hagnýta leiki (innan ~0.4 frá besta vélleik), en sýnir einnig topp 5 Stockfish tillögur.
- **Spaced Repetition (SM-2) + Byrjanaval:** Drilla allt repertoire, ákveðna byrjun (t.d. Caro-Kann / Italian / Sicilian), tiltekið afbrigði, eða ákveðna grein af borðinu.
- **Valfrjáls Lichess 1200–1600 samfélagstölfræði:** Hægt að setja inn ókeypis Lichess API lykil í *Stillingum*.
- **Afritun & PGN:** JSON afritun milli tækja (tölvu/síma) og PGN innflutningur/útflutningur.
