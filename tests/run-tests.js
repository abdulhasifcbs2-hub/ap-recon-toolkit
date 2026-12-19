"use strict";
/* AP Recon Toolkit test suite — no dependencies, run with: npm test
   All data below is fictional dummy data. */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const {
  parseCSV, mapHeaders, parseAmount, normalizeDate, rowsToRecords,
  findDuplicates, reconcile, ageingBuckets, filterExceptions, exceptionsCSV
} = require("../app.js");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("  ok - " + name);
}

console.log("AP Recon Toolkit tests");

check("parseCSV handles quotes, commas and CRLF", () => {
  const rows = parseCSV('a,b\r\n"INV,1","x""y"\r\n');
  assert.deepStrictEqual(rows, [["a", "b"], ["INV,1", 'x"y']]);
});

check("parseAmount handles ERP formats and credit notes", () => {
  assert.strictEqual(parseAmount("1,250.00"), 1250);
  assert.strictEqual(parseAmount("AED 1,250.00"), 1250);
  assert.strictEqual(parseAmount("(150.00)"), -150);
  assert.strictEqual(parseAmount("150.00-"), -150);
  assert.strictEqual(parseAmount("-150"), -150);
  assert.strictEqual(parseAmount(""), 0);
});

check("normalizeDate handles ISO, day-first slash and month names", () => {
  assert.strictEqual(normalizeDate("2026-12-05"), "2026-12-05");
  assert.strictEqual(normalizeDate("05/12/2026"), "2026-12-05");
  assert.strictEqual(normalizeDate("05-Dec-2026"), "2026-12-05");
  assert.strictEqual(normalizeDate("not a date"), "");
});

check("header aliases map Oracle-style and statement headers", () => {
  const idx = mapHeaders(["Invoice Number", "Supplier Name", "Invoice Date", "Due Date", "Open Amount"]);
  assert.deepStrictEqual(idx, { invoice_ref: 0, supplier: 1, invoice_date: 2, due_date: 3, amount: 4, debit: -1, credit: -1 });
});

check("rowsToRecords reads aliased headers and Debit/Credit columns", () => {
  const recs = rowsToRecords(
    "Document Number,Vendor Name,Due Date,Debit,Credit\n" +
    "INV-1,Dummy Co,05/12/2026,\"1,000.00\",\n" +
    "CN-1,Dummy Co,20/12/2026,,150.00\n");
  assert.strictEqual(recs.length, 2);
  assert.strictEqual(recs[0].amount, 1000);
  assert.strictEqual(recs[0].due_date, "2026-12-05");
  assert.strictEqual(recs[1].amount, -150);
});

check("rowsToRecords rejects CSV without ref/amount columns", () => {
  assert.throws(() => rowsToRecords("foo,bar\n1,2\n"), /invoice reference/);
});

const ledgerCsv = fs.readFileSync(path.join(__dirname, "..", "sample-data", "ap-ledger-sample.csv"), "utf8");
const stmtCsv = fs.readFileSync(path.join(__dirname, "..", "sample-data", "supplier-statement-sample.csv"), "utf8");
const ledger = rowsToRecords(ledgerCsv);
const statement = rowsToRecords(stmtCsv);
const result = reconcile(ledger, statement);

check("sample reconciliation: matched / differences / unmatched", () => {
  assert.strictEqual(result.matched.length, 3);
  assert.strictEqual(result.amountDiffs.length, 1);
  assert.strictEqual(result.amountDiffs[0].ledger.invoice_ref, "INV-1002");
  assert.strictEqual(result.amountDiffs[0].difference, 36);
  assert.strictEqual(result.onlyInLedger.length, 2);
  assert.strictEqual(result.onlyInStatement.length, 1);
});

check("sample totals and variance tie out", () => {
  assert.strictEqual(result.totals.ledgerTotal, 5705.75);
  assert.strictEqual(result.totals.statementTotal, 4815.25);
  assert.strictEqual(result.totals.variance, 890.5);
});

check("credit notes are counted on both sides", () => {
  assert.strictEqual(result.creditNotes.ledger.length, 1);
  assert.strictEqual(result.creditNotes.statement.length, 1);
  assert.strictEqual(result.totals.creditNoteCount, 2);
  assert.strictEqual(result.totals.creditNoteTotal, -300);
});

check("possible duplicates flagged by ref + amount", () => {
  const dup = findDuplicates([
    { invoice_ref: "INV-9", supplier: "Dummy", amount: 500 },
    { invoice_ref: " inv-9 ", supplier: "Dummy", amount: 500 },
    { invoice_ref: "INV-10", supplier: "Dummy", amount: 500 }
  ], "ledger");
  assert.strictEqual(dup.length, 1);
  assert.strictEqual(dup[0].count, 2);
  assert.strictEqual(result.duplicates.length, 0);
});

check("ageing buckets sum back to ledger lines and total", () => {
  const buckets = ageingBuckets(ledger, "2026-12-19");
  assert.strictEqual(buckets.reduce((a, b) => a + b.count, 0), ledger.length);
  const total = Math.round(buckets.reduce((a, b) => a + b.total, 0) * 100) / 100;
  assert.strictEqual(total, result.totals.ledgerTotal);
});

check("exception filter searches ref/supplier and status", () => {
  assert.strictEqual(filterExceptions(result, "inv-1002", "all").length, 1);
  assert.strictEqual(filterExceptions(result, "", "only_in_ledger").length, 2);
  assert.strictEqual(filterExceptions(result, "packaging", "all").length, 2);
  assert.strictEqual(filterExceptions(result, "nope", "all").length, 0);
});

check("exceptions CSV has header and one row per exception", () => {
  const csv = exceptionsCSV(result);
  const lines = csv.trim().split("\n");
  assert.strictEqual(lines[0], "status,invoice_ref,supplier,due_date,ledger_amount,statement_amount,difference");
  assert.strictEqual(lines.length, 1 + 1 + 2 + 1); // header + diff + ledger-only + statement-only
  assert.ok(csv.includes("amount_difference,INV-1002"));
});

check("app.js contains no network calls", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.ok(!/fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/.test(src),
    "network API found in app.js");
});

console.log("\nALL TESTS PASSED (" + passed + " checks)");
