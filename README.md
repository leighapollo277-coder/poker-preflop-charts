# Poker Preflop Charts

Interactive 13×13 preflop range explorer built from your uploaded chart photos.

## Quick Start

Serve the project locally from this directory (browsers block `fetch()` over `file://`):

```bash
python3 -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080) in your browser.

## Project Structure

- `index.html` — Page layout, filter sidebar, 13×13 matrix container, and original photo modal.
- `styles.css` — Dark poker-room theme and responsive grid styling.
- `app.js` — Range matrix renderer, mixed-frequency gradient builder, combo calculator, and hand inspector.
- `data/charts.json` — Structured chart metadata and hand frequency ranges.
- `charts/raw/` — Saved original chart photos with semantic filenames.

## Adding New Charts from Photos

1. Send a preflop chart photo in chat (e.g., Cash 100bb RFI, vs Open, 3-Bet, etc.).
2. The photo is saved into `charts/raw/` with a descriptive name (such as `Cash_100bb_BTN_RFI.png`).
3. Its ranges and metadata (Format, Stack, Spot, Hero/Villain positions) are transcribed into `data/charts.json` and linked to `sourceImage` so you can view both the interactive 13×13 matrix and the original photo.
