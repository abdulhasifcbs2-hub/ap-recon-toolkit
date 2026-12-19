"use strict";
/* AP Recon Toolkit v1.1.0 — all processing is local in the browser. No network calls. */

// ---------- Pure logic (also testable in Node) ----------
function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  const s = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === "," || c === ";" || c === "\t") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => String(v).trim() !== ""));
}

/* Common ERP / supplier-statement header names mapped to toolkit fields.
   Headers are compared after lower-casing and stripping non-alphanumerics,
   so "Invoice Number", "invoice_number" and "INVOICENUMBER" all match. */
const HEADER_ALIASES = {
  invoice_ref: ["invoiceref", "invoicereference", "invoicenumber", "invoiceno", "invoice",
    "documentnumber", "documentno", "docno", "voucherno", "vouchernumber", "reference",
    "ref", "billno", "billnumber", "supplierinvoicenumber", "supplierinvoiceno",
    "transactionnumber", "transactionno", "tranno", "externalreference"],
  supplier: ["supplier", "suppliername", "vendor", "vendorname", "partyname", "party",
    "suppliercode", "vendorcode"],
  invoice_date: ["invoicedate", "date", "transactiondate", "documentdate", "docdate",
    "billdate", "postingdate", "gldate"],
  due_date: ["duedate", "paymentduedate", "maturitydate", "paydate", "termsdate"],
  amount: ["amount", "invoiceamount", "openamount", "balance", "outstandingamount",
    "total", "netamount", "amountdue", "remainingamount", "enteredamount",
    "transactionamount", "grossamount", "value"],
  debit: ["debit", "debitamount", "dr"],
  credit: ["credit", "creditamount", "cr"]
};

function mapHeaders(head) {
  const norm = head.map(h => String(h).trim().toLowerCase().replace(/[^a-z0-9]/g, ""));
  const out = {};
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    out[field] = norm.findIndex(h => aliases.includes(h));
  }
  return out;
}

/* Parse amounts as exported by ERPs and statements:
   "1,250.00", "AED 1,250.00", "(150.00)" credit, "150.00-" trailing minus. */
function parseAmount(value) {
  let s = String(value == null ? "" : value).trim();
  if (!s) return 0;
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (/-$/.test(s)) { negative = true; s = s.slice(0, -1); }
  s = s.replace(/[^0-9.\-]/g, "");
  const n = Number(s);
  if (!isFinite(n)) return 0;
  return round2(negative ? -Math.abs(n) : n);
}

/* Normalise common date formats to YYYY-MM-DD. Day-first for slash dates
   (GCC convention): 05/12/2026 = 5 Dec 2026. Returns "" if unrecognised. */
function normalizeDate(value) {
  const s = String(value == null ? "" : value).trim();
  if (!s) return "";
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return iso(m[1], m[2], m[3]);
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return iso(m[3], m[2], m[1]);
  m = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](\d{4})$/);
  if (m) {
    const months = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12 };
    const mon = months[m[2].slice(0, 4).toLowerCase()] || months[m[2].slice(0, 3).toLowerCase()];
    if (mon) return iso(m[3], mon, m[1]);
  }
  return "";
  function iso(y, mo, d) {
    mo = Number(mo); d = Number(d);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return "";
    return y + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  }
}

function rowsToRecords(text) {
  const rows = parseCSV(text);
  if (!rows.length) return [];
  const idx = mapHeaders(rows[0]);
  const hasAmount = idx.amount >= 0 || idx.debit >= 0 || idx.credit >= 0;
  if (idx.invoice_ref < 0 || !hasAmount) {
    throw new Error("CSV must include an invoice reference column (e.g. invoice_ref / Invoice Number) and an amount column (e.g. amount / Open Amount / Debit+Credit).");
  }
  const cell = (r, i) => i >= 0 ? String(r[i] || "").trim() : "";
  return rows.slice(1).map(r => {
    let amount;
    if (idx.amount >= 0) amount = parseAmount(r[idx.amount]);
    else amount = round2(parseAmount(r[idx.debit]) - parseAmount(r[idx.credit]));
    return {
      invoice_ref: cell(r, idx.invoice_ref),
      supplier: cell(r, idx.supplier),
      invoice_date: normalizeDate(cell(r, idx.invoice_date)),
      due_date: normalizeDate(cell(r, idx.due_date)),
      amount
    };
  }).filter(r => r.invoice_ref !== "");
}

const normRef = r => String(r).trim().toUpperCase().replace(/\s+/g, "");
const round2 = n => Math.round(n * 100) / 100;

/* Possible duplicates: same normalised ref + same amount appearing 2+ times
   on one side. A flag for review, not proof of a duplicate payment. */
function findDuplicates(records, side) {
  const groups = new Map();
  for (const r of records) {
    const k = normRef(r.invoice_ref) + "|" + round2(r.amount);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const out = [];
  for (const list of groups.values()) {
    if (list.length > 1) {
      out.push({ side, invoice_ref: list[0].invoice_ref, supplier: list[0].supplier,
                 amount: list[0].amount, count: list.length, records: list });
    }
  }
  return out.sort((a, b) => a.invoice_ref.localeCompare(b.invoice_ref));
}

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
  const credits = arr => arr.filter(r => r.amount < 0);
  return {
    matched, amountDiffs, onlyInLedger, onlyInStatement,
    duplicates: findDuplicates(ledger, "ledger").concat(findDuplicates(statement, "statement")),
    creditNotes: { ledger: credits(ledger), statement: credits(statement) },
    totals: {
      ledgerCount: ledger.length, statementCount: statement.length,
      ledgerTotal: sum(ledger), statementTotal: sum(statement),
      matchedTotal: round2(matched.reduce((a, m) => a + m.ledger.amount, 0)),
      variance: round2(sum(ledger) - sum(statement)),
      creditNoteCount: credits(ledger).length + credits(statement).length,
      creditNoteTotal: round2(sum(credits(ledger)) + sum(credits(statement)))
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

/* Flatten a result into searchable rows for the exceptions filter. */
function exceptionRows(result) {
  const rows = [];
  for (const d of result.amountDiffs)
    rows.push({ status: "amount_difference", invoice_ref: d.ledger.invoice_ref, supplier: d.ledger.supplier,
                due_date: d.ledger.due_date, ledger_amount: d.ledger.amount,
                statement_amount: d.statement.amount, difference: d.difference });
  for (const l of result.onlyInLedger)
    rows.push({ status: "only_in_ledger", invoice_ref: l.invoice_ref, supplier: l.supplier,
                due_date: l.due_date, ledger_amount: l.amount, statement_amount: "", difference: "" });
  for (const s of result.onlyInStatement)
    rows.push({ status: "only_in_statement", invoice_ref: s.invoice_ref, supplier: s.supplier,
                due_date: s.due_date, ledger_amount: "", statement_amount: s.amount, difference: "" });
  for (const dup of result.duplicates || [])
    rows.push({ status: "possible_duplicate_" + dup.side, invoice_ref: dup.invoice_ref, supplier: dup.supplier,
                due_date: "", ledger_amount: dup.side === "ledger" ? dup.amount : "",
                statement_amount: dup.side === "statement" ? dup.amount : "",
                difference: "x" + dup.count });
  return rows;
}

function filterExceptions(result, query, status) {
  const q = String(query || "").trim().toLowerCase();
  return exceptionRows(result).filter(r =>
    (!status || status === "all" || r.status === status || r.status.startsWith(status)) &&
    (!q || (r.invoice_ref + " " + r.supplier + " " + r.status).toLowerCase().includes(q)));
}

function exceptionsCSV(result) {
  const esc = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  const lines = ["status,invoice_ref,supplier,due_date,ledger_amount,statement_amount,difference"];
  for (const r of exceptionRows(result))
    lines.push([r.status, r.invoice_ref, r.supplier, r.due_date, r.ledger_amount, r.statement_amount, r.difference].map(esc).join(","));
  return lines.join("\n") + "\n";
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { parseCSV, mapHeaders, parseAmount, normalizeDate, rowsToRecords,
                     normRef, findDuplicates, reconcile, ageingBuckets,
                     exceptionRows, filterExceptions, exceptionsCSV };
}

// ---------- Browser UI ----------
if (typeof document !== "undefined") {
  const $ = id => document.getElementById(id);
  let lastResult = null, lastBuckets = null;
  const money = n => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  $("asOf").value = new Date().toISOString().slice(0, 10);

  // Dark mode: respects OS preference, toggle overrides for this session only.
  const themeBtn = $("themeToggle");
  function setTheme(dark) {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.textContent = dark ? "☀️ Light mode" : "🌙 Dark mode";
  }
  setTheme(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  themeBtn.addEventListener("click", () =>
    setTheme(document.documentElement.dataset.theme !== "dark"));

  function loadFile(file, textId) {
    if (!file) return;
    file.text().then(t => {
      $(textId).value = t;
      $("status").textContent = file.name + " loaded locally. Nothing was uploaded.";
    }).catch(() => { $("status").textContent = "⚠️ Could not read that file."; });
  }
  function wireFile(inputId, textId) {
    $(inputId).addEventListener("change", e => loadFile(e.target.files[0], textId));
  }
  wireFile("ledgerFile", "ledgerText");
  wireFile("stmtFile", "stmtText");

  // Drag & drop CSV onto either panel.
  function wireDrop(zoneId, textId) {
    const zone = $(zoneId);
    ["dragenter", "dragover"].forEach(ev => zone.addEventListener(ev, e => {
      e.preventDefault(); zone.classList.add("dragover");
    }));
    ["dragleave", "drop"].forEach(ev => zone.addEventListener(ev, e => {
      e.preventDefault(); zone.classList.remove("dragover");
    }));
    zone.addEventListener("drop", e => loadFile(e.dataTransfer.files[0], textId));
  }
  wireDrop("ledgerZone", "ledgerText");
  wireDrop("stmtZone", "stmtText");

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
      lastBuckets = ageingBuckets(ledger, $("asOf").value || new Date());
      render(lastResult, lastBuckets);
      $("exportBtn").disabled = false;
      $("printBtn").disabled = false;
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

  $("printBtn").addEventListener("click", () => window.print());
  $("filterQuery").addEventListener("input", () => { if (lastResult) renderResults(lastResult); });
  $("filterStatus").addEventListener("change", () => { if (lastResult) renderResults(lastResult); });

  function table(title, head, rowsHtml) {
    if (!rowsHtml.length) return "<h3>" + title + " (0)</h3><p>None.</p>";
    return "<h3>" + title + " (" + rowsHtml.length + ")</h3><div class='tablewrap'><table><caption class='sr-only'>" +
      title + "</caption><thead><tr>" +
      head.map(h => "<th scope='col'" + (h.num ? ' class="num"' : "") + ">" + h.label + "</th>").join("") +
      "</tr></thead><tbody>" + rowsHtml.join("") + "</tbody></table></div>";
  }

  const HEAD = [{ label: "Status" }, { label: "Invoice ref" }, { label: "Supplier" }, { label: "Due date" },
                { label: "Ledger", num: 1 }, { label: "Statement", num: 1 }, { label: "Difference", num: 1 }];
  const row = (tag, cls, ref, sup, due, la, sa, diff) =>
    "<tr><td><span class='tag " + cls + "'>" + tag + "</span></td><td>" + escHtml(ref) + "</td><td>" + escHtml(sup) +
    "</td><td>" + escHtml(due || "—") + "</td><td class='num'>" + la + "</td><td class='num'>" + sa +
    "</td><td class='num'>" + diff + "</td></tr>";

  function renderResults(r) {
    const q = $("filterQuery").value, status = $("filterStatus").value;
    const filtering = q.trim() !== "" || status !== "all";
    if (filtering) {
      const rows = filterExceptions(r, q, status);
      $("results").innerHTML = table("Filtered exceptions", HEAD,
        rows.map(x => row(x.status.replace(/_/g, " "), x.status === "amount_difference" ? "diff" : "missing",
          x.invoice_ref, x.supplier, x.due_date,
          x.ledger_amount === "" ? "—" : money(x.ledger_amount),
          x.statement_amount === "" ? "—" : money(x.statement_amount),
          x.difference === "" ? "—" : (typeof x.difference === "number" ? money(x.difference) : escHtml(x.difference)))));
      return;
    }
    $("results").innerHTML =
      table("Amount differences — investigate first", HEAD,
        r.amountDiffs.map(d => row("difference", "diff", d.ledger.invoice_ref, d.ledger.supplier, d.ledger.due_date, money(d.ledger.amount), money(d.statement.amount), money(d.difference)))) +
      table("Possible duplicates — same ref + amount on one side", HEAD,
        r.duplicates.map(d => row("duplicate ×" + d.count + " (" + d.side + ")", "diff", d.invoice_ref, d.supplier, "",
          d.side === "ledger" ? money(d.amount) : "—", d.side === "statement" ? money(d.amount) : "—", "×" + d.count))) +
      table("Only in AP ledger (not on supplier statement)", HEAD,
        r.onlyInLedger.map(l => row("ledger only", "missing", l.invoice_ref, l.supplier, l.due_date, money(l.amount), "—", "—"))) +
      table("Only on supplier statement (not in AP ledger)", HEAD,
        r.onlyInStatement.map(s => row("statement only", "missing", s.invoice_ref, s.supplier, s.due_date, "—", money(s.amount), "—"))) +
      table("Credit notes (negative amounts)", HEAD,
        r.creditNotes.ledger.map(l => row("credit note (ledger)", "matched", l.invoice_ref, l.supplier, l.due_date, money(l.amount), "—", "—"))
          .concat(r.creditNotes.statement.map(s => row("credit note (statement)", "matched", s.invoice_ref, s.supplier, s.due_date, "—", money(s.amount), "—")))) +
      table("Matched", HEAD,
        r.matched.map(m => row("matched", "matched", m.ledger.invoice_ref, m.ledger.supplier, m.ledger.due_date, money(m.ledger.amount), money(m.statement.amount), money(0))));
  }

  function render(r, buckets) {
    const t = r.totals;
    $("summary").innerHTML = [
      [t.ledgerCount, "Ledger lines"], [money(t.ledgerTotal), "Ledger total"],
      [t.statementCount, "Statement lines"], [money(t.statementTotal), "Statement total"],
      [r.matched.length, "Matched"], [money(t.matchedTotal), "Matched total"],
      [r.amountDiffs.length, "Amount differences"],
      [r.onlyInLedger.length + r.onlyInStatement.length, "Unmatched lines"],
      [r.duplicates.length, "Possible duplicates"],
      [t.creditNoteCount, "Credit notes"],
      [money(t.variance), "Variance (ledger − statement)"]
    ].map(([v, l]) => '<div class="stat"><b>' + escHtml(v) + "</b><span>" + escHtml(l) + "</span></div>").join("");

    $("ageing").innerHTML = "<div class='tablewrap'><table><caption class='sr-only'>AP ageing buckets</caption><thead><tr><th scope='col'>Bucket</th><th scope='col' class='num'>Lines</th><th scope='col' class='num'>Total</th></tr></thead><tbody>" +
      buckets.map(b => "<tr><td>" + escHtml(b.label) + "</td><td class='num'>" + b.count + "</td><td class='num'>" + money(b.total) + "</td></tr>").join("") +
      "</tbody></table></div>";

    renderResults(r);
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
