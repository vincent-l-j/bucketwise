// Apps Script host: data from the bound sheet's tabs via google.script.run (see apps-script/Code.js),
// settings in the user's User Properties. Same contract as host-static.js.
(function () {
  'use strict';
  const L = window.Ledger;
  const $ = id => document.getElementById(id);
  const SAVE_DELAY_MS = 500; // controls fire in bursts; one server call per burst
  let saveTimer = null, onError = () => {};

  const call = (fn, ...args) => new Promise((resolve, reject) => {
    google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[fn](...args);
  });

  function parseTab(tab, parse) {
    try { return { list: parse(tab.rows) }; } catch (e) { throw new Error(`${tab.name} tab: ${e.message}`); }
  }

  // Server data -> {txns, rates} for app.js.
  function ingest(data) {
    const txns = parseTab(data.txns, L.parseTxnsRows);
    const rates = parseTab(data.rates, L.parseRatesRows);
    $('sheet-status').textContent =
      `Loaded from sheet: ${data.txns.name} (${txns.list.length} rows), ${data.rates.name} (${rates.list.length} rates)`;
    return { txns, rates };
  }

  function save(settings) {
    const json = JSON.stringify(settings);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => call('saveSettings', json).catch(e => onError(`Could not save settings: ${e.message}`)), SAVE_DELAY_MS);
  }

  async function start(handlers) {
    onError = handlers.onError;
    $('data-sheet').hidden = false;
    $('sheet-status').textContent = 'Reading sheet…';
    $('reload').addEventListener('click', async () => {
      $('reload').disabled = true;
      try { handlers.onData(ingest(await call('getData'))); } catch (e) { onError(e.message); } finally { $('reload').disabled = false; }
    });
    const data = await call('getData');
    // Keep the saved settings even if a tab doesn't parse, so they aren't saved over with defaults.
    try { return { settings: data.settings, ...ingest(data) }; } catch (e) { onError(e.message); return { settings: data.settings }; }
  }

  window.Host = { start, save };
})();
