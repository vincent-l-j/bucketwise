// UI wiring: file loading, controls, chart and tables. Logic lives in ledger.js.
(function () {
  'use strict';
  const L = window.Ledger;
  const $ = id => document.getElementById(id);
  const KEY = 'bucketwise.v1';

  const PALETTE = {
    light: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'],
    dark: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'],
  };
  const dark = window.matchMedia('(prefers-color-scheme: dark)');

  const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' });
  const fmt = v => money.format(v);

  const state = load();
  // One bucket per interest-earning category; older saves held a single To/From pair.
  if (!state.buckets) state.buckets = [{ toCat: state.toCat || '', fromCat: state.fromCat || '' }];
  delete state.toCat; delete state.fromCat;
  let txns = [], rates = [], allCats = [], chart = null, lastInterest = [];

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { showError(`Could not save to localStorage: ${e.message}`); }
  }
  function showError(msg) { $('error').textContent = msg || ''; }

  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  // Colour follows the category (fixed order by first appearance count), never its rank in the selection.
  function styleFor(cat) {
    const i = allCats.indexOf(cat);
    const hues = dark.matches ? PALETTE.dark : PALETTE.light;
    return { color: hues[i % hues.length], dash: i >= hues.length ? [6, 4] : [] };
  }

  function ingestTxns(text, name) {
    txns = L.parseTxns(text);
    const counts = {};
    for (const t of txns) counts[t.category] = (counts[t.category] || 0) + 1;
    allCats = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
    state.txnsText = text; state.txnsName = name;
    $('name-txns').textContent = `Loaded: ${name} (${txns.length} rows)`;
    for (const b of state.buckets) if (!b.fromCat) b.fromCat = defaultFrom();
    const dates = txns.map(t => t.date).sort();
    if (!state.start) state.start = dates[0];
    if (!state.end) state.end = today();
  }

  function defaultFrom() { return allCats.includes('Savings') ? 'Savings' : ''; }

  function ingestRates(text, name) {
    rates = L.parseRates(text);
    state.ratesText = text; state.ratesName = name;
    $('name-rates').textContent = `Loaded: ${name} (${rates.length} rates)`;
  }

  function today() { return new Date().toLocaleDateString('en-CA'); }

  // FileReader rather than file.text(): wider support in mobile browsers.
  function readText(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error || new Error('could not read file'));
      r.readAsText(file);
    });
  }

  function readFile(file, ingest) {
    readText(file).then(text => {
      showError(); ingest(text, file.name); save(); renderControls(); render();
    }).catch(e => showError(`${file.name}: ${e.message}` + (e.name === 'NotFoundError'
      // Android's "Downloads" picker shortcut hands Chrome a URI it can't open.
      ? '\nOn Android, pick the file by browsing to it (e.g. Documents → Download), not via the "Downloads" shortcut.'
      : '')));
  }

  function wireFile(inputId, dropId, ingest) {
    $(inputId).addEventListener('change', e => e.target.files[0] && readFile(e.target.files[0], ingest));
    const drop = $(dropId);
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', e => {
      e.preventDefault(); drop.classList.remove('over');
      if (e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0], ingest);
    });
  }

  function hidden() { return new Set(state.hiddenCats || []); }

  // Category picker; keeps a saved choice selectable even if the loaded file lacks it.
  function fillCatSelect(sel, value) {
    const cats = value && !allCats.includes(value) ? [value, ...allCats] : allCats;
    sel.replaceChildren(new Option('— choose —', ''), ...cats.map(c => new Option(c, c)));
    sel.value = value || '';
  }

  function bucketRow(b, i) {
    const pick = (text, key) => {
      const sel = document.createElement('select');
      fillCatSelect(sel, b[key]);
      sel.addEventListener('change', () => { b[key] = sel.value; save(); render(); });
      const label = document.createElement('label');
      label.append(text, sel);
      return label;
    };
    const remove = document.createElement('button');
    remove.textContent = '×'; remove.title = 'Remove bucket';
    remove.addEventListener('click', () => { state.buckets.splice(i, 1); save(); renderControls(); render(); });
    const div = document.createElement('div');
    div.className = 'row bucket';
    div.append(pick('To category ', 'toCat'), pick('From category ', 'fromCat'), remove);
    return div;
  }

  function renderControls() {
    $('start').value = state.start || '';
    $('end').value = state.end || '';
    $('show-total').checked = !!state.showTotal;
    $('interest-on').checked = !!state.interestOn;
    $('buckets').replaceChildren(...state.buckets.map(bucketRow));
    const h = hidden();
    $('cats').replaceChildren(...allCats.map(cat => {
      const label = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox'; box.checked = !h.has(cat);
      box.addEventListener('change', () => {
        const s = hidden();
        box.checked ? s.delete(cat) : s.add(cat);
        state.hiddenCats = [...s]; save(); render();
      });
      const sw = document.createElement('span');
      sw.className = 'swatch';
      const st = styleFor(cat);
      sw.style.background = st.dash.length ? `repeating-linear-gradient(90deg, ${st.color} 0 3px, transparent 3px 5px)` : st.color;
      label.append(box, sw, document.createTextNode(cat));
      return label;
    }));
  }

  // Transactions actually charted: input rows, plus generated interest when enabled.
  function effectiveTxns() {
    lastInterest = [];
    $('interest-panel').hidden = !state.interestOn;
    if (!state.interestOn) return { list: txns };
    if (!rates.length) throw new Error('Interest is on but no rate changes CSV is loaded.');
    // Hand-entered interest rows would double count against the generated ones.
    const base = txns.filter(t => !/\(interest\)/i.test(t.description));
    const buckets = state.buckets.filter(b => b.toCat && b.fromCat);
    const { txns: gen, statements } = L.generateBucketsInterest(base, rates, buckets, state.end);
    lastInterest = gen;
    renderInterest(statements, txns.length - base.length);
    return { list: base.concat(gen) };
  }

  function render() {
    if (!txns.length) return;
    let list;
    try {
      showError();
      if (!state.start || !state.end || state.start > state.end) throw new Error('Start date must be on or before end date.');
      ({ list } = effectiveTxns());
    } catch (e) { showError(e.message); return; }

    const h = hidden();
    const cats = allCats.filter(c => !h.has(c));
    const res = L.balancesOverTime(list, { start: state.start, end: state.end, categories: cats });
    $('status').textContent = `${state.start} → ${state.end} · ${cats.length} of ${allCats.length} categories`;
    renderChart(cats, res);
    renderSummary(res.summary);
    // Whole-account balance at the end date, regardless of which categories are ticked.
    const allTotal = list.reduce((a, t) => (t.date <= state.end ? a + t.amount : a), 0);
    $('all-total-label').textContent = `All categories at ${state.end}`;
    $('all-total').textContent = fmt(allTotal);
  }

  function renderChart(cats, res) {
    const text = cssVar('--muted'), grid = cssVar('--border'), ink = cssVar('--text');
    const datasets = cats.map(cat => {
      const st = styleFor(cat);
      return {
        label: cat, data: res.series[cat], borderColor: st.color, backgroundColor: st.color, borderDash: st.dash,
        borderWidth: 2, stepped: 'before', pointRadius: 0, pointHoverRadius: 5, pointHitRadius: 8,
      };
    });
    if (state.showTotal) {
      datasets.push({
        label: 'Total', data: res.total, borderColor: ink, backgroundColor: ink, borderWidth: 2.5,
        stepped: 'before', pointRadius: 0, pointHoverRadius: 5,
      });
    }
    if (chart) chart.destroy();
    chart = new Chart($('chart'), {
      type: 'line',
      data: { datasets },
      options: {
        animation: false, maintainAspectRatio: false, parsing: false, normalized: true,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: {
            type: 'linear', min: L.toDay(state.start), max: L.toDay(state.end),
            ticks: { color: text, maxTicksLimit: 10, callback: v => L.fromDay(Math.round(v)) },
            grid: { color: grid, drawTicks: false },
          },
          y: { ticks: { color: text, callback: v => fmt(v).replace(/\.00$/, '') }, grid: { color: grid } },
        },
        plugins: {
          legend: { position: 'bottom', labels: { color: ink, boxWidth: 14, boxHeight: 2, usePointStyle: false } },
          tooltip: {
            itemSort: (a, b) => b.parsed.y - a.parsed.y,
            callbacks: {
              title: items => items.length ? L.fromDay(Math.round(items[0].parsed.x)) : '',
              label: item => `${item.dataset.label}: ${fmt(item.parsed.y)}`,
            },
          },
        },
      },
      plugins: [crosshair],
    });
  }

  const crosshair = {
    id: 'crosshair',
    afterDatasetsDraw(c) {
      const active = c.tooltip && c.tooltip.getActiveElements();
      if (!active || !active.length) return;
      const x = active[0].element.x, { top, bottom } = c.chartArea, ctx = c.ctx;
      ctx.save(); ctx.strokeStyle = cssVar('--muted'); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); ctx.restore();
    },
  };

  function cell(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  const signCls = v => (v > 0 ? 'pos' : v < 0 ? 'neg' : 'muted');

  function renderSummary(summary) {
    const t = $('summary');
    const head = document.createElement('thead');
    head.append(row('th', ['Category', `At ${state.start}`, `At ${state.end}`, 'Change']));
    const body = document.createElement('tbody');
    for (const s of summary) {
      const tr = row('td', [s.category, fmt(s.start), fmt(s.end)]);
      tr.append(cell('td', fmt(s.change), signCls(s.change)));
      body.append(tr);
    }
    const sum = k => summary.reduce((a, s) => a + s[k], 0);
    const foot = document.createElement('tfoot');
    const tr = row('td', [summary.length < allCats.length ? 'Total (ticked)' : 'Total', fmt(sum('start')), fmt(sum('end'))]);
    tr.append(cell('td', fmt(sum('change')), signCls(sum('change'))));
    foot.append(tr);
    t.replaceChildren(head, body, foot);
  }

  function row(tag, values) {
    const tr = document.createElement('tr');
    for (const v of values) tr.append(cell(tag, v));
    return tr;
  }

  // Each bucket's full statement up to the end date, so every interest posting can be checked by hand.
  function renderInterest(statements, ignored) {
    $('interest-ignored').hidden = !ignored;
    $('interest-ignored').textContent = `${ignored} "(interest)" rows in the transactions file were ignored in favour of these.`;
    $('statements').replaceChildren(...statements.map(renderStatement));
  }

  function renderStatement({ toCat, statement, totals }) {
    const el = $('statement-tpl').content.firstElementChild.cloneNode(true);
    const q = cls => el.querySelector(`.${cls}`);
    q('stmt-title').textContent = `${toCat} statement to ${state.end}`;
    q('stmt-deposits').textContent = fmt(totals.deposits);
    q('stmt-interest').textContent = fmt(totals.interest);
    q('stmt-balance').textContent = fmt(totals.balance);

    const head = document.createElement('thead');
    head.append(row('th', ['Date', 'Type', 'Detail', 'Deposit', 'Interest', 'Balance']));
    const body = document.createElement('tbody');
    for (const r of statement) {
      const isInterest = r.kind === 'interest';
      const tr = row('td', [r.date]);
      tr.append(cell('td', isInterest ? 'Interest' : 'Deposit', isInterest ? 'muted' : ''));
      tr.append(cell('td', r.description || '', isInterest ? 'muted' : ''));
      tr.append(cell('td', isInterest ? '' : fmt(r.deposit)));
      tr.append(cell('td', isInterest ? fmt(r.interest) : ''));
      tr.append(cell('td', fmt(r.balance)));
      if (isInterest) tr.className = 'interest-row';
      body.append(tr);
    }
    const foot = document.createElement('tfoot');
    foot.append(row('td', ['Total', '', '', fmt(totals.deposits), fmt(totals.interest), fmt(totals.balance)]));
    q('stmt-table').replaceChildren(head, body, foot);
    return el;
  }

  function setRange(start, end) { state.start = start; state.end = end; save(); renderControls(); render(); }

  // --- wiring ---
  wireFile('file-txns', 'drop-txns', ingestTxns);
  wireFile('file-rates', 'drop-rates', ingestRates);

  for (const id of ['start', 'end']) {
    $(id).addEventListener('change', e => { state[id] = e.target.value; save(); render(); });
  }
  $('range-all').addEventListener('click', () => txns.length && setRange(txns.map(t => t.date).sort()[0], today()));
  $('range-12m').addEventListener('click', () => {
    const d = new Date(); d.setFullYear(d.getFullYear() - 1);
    setRange(d.toLocaleDateString('en-CA'), today());
  });
  $('range-ytd').addEventListener('click', () => setRange(`${new Date().getFullYear()}-01-01`, today()));
  $('cats-all').addEventListener('click', () => { state.hiddenCats = []; save(); renderControls(); render(); });
  $('cats-none').addEventListener('click', () => { state.hiddenCats = [...allCats]; save(); renderControls(); render(); });
  $('show-total').addEventListener('change', e => { state.showTotal = e.target.checked; save(); render(); });
  $('interest-on').addEventListener('change', e => { state.interestOn = e.target.checked; save(); render(); });
  $('add-bucket').addEventListener('click', () => {
    state.buckets.push({ toCat: '', fromCat: defaultFrom() }); save(); renderControls(); render();
  });
  $('download-interest').addEventListener('click', () => {
    const blob = new Blob([L.toCsv(lastInterest)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `interest-to-${state.end}.csv`; a.click();
    URL.revokeObjectURL(a.href);
  });
  $('clear').addEventListener('click', () => { localStorage.removeItem(KEY); location.reload(); });
  dark.addEventListener('change', () => { renderControls(); render(); });

  // Files in ../data/ (relative to this page) win; only reachable when served over http(s),
  // since browsers block fetch() from file:// and Android content:// pages.
  async function autoload() {
    const found = {};
    if (!/^https?:$/.test(location.protocol)) return found;
    for (const [key, file, ingest] of [['txns', 'txns.csv', ingestTxns], ['rates', 'rates.csv', ingestRates]]) {
      try {
        const res = await fetch(new URL(`../data/${file}`, location.href), { cache: 'no-store' });
        if (!res.ok) continue;
        ingest(await res.text(), `data/${file}`);
        found[key] = true;
      } catch (e) { showError(`data/${file}: ${e.message}`); }
    }
    if (found.rates && state.interestOn === undefined) state.interestOn = true;
    return found;
  }

  // Startup: data dir first, then last session's files; otherwise wait for uploads.
  (async () => {
    $('status').textContent = 'Load a transactions CSV to begin.';
    const found = await autoload();
    try {
      if (!found.txns && state.txnsText) ingestTxns(state.txnsText, state.txnsName);
      if (!found.rates && state.ratesText) ingestRates(state.ratesText, state.ratesName);
    } catch (e) { showError(e.message); }
    save();
    renderControls();
    render();
  })();
})();
