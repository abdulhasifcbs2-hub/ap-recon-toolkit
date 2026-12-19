# Changelog

All notable changes to AP Recon Toolkit are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/); versions follow [Semantic Versioning](https://semver.org/).

## [1.1.0] - 2026-12-19

### Added
- Drag & drop CSV files onto the ledger / statement panels.
- Header tolerance: common ERP and supplier-statement headers recognised automatically
  (`Invoice Number`, `Document Number`, `Supplier Name`, `Open Amount`, …),
  including separate `Debit` / `Credit` columns.
- Amount parsing for thousands commas, currency prefixes, `(150.00)` and `150.00-` credit formats.
- Date normalisation for `DD/MM/YYYY` and `05-Dec-2026` alongside `YYYY-MM-DD`.
- Possible-duplicate flags (same reference + amount twice on one side).
- Credit-notes section and summary counts.
- Search / status filter for exceptions.
- Print / save-PDF summary with print stylesheet.
- Dark mode toggle (respects OS preference) and accessibility improvements
  (skip link, aria labels/live status, table captions, focus outlines).
- Test suite (`tests/run-tests.js`, `npm test`), `package.json`, and GitHub Actions CI.
- `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `docs/USAGE.md`.

### Changed
- Exceptions CSV now includes possible-duplicate rows.

## [1.0.0] - 2026-12-19

### Added
- First release: browser-based vendor reconciliation matching AP ledger vs supplier
  statement CSVs by normalised invoice reference + amount.
- Matched / amount-difference / ledger-only / statement-only result groups.
- Summary totals, variance, and AP ageing buckets by due date.
- One-click dummy sample data and exceptions CSV export.
- Privacy-first design: all processing local, zero network calls.
- MIT license and GitHub Pages live demo.
