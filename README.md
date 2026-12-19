# AP Recon Toolkit

[![CI](https://github.com/abdulhasifcbs2-hub/ap-recon-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/abdulhasifcbs2-hub/ap-recon-toolkit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

A free, browser-based **Accounts Payable vendor reconciliation + AP ageing checker** for AP accountants.

**▶️ Live demo: https://abdulhasifcbs2-hub.github.io/ap-recon-toolkit/**
(click **Load dummy sample data**, then **Run reconciliation** — 10 seconds, nothing to install)

Upload, drag & drop, or paste two CSVs — your AP ledger export and a supplier statement — and the toolkit matches lines by invoice reference + amount, then shows:

- ✅ **Matched** lines
- ⚠️ **Amount differences** (same invoice ref, different amount — investigate first)
- ❌ **Unmatched** lines: only in your ledger, or only on the supplier statement
- 🔁 **Possible duplicates** — same reference + amount appearing twice on one side
- 🧾 **Credit notes** (negative amounts) listed separately
- 📊 **Summary totals** and overall variance (ledger − statement)
- 🗓️ **AP ageing buckets** by due date: current, 0–30, 31–60, 61–90, 90+ days overdue
- 🔎 **Search / filter** exceptions by invoice ref, supplier or status
- ⬇️ **Export exceptions CSV** to follow up with suppliers / receiving teams
- 🖨️ **Print / save PDF** summary for the month-end file
- 🌙 Dark mode, keyboard-friendly, screen-reader labels

### What it looks like

Load the dummy sample and you get a summary strip (ledger/statement totals, matched count, variance), an ageing table, and grouped result tables: *Amount differences* first (INV-1002, difference 36.00 in the sample), then possible duplicates, ledger-only and statement-only lines, credit notes, and matched lines. That ordering mirrors how an AP accountant actually works a reconciliation: differences first, missing lines next, matched lines last.

## 🔒 Privacy first

**All processing happens locally in your browser.** There is no server, no upload, no tracking, no analytics and no network call in the code — the test suite even asserts that `app.js` contains no `fetch` / `XMLHttpRequest` / `WebSocket`. Your supplier and invoice data never leaves your device. Still, follow your company policy before using any tool with real data, and never paste bank account / IBAN details — this tool does not need them.

## Who it is for

AP / finance teams doing month-end supplier reconciliations, especially F&B, retail, catering and hospitality teams in the GCC who export open invoices from an ERP (for example Oracle Fusion) and compare them against supplier statements of account. It is a small, honest helper for the repetitive matching step — not a replacement for ERP controls, approvals or audit review.

## Quick start

1. Open the [live demo](https://abdulhasifcbs2-hub.github.io/ap-recon-toolkit/), or clone this repo and open `index.html` in any modern browser. No build step, no dependencies.
2. Click **Load dummy sample data** → **Run reconciliation** to see it work.
3. For your own data: prepare two CSV files (see format below), upload / drag & drop / paste them, pick the ageing “as of” date, and run.
4. Review amount differences first, then unmatched lines. Export the exceptions CSV or print the summary for follow-up.

Full walkthrough: [docs/USAGE.md](docs/USAGE.md).

## CSV format

Standard header row (recommended):

```csv
invoice_ref,supplier,invoice_date,due_date,amount
INV-1001,Dummy Foods LLC,2026-11-01,2026-12-01,1250.00
CN-2001,Dummy Foods LLC,2026-11-20,2026-12-20,-150.00
```

| Column | Required | Notes |
|---|---|---|
| `invoice_ref` | ✅ | Invoice / document reference used for matching |
| `amount` | ✅ | Open amount; negative (or `(150.00)` / `150.00-`) for credit notes |
| `supplier` | Optional | Shown in results and search |
| `invoice_date` | Optional | `YYYY-MM-DD`, `DD/MM/YYYY` or `05-Dec-2026` |
| `due_date` | Optional | Used for ageing buckets |

**Header tolerance:** common ERP and supplier-statement headers are recognised automatically — e.g. `Invoice Number`, `Document Number`, `Supplier Name`, `Vendor Name`, `Open Amount`, `Outstanding Amount`, or separate `Debit` / `Credit` columns (amount = debit − credit). Amounts may include thousands commas and a currency prefix such as `AED 1,250.00`.

All sample data in [`sample-data/`](sample-data/) is fictional.

## Matching rules

- Invoice references are normalised (trimmed, upper-cased, spaces removed).
- A line is **matched** when the same reference exists on both sides with the same amount (to 2 decimals).
- Same reference, different amount → **amount difference**, with the variance shown.
- Duplicate references are handled one-to-one: exact-amount matches are paired first.
- **Possible duplicates** (same ref + amount twice on one side) are flagged for review — a flag, not proof of a duplicate payment.
- Ageing is based on the ledger `due_date` versus the “as of” date you choose.

## Development

No dependencies. Node ≥ 18 only for tests:

```bash
npm test        # run the test suite (tests/run-tests.js)
npm run check   # syntax-check app.js and tests
```

CI runs both on every push and pull request (`.github/workflows/ci.yml`).

## Roadmap

- [x] Configurable header tolerance for ERP export layouts (v1.1.0)
- [x] Duplicate-invoice flags (v1.1.0)
- [ ] Multi-currency handling with explicit currency column
- [ ] Supplier-wise summary view
- [ ] Excel (.xlsx) input without converting to CSV first
- [ ] Arabic / Malayalam UI translations

## Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Please use **dummy data only** in issues and tests; never real supplier, bank or company data. By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Security reports: see [SECURITY.md](SECURITY.md).

## FAQ

**Is my data uploaded anywhere?** No. Everything runs in your browser tab; close the tab and the data is gone.

**Which ERP does it work with?** Any system that can export open AP invoices to CSV — Oracle Fusion, Dynamics 365, Tally, QuickBooks, SAP, or a spreadsheet. Header aliases cover common export layouts.

**Can it handle credit notes?** Yes — negative amounts, `(150.00)` or `150.00-`, and Debit/Credit column pairs.

**Does it replace my ERP reconciliation controls?** No. It speeds up the matching step and produces an exceptions list. Approvals, GRN/PO checks, bank-detail verification and audit review stay in your ERP process.

**Why is a line “only in ledger”?** The supplier statement does not show it — common causes: statement cut-off timing, payment already made but not yet reflected, or the supplier missed the invoice. The exceptions CSV is your follow-up list.

## Maintainer

Maintained by **Hasif Abdul Gafar** ([@abdulhasifcbs2-hub](https://github.com/abdulhasifcbs2-hub)), a Senior Accounts Payable professional in Abu Dhabi, UAE, working in F&B / catering finance with Oracle Fusion ERP. This is a new, small open-source project, built from real month-end reconciliation pain — feedback from fellow AP accountants is very welcome.

## License

[MIT](LICENSE) · Changes: [CHANGELOG.md](CHANGELOG.md)
