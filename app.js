"use strict";
/* AP Recon Toolkit — all processing is local in the browser. No network calls. */

// ---------- Pure logic (also testable in Node) ----------
function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  const s = String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => String(v).trim() !== ""));
}

function rowsToRecords(text) {
  const rows = parseCSV(text);
  if (!rows.length) return [];
  const head = rows[0].map(h => h.trim().toLowerCase());
  const idx = name => head.indexOf(name);
  const iRef = idx("invoice_ref"), iSup = idx("supplier"),
        iInv = idx("invoice_date"), iDue = idx("due_date"), iAmt = idx("amount");
  if (iRef < 0 || iAmt < 0) throw new Error("CSV must include at least invoice_ref and amount columns.");
  return rows.slice(1).map(r => ({
    invoice_ref: String(r[iRef] || "").trim(),
    supplier: iSup >= 0 ? String(r[iSup] || "").trim() : "",
    invoice_date: iInv >= 0 ? String(r[iInv] || "").trim() : "",
    due_date: iDue >= 0 ? String(r[iDue] || "").trim() : "",
    amount: Number(String(r[iAmt] || "").replace(/[^0-9.\-]/g, "")) || 0
  })).filter(r => r.invoice_ref !== "");
}

const normRef = r => String(r).trim().toUpperCase().replace(/\s+/g, "");
const round2 = n => Math.round(n * 100) / 100;

function reconcile(ledger, statement) {
  const stmtByRef = new Map();
  for (const s of statement) {
    const k = normRef(s.invoice_ref);
    if (!stmtByRef.has(k)) stmtByRef.set(k, []);
    stmtByRef.get(k).push(s);
  }
  const matched = [], amountDiffs = [], onlyInLedger = [];
  const usedStmt = new Set();
  for (const l of ledger) {
    const cands = (stmtByRef.get(normRef(l.invoice_ref)) || []).filter(s => !usedStmt.has(s));
    if (!cands.length) { onlyInLedger.push(l); continue; }
    const exact = cands.find(s => round2(s.amount) === round2(l.amount));
    const pick = exact || cands[0];
    usedStmt.add(pick);
    if (exact) matched.push({ ledger: l, statement: pick });
    else amountDiffs.push({ ledger: l, statement: pick, difference: round2(l.amount - pick.amount) });
  }
  const onlyInStatement = statement.filter(s => !usedStmt.has(s));
  const sum = arr => round2(arr.reduce((a, r) => a + r.amount, 0));
  return {
    matched, amountDiffs, onlyInLedger, onlyInStatement,
    totals: {
      ledgerCount: ledger.length, statementCount: statement.length,
      ledgerTotal: sum(ledger), statementTotal: sum(statement),
      matchedTotal: round2(matched.reduce((a, m) => a + m.ledger.amount, 0)),
      variance: round2(sum(ledger) - sum(statement))
    }
  };
}

function ageingBuckets(records, asOfDate) {
  const asOf = asOfDate instanceof Date ? asOfDate : new Date(asOfDate);
  const buckets = [
    { label: "Current / not yet due", count: 0, total: 0 },
    { label: "0–30 days overdue", count: 0, total: 0 },
    { label: "31–60 days overdue", count: 0, total: 0 },
    { label: "61–90 days overdue", count: 0, total: 0 },
    { label: "90+ days overdue", count: 0, total: 0 },
    { label: "No due date", count: 0, total: 0 }
  ];
  for (const r of records) {
    const due = r.due_date ? new Date(r.due_date + "T00:00:00") : null;
    let b;
    if (!due || isNaN(due)) b = buckets[5];
    else {
      const days = Math.floor((asOf - due) / 86400000);
      if (days < 0) b = buckets[0];
      else if (days <= 30) b = buckets[1];
      else if (days <= 60) b = buckets[2];
      else if (days <= 90) b = buckets[3];
      else b = buckets[4];
    }
    b.count++; b.total = round2(b.total + r.amount);
  }
  return buckets;
}

function exceptionsCSV(result) {
  const esc = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  const lines = ["status,invoice_ref,supplier,due_date,ledger_amount,statement_amount,difference"];
  for (const d of result.amountDiffs)
    lines.push(["amount_difference", d.ledger.invoice_ref, d.ledger.supplier, d.ledger.due_date, d.ledger.amount, d.statement.amount, d.difference].map(esc).join(","));
  for (const l of result.onlyInLedger)
    lines.push(["only_in_ledger", l.invoice_ref, l.supplier, l.due_date, l.amount, "", ""].map(esc).join(","));
  for (const s of result.onlyInStatement)
    lines.push(["only_in_statement", s.invoice_ref, s.supplier, s.due_date, "", s.amount, ""].map(esc).join(","));
  return lines.join("\n") + "\n";
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { parseCSV, rowsToRecords, reconcile, ageingBuckets, exceptionsCSV };
}

// ---------- Browser UI ----------
if (typeof document !== "undefined") {
  const $ = id => document.getElementById(id);
  let lastResult = null;
  const money = n => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  $("asOf").value = new Date().toISOString().slice(0, 10);

  function wireFile(inputId, textId) {
    $(inputId).addEventListener("change", e => {
      const f = e.target.files[0];
      if (!f) return;
      f.text().then(t => { $(textId).value = t; $("status").textContent = f.name + " loaded locally."; });
    });
  }
  wireFile("ledgerFile", "ledgerText");
  wireFile("stmtFile", "stmtText");

  $("loadSample").addEventListener("click", () => {
    $("ledgerText").value = SAMPLE_LEDGER;
    $("stmtText").value = SAMPLE_STATEMENT;
    $("status").textContent = "Dummy sample data loaded. Click Run reconciliation.";
  });

  $("run").addEventListener("click", () => {
    try {
      const ledger = rowsToRecords($("ledgerText").value);
      const statement = rowsToRecords($("stmtText").value);
      if (!ledger.length || !statement.length) throw new Error("Please load both the AP ledger and the supplier statement first.");
      lastResult = reconcile(ledger, statement);
      render(lastResult, ageingBuckets(ledger, $("asOf").value || new Date()));
      $("exportBtn").disabled = false;
      $("status").textContent = "Done — processed locally in your browser.";
    } catch (err) {
      $("status").textContent = "⚠️ " + err.message;
    }
  });

  $("exportBtn").addEventListener("click", () => {
    if (!lastResult) return;
    const blob = new Blob([exceptionsCSV(lastResult)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ap-recon-exceptions.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  function table(title, head, rowsHtml) {
    if (!rowsHtml.length) return "<h3>" + title + " (0)</h3><p>None.</p>";
    return "<h3>" + title + " (" + rowsHtml.length + ")</h3><table><thead><tr>" +
      head.map(h => "<th" + (h.num ? ' class="num"' : "") + ">" + h.label + "</th>").join("") +
      "</tr></thead><tbody>" + rowsHtml.join("") + "</tbody></table>";
  }

  function render(r, buckets) {
    const t = r.totals;
    $("summary").innerHTML = [
      [t.ledgerCount, "Ledger lines"], [money(t.ledgerTotal), "Ledger total"],
      [t.statementCount, "Statement lines"], [money(t.statementTotal), "Statement total"],
      [r.matched.length, "Matched"], [money(t.matchedTotal), "Matched total"],
      [r.amountDiffs.length, "Amount differences"],
      [r.onlyInLedger.length + r.onlyInStatement.length, "Unmatched lines"],
      [money(t.variance), "Variance (ledger − statement)"]
    ].map(([v, l]) => '<div class="stat"><b>' + escHtml(v) + "</b><span>" + escHtml(l) + "</span></div>").join("");

    $("ageing").innerHTML = "<table><thead><tr><th>Bucket</th><th class='num'>Lines</th><th class='num'>Total</th></tr></thead><tbody>" +
      buckets.map(b => "<tr><td>" + escHtml(b.label) + "</td><td class='num'>" + b.count + "</td><td class='num'>" + money(b.total) + "</td></tr>").join("") +
      "</tbody></table>";

    const row = (tag, cls, ref, sup, due, la, sa, diff) =>
      "<tr><td><span class='tag " + cls + "'>" + tag + "</span></td><td>" + escHtml(ref) + "</td><td>" + escHtml(sup) +
      "</td><td>" + escHtml(due || "—") + "</td><td class='num'>" + la + "</td><td class='num'>" + sa +
      "</td><td class='num'>" + diff + "</td></tr>";
    const head = [{ label: "Status" }, { label: "Invoice ref" }, { label: "Supplier" }, { label: "Due date" },
                  { label: "Ledger", num: 1 }, { label: "Statement", num: 1 }, { label: "Difference", num: 1 }];

    $("results").innerHTML =
      table("Amount differences — investigate first", head,
        r.amountDiffs.map(d => row("difference", "diff", d.ledger.invoice_ref, d.ledger.supplier, d.ledger.due_date, money(d.ledger.amount), money(d.statement.amount), money(d.difference)))) +
      table("Only in AP ledger (not on supplier statement)", head,
        r.onlyInLedger.map(l => row("ledger only", "missing", l.invoice_ref, l.supplier, l.due_date, money(l.amount), "—", "—"))) +
      table("Only on supplier statement (not in AP ledger)", head,
        r.onlyInStatement.map(s => row("statement only", "missing", s.invoice_ref, s.supplier, s.due_date, "—", money(s.amount), "—"))) +
      table("Matched", head,
        r.matched.map(m => row("matched", "matched", m.ledger.invoice_ref, m.ledger.supplier, m.ledger.due_date, money(m.ledger.amount), money(m.statement.amount), money(0))));

    $("summaryCard").hidden = false;
    $("resultsCard").hidden = false;
  }

  const SAMPLE_LEDGER = [
    "invoice_ref,supplier,invoice_date,due_date,amount",
    "INV-1001,Dummy Foods LLC,2026-11-01,2026-12-01,1250.00",
    "INV-1002,Dummy Foods LLC,2026-11-05,2026-12-05,840.50",
    "INV-1003,Sample Beverages Co,2026-10-10,2026-11-09,2300.00",
    "INV-1004,Sample Beverages Co,2026-08-15,2026-09-14,475.25",
    "CN-2001,Dummy Foods LLC,2026-11-20,2026-12-20,-150.00",
    "INV-1005,Example Packaging Ltd,2026-12-10,2027-01-09,990.00"
  ].join("\n");
  const SAMPLE_STATEMENT = [
    "invoice_ref,supplier,invoice_date,due_date,amount",
    "INV-1001,Dummy Foods LLC,2026-11-01,2026-12-01,1250.00",
    "INV-1002,Dummy Foods LLC,2026-11-05,2026-12-05,804.50",
    "INV-1003,Sample Beverages Co,2026-10-10,2026-11-09,2300.00",
    "CN-2001,Dummy Foods LLC,2026-11-20,2026-12-20,-150.00",
    "INV-1006,Example Packaging Ltd,2026-12-12,2027-01-11,610.75"
  ].join("\n");
}
