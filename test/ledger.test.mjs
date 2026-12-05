import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const L = createRequire(import.meta.url)('../src/ledger.js');

const tx = (date, amount, category) => ({ date, description: '', amount, category, notes: '' });
const r2 = x => Math.round(x * 100) / 100;

test('parseAmount handles currency and accounting negatives', () => {
  assert.equal(L.parseAmount('$ 6,500.00'), 6500);
  assert.equal(L.parseAmount(' $ (1,114.49)'), -1114.49);
  assert.equal(L.parseAmount('-12.5'), -12.5);
  assert.ok(Number.isNaN(L.parseAmount('')));
});

test('parseTxns reads quoted fields and requires columns', () => {
  const t = L.parseTxns('date,description,amount,category,notes\r\n2026-01-02,"Gift, ""big""",(10.00),Gifts,\n');
  assert.deepEqual(t, [{ date: '2026-01-02', description: 'Gift, "big"', amount: -10, category: 'Gifts', notes: '' }]);
  assert.throws(() => L.parseTxns('date,amount\n2026-01-01,1\n'), /category/);
});

test('parseRates sorts and accepts percent sign', () => {
  assert.deepEqual(L.parseRates('date,rate_percent\n2026-02-01,5.5%\n2026-01-01,5\n'),
    [{ date: '2026-01-01', rate: 5 }, { date: '2026-02-01', rate: 5.5 }]);
});

test('balancesOverTime: opening balance, steps and end point', () => {
  const txns = [tx('2026-01-01', 100, 'A'), tx('2026-01-05', 50, 'A'), tx('2026-01-05', 20, 'B'), tx('2026-01-09', 1, 'A')];
  const res = L.balancesOverTime(txns, { start: '2026-01-03', end: '2026-01-07', categories: ['A', 'B'] });
  const d = L.toDay;
  assert.deepEqual(res.series.A, [{ x: d('2026-01-03'), y: 100 }, { x: d('2026-01-05'), y: 150 }, { x: d('2026-01-07'), y: 150 }]);
  assert.deepEqual(res.total.map(p => p.y), [100, 170, 170]);
  assert.deepEqual(res.summary[0], { category: 'A', start: 100, end: 150, change: 50 });
});

const rates = [
  { date: '2020-01-01', rate: 5.39 },
  { date: '2020-08-27', rate: 5.14 },
];

test('interest: single period matches sheet formula', () => {
  const { txns, periods } = L.generateInterest([tx('2020-07-04', 840, 'Kids')], rates, { toCat: 'Kids', until: '2020-08-26' });
  const expected = r2(840 * (Math.pow(1 + 0.0539 / 365, 53) - 1));
  assert.equal(periods.length, 1);
  assert.equal(periods[0].days, 53);
  assert.deepEqual(txns.map(t => [t.date, t.category, t.amount]),
    [['2020-08-26', 'Kids', expected], ['2020-08-26', 'Savings', -expected]]);
});

test('interest: splits at rate change and compounds posted interest', () => {
  const { periods } = L.generateInterest([tx('2020-07-04', 840, 'Kids')], rates, { toCat: 'Kids', until: '2020-09-29' });
  assert.deepEqual(periods.map(p => [p.from, p.to, p.rate]),
    [['2020-07-04', '2020-08-26', 5.39], ['2020-08-26', '2020-09-29', 5.14]]);
  assert.equal(periods[1].balance, r2(840 + periods[0].interest));
});

test('interest: same-day deposit is applied after that day\'s interest', () => {
  const txns = [tx('2020-07-04', 840, 'Kids'), tx('2020-07-31', 100, 'Kids')];
  const { periods } = L.generateInterest(txns, rates, { toCat: 'Kids', until: '2020-08-09' });
  assert.equal(periods[0].to, '2020-07-31');
  assert.equal(periods[0].balance, 840);
  assert.equal(periods[1].balance, r2(940 + periods[0].interest));
});

test('interest: errors when no rate covers the start', () => {
  assert.throws(() => L.generateInterest([tx('2018-12-31', 1, 'Kids')], rates, { toCat: 'Kids', until: '2019-01-31' }), /No interest rate/);
});
