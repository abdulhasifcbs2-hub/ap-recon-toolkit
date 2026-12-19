# Contributing to AP Recon Toolkit

Thanks for helping fellow AP accountants reconcile faster. 🎉

## Ground rules

- **Dummy data only.** Never paste real supplier, invoice, bank, IBAN or company data into issues, pull requests, tests or screenshots. Use fictional names like the samples in `sample-data/`.
- **Privacy is the product.** The app must keep making zero network calls. No analytics, no CDNs, no external fonts, no tracking. A test asserts this — please keep it passing.
- **No build step, no dependencies** for the app itself. Plain HTML/CSS/JS that opens from `index.html` or GitHub Pages.

## Reporting bugs / requesting features

Open an issue with:
1. What you did (with dummy CSV rows that reproduce it, if relevant).
2. What you expected vs what happened.
3. Browser and OS.

Header-layout requests are especially welcome: paste the header row your ERP/statement uses (headers only, no data rows) and we can add aliases.

## Making changes

1. Fork and branch from `main`.
2. Make your change in `app.js` / `index.html` / `style.css`.
3. Add or update tests in `tests/run-tests.js` for any logic change.
4. Run:
   ```bash
   npm run check
   npm test
   ```
5. Update `CHANGELOG.md` under an “Unreleased” heading.
6. Open a pull request describing the change and the AP workflow it helps.

## Code style

- Pure logic first, DOM code second — logic functions must stay testable in Node (`module.exports` at the bottom of `app.js`).
- Keep accessibility: labels on inputs, `aria-live` status, focus-visible outlines, table captions.
- Amounts to 2 decimals; references normalised before matching.

## Code of conduct

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
