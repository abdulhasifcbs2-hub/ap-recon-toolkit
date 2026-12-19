# Usage guide

AP Recon Toolkit compares two lists of open items:

1. **Your AP ledger** — open invoices in your books (ERP export).
2. **Supplier statement** — open items the supplier says you owe.

It matches them line by line and gives you an exceptions list to work through.

## 1. Try the dummy sample first

Open the [live demo](https://abdulhasifcbs2-hub.github.io/ap-recon-toolkit/),
click **Load dummy sample data**, then **Run reconciliation**. In the sample you should see:

- 3 matched lines (INV-1001, INV-1003, credit note CN-2001)
- 1 amount difference (INV-1002: ledger 840.50 vs statement 804.50, difference 36.00)
- 2 ledger-only lines (INV-1004, INV-1005)
- 1 statement-only line (INV-1006)
- Variance 890.50 (ledger total 5,705.75 − statement total 4,815.25)

## 2. Prepare your CSVs

Export open AP invoices from your ERP (e.g. Oracle Fusion AP open items) to CSV.
Ask the supplier for their statement of account in Excel/CSV if possible; otherwise
type or convert the open lines to CSV.

Recommended columns:

| Column | Example | Notes |
|---|---|---|
| `invoice_ref` | `INV-1001` | Must match the reference on both sides |
| `supplier` | `Dummy Foods LLC` | Optional, helps search |
| `invoice_date` | `2026-11-01` | Optional |
| `due_date` | `2026-12-01` | Drives ageing buckets |
| `amount` | `1250.00` | Negative for credit notes |

Header names are flexible: `Invoice Number`, `Document Number`, `Supplier Name`,
`Vendor Name`, `Open Amount`, `Outstanding Amount` and similar are recognised,
as are separate `Debit` / `Credit` columns. Amounts may contain commas and a
currency prefix (`AED 1,250.00`); credits may be `(150.00)` or `150.00-`.
Dates may be `YYYY-MM-DD`, `DD/MM/YYYY` (day-first) or `05-Dec-2026`.

> Remove bank account / IBAN columns before loading — the tool does not need them,
> and less data in the file is always safer.

## 3. Load and run

- Upload each CSV, drag & drop it onto its panel, or paste the CSV text.
- Set **Ageing as of** to your month-end date.
- Click **Run reconciliation**. Everything happens in your browser tab.

## 4. Work the exceptions (in this order)

1. **Amount differences** — same invoice, different amount. Usual causes: price/quantity
   variance, tax treatment, partial credit note, data-entry error. Agree the correct
   amount with the supplier / receiving team before payment.
2. **Possible duplicates** — same ref + amount twice on one side. Check for double
   posting in the ERP or a duplicated statement line before paying either.
3. **Only on supplier statement** — supplier shows it, your books do not. Usual causes:
   invoice not yet received/booked, GRN pending, or already paid. Request the invoice copy.
4. **Only in AP ledger** — your books show it, supplier does not. Usual causes:
   statement cut-off, payment in transit, or supplier applied it elsewhere. Confirm with supplier.
5. **Credit notes** — make sure each credit is matched/applied, not sitting unapplied.

Use the **search box** and **status filter** to focus on one supplier or exception type.

## 5. Export and file

- **Export exceptions CSV** — send relevant lines to the supplier or attach to your
  month-end reconciliation working paper.
- **Print / save PDF summary** — a clean summary + ageing page for the close file.

## Privacy reminder

No data leaves your device, but exported files are as sensitive as the source data.
Store them per your company policy, and never share real data in GitHub issues.
