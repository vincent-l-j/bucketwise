// Pure ledger logic: CSV parsing, category balances, interest generation.
// Loaded as a plain <script> in the browser (globalThis.Ledger) and via require() in tests.
(function (root) {
  'use strict';

  const DAY_MS = 86400000;

  // ISO date (YYYY-MM-DD) <-> integer day number (days since 1970-01-01, UTC).
  function toDay(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso).trim());
    if (!m) throw new Error(`Bad date "${iso}" (expected YYYY-MM-DD)`);
    return Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS;
  }

  function fromDay(day) {
    return new Date(day * DAY_MS).toISOString().slice(0, 10);
  }

  function parseAmount(raw) {
    let s = String(raw).replace(/[$,\s]/g, '');
    if (!s) return NaN;
    let neg = false;
    if (s.startsWith('(') && s.endsWith(')')) { neg = true; s = s.slice(1, -1); }
    const v = Number(s);
    return neg ? -v : v;
  }

  // Minimal RFC 4180 parser: quoted fields, escaped quotes, CRLF.
  function parseRows(text) {
    const rows = [];
    let row = [], field = '', inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (c === '"') inQuotes = false;
        else field += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += c;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(r => r.some(f => f.trim() !== ''));
  }

  function parseCsv(text) { return parseRows(text.replace(/^﻿/, '')); }

  // Header row + body rows of cells, from parseCsv or a sheet's values; blank rows are skipped.
  function parseTable(rows, required) {
    const [header, ...body] = rows
      .map(r => r.map(f => (f == null ? '' : String(f))))
      .filter(r => r.some(f => f.trim() !== ''));
    if (!header) throw new Error('File is empty');
    const cols = header.map(h => h.trim().toLowerCase());
    const idx = {};
    for (const name of required) {
      idx[name] = cols.indexOf(name);
      if (idx[name] < 0) throw new Error(`Missing column "${name}" (have: ${cols.join(', ')})`);
    }
    return { cols, body };
  }

  // Transactions: date,description,amount,category[,notes]
  function parseTxns(text) { return parseTxnsRows(parseCsv(text)); }
  function parseTxnsRows(rows) {
    const { cols, body } = parseTable(rows, ['date', 'amount', 'category']);
    const get = (r, name) => { const i = cols.indexOf(name); return i < 0 ? '' : (r[i] || '').trim(); };
    return body.map((r, n) => {
      const amount = parseAmount(get(r, 'amount'));
      if (Number.isNaN(amount)) throw new Error(`Row ${n + 2}: bad amount "${get(r, 'amount')}"`);
      const date = get(r, 'date');
      toDay(date);
      return { date, description: get(r, 'description'), amount, category: get(r, 'category'), notes: get(r, 'notes') };
    });
  }

  // Rates: date,rate_percent — the date is the first day the rate applies.
  function parseRates(text) { return parseRatesRows(parseCsv(text)); }
  function parseRatesRows(rows) {
    const { cols, body } = parseTable(rows, ['date']);
    let rateCol = cols.findIndex(c => c.startsWith('rate'));
    if (rateCol < 0) rateCol = 1;
    return body.map((r, n) => {
      const rate = Number(String(r[rateCol] || '').replace('%', '').trim());
      if (!Number.isFinite(rate)) throw new Error(`Rates row ${n + 2}: bad rate "${r[rateCol]}"`);
      const date = r[cols.indexOf('date')].trim();
      toDay(date);
      return { date, rate };
    }).sort((a, b) => a.date.localeCompare(b.date));
  }

  function round2(x) { return Math.round(x * 100) / 100; }

  // Generate fromCat→toCat interest transfers, compounding daily on toCat's balance.
  // Periods are cut at every toCat txn, the day before each rate change, and `until`.
  // Also returns toCat's statement (deposits and interest in order, with running balance) and totals.
  function generateInterest(txns, rates, { toCat, fromCat = 'Savings', until }) {
    const untilDay = toDay(until);
    const held = txns.filter(t => t.category === toCat && toDay(t.date) <= untilDay)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (!held.length) return { txns: [], statement: [], totals: { deposits: 0, interest: 0, balance: 0 } };
    if (!rates.length) throw new Error('Rates file has no rows');

    const startDay = toDay(held[0].date);
    const rateDays = rates.map(r => ({ day: toDay(r.date), rate: r.rate }));
    const rateFor = day => {
      let found = null;
      for (const r of rateDays) if (r.day <= day) found = r;
      if (!found) throw new Error(`No interest rate covers ${fromDay(day)}`);
      return found.rate;
    };

    const byDay = new Map(); // day -> toCat txns on that day
    for (const t of held) {
      const d = toDay(t.date);
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d).push(t);
    }
    const cuts = new Set([...byDay.keys(), untilDay]);
    for (const r of rateDays) cuts.add(r.day - 1);
    const sortedCuts = [...cuts].filter(d => d > startDay && d <= untilDay).sort((a, b) => a - b);

    const out = [], statement = [];
    const totals = { deposits: 0, interest: 0, balance: 0 };
    let bal = 0;
    const deposit = day => {
      for (const t of byDay.get(day) || []) {
        bal = round2(bal + t.amount);
        totals.deposits = round2(totals.deposits + t.amount);
        statement.push({ date: t.date, kind: 'deposit', description: t.description, deposit: t.amount, balance: bal });
      }
    };
    deposit(startDay);
    let t0 = startDay;
    for (const c of sortedCuts) {
      const days = c - t0;
      const rate = rateFor(t0 + 1);
      const interest = round2(bal * (Math.pow(1 + rate / 100 / 365, days) - 1));
      if (interest !== 0) {
        const date = fromDay(c);
        const note = `${days} days at ${rate}% from ${fromDay(t0)}`;
        const description = `Transfer: ${fromCat} to ${toCat} (interest)`;
        out.push({ date, description, amount: interest, category: toCat, notes: note, generated: true });
        out.push({ date, description, amount: -interest, category: fromCat, notes: note, generated: true });
        const accruedOn = bal;
        bal = round2(bal + interest);
        totals.interest = round2(totals.interest + interest);
        statement.push({
          date, kind: 'interest', description: `${days} days at ${rate}% on $${accruedOn.toFixed(2)}`,
          from: fromDay(t0), days, rate, accruedOn, interest, balance: bal,
        });
      }
      deposit(c);
      t0 = c;
    }
    totals.balance = bal;
    return { txns: out, statement, totals };
  }

  // Step series of each category's balance between start and end (inclusive).
  // Each point is {x: dayNumber, y: balance at end of that day}.
  function balancesOverTime(txns, { start, end, categories }) {
    const startDay = toDay(start), endDay = toDay(end);
    const cats = categories;
    const bal = Object.fromEntries(cats.map(c => [c, 0]));
    const deltas = new Map(); // day -> {cat: amount}
    for (const t of txns) {
      if (!(t.category in bal)) continue;
      const d = toDay(t.date);
      if (d > endDay) continue;
      if (d < startDay) { bal[t.category] += t.amount; continue; }
      if (!deltas.has(d)) deltas.set(d, {});
      const m = deltas.get(d);
      m[t.category] = (m[t.category] || 0) + t.amount;
    }
    const opening = { ...bal };
    const series = Object.fromEntries(cats.map(c => [c, [{ x: startDay, y: round2(bal[c]) }]]));
    const total = [{ x: startDay, y: round2(cats.reduce((s, c) => s + bal[c], 0)) }];
    for (const d of [...deltas.keys()].sort((a, b) => a - b)) {
      for (const [c, amt] of Object.entries(deltas.get(d))) bal[c] += amt;
      for (const c of cats) series[c].push({ x: d, y: round2(bal[c]) });
      total.push({ x: d, y: round2(cats.reduce((s, c) => s + bal[c], 0)) });
    }
    if (total[total.length - 1].x < endDay) {
      for (const c of cats) series[c].push({ x: endDay, y: round2(bal[c]) });
      total.push({ x: endDay, y: total[total.length - 1].y });
    }
    const summary = cats.map(c => ({
      category: c, start: round2(opening[c]), end: round2(bal[c]), change: round2(bal[c] - opening[c]),
    }));
    return { series, total, summary };
  }

  // Interest for several buckets at once. Each is generated from the input txns alone, so a To
  // category must be unique and can't also fund a bucket.
  function generateBucketsInterest(txns, rates, buckets, until) {
    const tos = buckets.map(b => b.toCat);
    for (const b of buckets) {
      if (b.toCat === b.fromCat) throw new Error(`${b.toCat} can't pay interest to itself`);
      if (tos.filter(c => c === b.toCat).length > 1) throw new Error(`${b.toCat} is used by more than one bucket`);
      if (tos.includes(b.fromCat)) throw new Error(`${b.fromCat} earns interest, so it can't also pay it`);
    }
    const statements = buckets.map(b => ({ ...b, ...generateInterest(txns, rates, { ...b, until }) }));
    return { txns: statements.flatMap(s => s.txns), statements };
  }

  function toCsv(txns) {
    const esc = v => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    const lines = ['date,description,amount,category,notes'];
    for (const t of txns) lines.push([t.date, t.description, t.amount.toFixed(2), t.category, t.notes || ''].map(esc).join(','));
    return lines.join('\n') + '\n';
  }

  const Ledger = { toDay, fromDay, parseAmount, parseRows, parseTxns, parseTxnsRows, parseRates, parseRatesRows, generateInterest, generateBucketsInterest, balancesOverTime, toCsv };
  if (typeof module !== 'undefined' && module.exports) module.exports = Ledger;
  else root.Ledger = Ledger;
})(typeof globalThis !== 'undefined' ? globalThis : this);
