import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { cellsToRows } = require('../apps-script/Code.js');
const L = require('../src/ledger.js');

const isoDate = d => d.toISOString().slice(0, 10);

test('cellsToRows: dates to ISO, raw numbers, percentages as displayed', () => {
  const values = [['date', 'amount', 'rate'], [new Date('2026-03-04T00:00:00Z'), -1234.5, 0.045], ['', '', '']];
  const display = [['date', 'amount', 'rate'], ['4/03/2026', 'A$(1,234.50)', '4.50%'], ['', '', '']];
  assert.deepEqual(cellsToRows(values, display, isoDate), [['date', 'amount', 'rate'], ['2026-03-04', '-1234.5', '4.50%'], ['', '', '']]);
});

test('cellsToRows output parses as ledger rows', () => {
  const values = [['date', 'description', 'amount', 'category'], [new Date('2026-01-02T00:00:00Z'), 'Gift', -10, 'Gifts']];
  const display = [['date', 'description', 'amount', 'category'], ['2/01/2026', 'Gift', '$(10.00)', 'Gifts']];
  assert.deepEqual(L.parseTxnsRows(cellsToRows(values, display, isoDate)),
    [{ date: '2026-01-02', description: 'Gift', amount: -10, category: 'Gifts', notes: '' }]);
  const rates = cellsToRows([['date', 'rate_percent'], [new Date('2026-01-01T00:00:00Z'), 0.055]],
    [['date', 'rate_percent'], ['1/01/2026', '5.50%']], isoDate);
  assert.deepEqual(L.parseRatesRows(rates), [{ date: '2026-01-01', rate: 5.5 }]);
});
