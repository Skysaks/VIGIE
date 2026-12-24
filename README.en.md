# Vigie — B2B prospecting on signals, validated by a human

[Live demo](https://skysaks.github.io/VIGIE/) · [README en français](README.md) · the interface is in French.

![Vigie on desktop](docs/captures/index-bureau.png)

Automated prospecting sends a lot, badly. Vigie turns it around: **the machine finds and prepares, a human decides**.

- A dated, sourced **signal** (site opening, fundraising, hiring) puts a company in the queue.
- It is **scored out of 100**: fit (40) and likely need (60), with the reason for every point.
- An **e-mail, a call script and a LinkedIn note** are drafted, then checked: any figure that is not in the source is flagged.
- **One card at a time**, a named person sends, rewrites, postpones or rejects. Every decision is logged.
- **Try it with your own companies**: paste a table or open a CSV. Scoring and drafts run in your browser; nothing is uploaded. CSV export included.

The demo neither collects signals nor sends e-mails; the production server is not published. Demo companies and people are fictional.

## Build and test

Node 22, no runtime dependency.

```bash
npm ci
npm run dev      # http://localhost:5173
npm run build    # src/ → a single file in dist/
npm run verify   # no external resource, size budget, no personal data
npm test         # unit tests, then desktop and mobile journeys (Playwright)
```

## Licence

© 2026 Florian Iglesias — All rights reserved ([LICENSE](LICENSE)). This repository is public as a portfolio only; no licence is granted.
