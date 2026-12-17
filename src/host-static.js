// Static host: data from ../data/*.csv, uploaded files or ../data/*-sample.csv, settings and last files in localStorage.
// Host contract (see app.js): start({onData, onError}) -> Promise<{settings, txns?, rates?}>, save(settings).
(function () {
  'use strict';
  const L = window.Ledger;
  const $ = id => document.getElementById(id);
  const KEY = 'bucketwise.v1';
  const FILE_KEYS = ['txnsText', 'txnsName', 'ratesText', 'ratesName'];
  const files = {}; // last loaded file texts and names, saved alongside the settings
  let showingSample = false;

  function save(settings) {
    try { localStorage.setItem(KEY, JSON.stringify({ ...settings, ...files })); } catch (e) { throw new Error(`Could not save to localStorage: ${e.message}`); }
  }

  function load() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { saved = {}; }
    for (const k of FILE_KEYS) { if (saved[k]) files[k] = saved[k]; delete saved[k]; }
    return saved;
  }

  const kinds = {
    txns: { parse: L.parseTxns, label: list => `${list.length} rows` },
    rates: { parse: L.parseRates, label: list => `${list.length} rates` },
  };

  // Parse a file's text, remember it (unless told not to) and show its name; returns {list} for app.js.
  function ingest(kind, text, name, remember = true) {
    const list = kinds[kind].parse(text);
    if (remember) { files[`${kind}Text`] = text; files[`${kind}Name`] = name; }
    $(`name-${kind}`).textContent = `Loaded: ${name} (${kinds[kind].label(list)})`;
    return { list };
  }

  // FileReader rather than file.text(): wider support in mobile browsers.
  function readText(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error || new Error('could not read file'));
      r.readAsText(file);
    });
  }

  function wireFile(kind, { onData, onError }) {
    const readFile = file => readText(file)
      .then(text => {
        const data = { [kind]: ingest(kind, text, file.name) };
        if (!showingSample) return onData(data);
        // First upload over the sample: start afresh, without the sample's settings or its other file.
        localStorage.setItem(KEY, JSON.stringify(files));
        location.reload();
      })
      .catch(e => onError(`${file.name}: ${e.message}` + (e.name === 'NotFoundError'
        // Android's "Downloads" picker shortcut hands Chrome a URI it can't open.
        ? '\nOn Android, pick the file by browsing to it (e.g. Documents → Download), not via the "Downloads" shortcut.'
        : '')));
    $(`file-${kind}`).addEventListener('change', e => e.target.files[0] && readFile(e.target.files[0]));
    const drop = $(`drop-${kind}`);
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', e => {
      e.preventDefault(); drop.classList.remove('over');
      if (e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0]);
    });
  }

  // Files in ../data/ (relative to this page), named <kind><suffix>.csv; only reachable when served
  // over http(s), since browsers block fetch() from file:// and Android content:// pages.
  async function autoload(kindList, suffix, onError) {
    const found = {};
    if (!/^https?:$/.test(location.protocol)) return found;
    for (const kind of kindList) {
      const file = `${kind}${suffix}.csv`;
      try {
        const res = await fetch(new URL(`../data/${file}`, location.href), { cache: 'no-store' });
        if (!res.ok) continue;
        // Sample files aren't remembered, so a reload after uploading your own files drops the sample.
        found[kind] = ingest(kind, await res.text(), `data/${file}`, !suffix);
      } catch (e) { onError(`data/${file}: ${e.message}`); }
    }
    return found;
  }

  // Startup: data dir first, then last session's files, then the sample data if neither had anything;
  // otherwise wait for uploads. The sample comes last so it never replaces files someone uploaded.
  async function start(handlers) {
    $('data-static').hidden = false;
    for (const kind of Object.keys(kinds)) wireFile(kind, handlers);
    $('clear').addEventListener('click', () => { localStorage.removeItem(KEY); location.reload(); });
    const settings = load();
    const data = await autoload(Object.keys(kinds), '', handlers.onError);
    for (const kind of Object.keys(kinds)) {
      if (data[kind] || !files[`${kind}Text`]) continue;
      try { data[kind] = ingest(kind, files[`${kind}Text`], files[`${kind}Name`]); } catch (e) { handlers.onError(e.message); }
    }
    // All or nothing: real transactions with sample rates would give made-up interest.
    if (!Object.keys(data).length) {
      Object.assign(data, await autoload(Object.keys(kinds), '-sample', handlers.onError));
      showingSample = Object.keys(data).length > 0;
    }
    return { settings, ...data };
  }

  window.Host = { start, save };
})();
