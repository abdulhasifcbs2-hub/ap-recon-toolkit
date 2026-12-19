# AP Recon Toolkit

A free, browser-based **Accounts Payable vendor reconciliation + AP ageing checker** for AP accountants.

Upload or paste two CSVs — your AP ledger export and a supplier statement — and the toolkit matches lines by invoice reference + amount, then shows:

- ✅ **Matched** lines
- ⚠️ **Amount differences** (same invoice ref, different amount — investigate first)
- ❌ **Unmatched** lines: only in your ledger, or only on the supplier statement
- 📊 **Summary totals** and overall variance (ledger − statement)
- 🗓️ **AP ageing buckets** by due date: current, 0–30, 31–60, 61–90, 90+ days overdue
- ⬇️ **Export exceptions CSV** to follow up with suppliers / receiving teams

## 🔒 Privacy first

**All processing happens locally in your browser.** There is no server, no upload, no tracking and no network call in the code. Your supplier and invoice data never leaves your device. Still, follow your company policy before using any tool with real data, and never paste bank account / IBAN details — this tool does not need them.

## Who it is for

AP / finance teams doing month-end supplier reconciliations, especially F&B, retail, catering and hospitality teams in the GCC who export open invoices from an ERP (for example Oracle Fusion) and compare them against supplier statements of account. It is a small, honest helper for the repetitive matching step — not a replacement for ERP controls, approvals or audit review.

## How to use

1. Open `index.html` in any modern browser (or use the GitHub Pages version if enabled).
2. Prepare two CSV files with this header row:

   ```csv
   invoice_ref,supplier,invoice_date,due_date,amount
   INV-1001,Dummy Foods LLC,2026-11-01,2026-12-01,1250.00
   CN-2001,Dummy Foods LLC,2026-11-20,2026-12-20,-150.00
   ```

   - `invoice_ref` and `amount` are required; the other columns are optional but recommended.
   - Use negative amounts for credit notes. Dates: `YYYY-MM-DD`.
3. Upload or paste the AP ledger CSV and the supplier statement CSV.
4. Pick the ageing “as of” date and click **Run reconciliation**.
5. Review amount differences first, then unmatched lines. Export the exceptions CSV for follow-up.

Try it instantly with the **Load dummy sample data** button, or the files in [`sample-data/`](sample-data/) — all sample data is fictional.

## Matching rules

- Invoice references are normalised (trimmed, upper-cased, spaces removed).
- A line is **matched** when the same reference exists on both sides with the same amount (to 2 decimals).
- Same reference, different amount → **amount difference**, with the variance shown.
- Duplicate references are handled one-to-one: exact-amount matches are paired first.
- Ageing is based on the ledger `due_date` versus the “as of” date you choose.

## Roadmap

- [ ] Configurable column mapping for different ERP export layouts
- [ ] Duplicate-invoice and possible-duplicate flags
- [ ] Multi-currency handling with explicit currency column
- [ ] Supplier-wise summary view
- [ ] Arabic / Malayalam UI translations

Issues and pull requests are welcome. Please use dummy data only in issues — never real supplier, bank or company data.

## Maintainer

Maintained by **Hasif Abdul Gafar** ([@abdulhasifcbs2-hub](https://github.com/abdulhasifcbs2-hub)), a Senior Accounts Payable professional in Abu Dhabi, UAE, working in F&B / catering finance with Oracle Fusion ERP. This is a new, small open-source project — feedback from fellow AP accountants is very welcome.

## License

[MIT](LICENSE)
