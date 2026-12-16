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

test('row parsers read sheet display values, skipping blank rows', () => {
  const t = L.parseTxnsRows([
    ['Category', 'Date', 'Amount', 'Description'],
    ['Gifts', '2026-01-02', '$(1,010.00)', 'Gift'],
    ['', '', '', ''],
  ]);
  assert.deepEqual(t, [{ date: '2026-01-02', description: 'Gift', amount: -1010, category: 'Gifts', notes: '' }]);
  assert.deepEqual(L.parseRatesRows([['date', 'rate_percent'], ['2026-01-01', '4.50%']]), [{ date: '2026-01-01', rate: 4.5 }]);
  assert.throws(() => L.parseTxnsRows([]), /empty/);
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

const interestRows = statement => statement.filter(r => r.kind === 'interest');

test('interest: single period matches sheet formula', () => {
  const { txns, statement } = L.generateInterest([tx('2020-07-04', 840, 'Kids')], rates, { toCat: 'Kids', until: '2020-08-26' });
  const expected = r2(840 * (Math.pow(1 + 0.0539 / 365, 53) - 1));
  const periods = interestRows(statement);
  assert.equal(periods.length, 1);
  assert.equal(periods[0].days, 53);
  assert.deepEqual(txns.map(t => [t.date, t.category, t.amount]),
    [['2020-08-26', 'Kids', expected], ['2020-08-26', 'Savings', -expected]]);
});

test('interest: splits at rate change and compounds posted interest', () => {
  const periods = interestRows(L.generateInterest([tx('2020-07-04', 840, 'Kids')], rates, { toCat: 'Kids', until: '2020-09-29' }).statement);
  assert.deepEqual(periods.map(p => [p.from, p.date, p.rate]),
    [['2020-07-04', '2020-08-26', 5.39], ['2020-08-26', '2020-09-29', 5.14]]);
  assert.equal(periods[1].accruedOn, r2(840 + periods[0].interest));
});

test('interest: same-day deposit is applied after that day\'s interest', () => {
  const txns = [tx('2020-07-04', 840, 'Kids'), tx('2020-07-31', 100, 'Kids')];
  const periods = interestRows(L.generateInterest(txns, rates, { toCat: 'Kids', until: '2020-08-09' }).statement);
  assert.equal(periods[0].date, '2020-07-31');
  assert.equal(periods[0].accruedOn, 840);
  assert.equal(periods[1].accruedOn, r2(940 + periods[0].interest));
});

test('interest: statement lists deposits and interest in order with running balance and totals', () => {
  const txns = [
    { ...tx('2020-07-04', 840, 'Kids'), description: 'First gift' },
    { ...tx('2020-07-31', 100, 'Kids'), description: 'Gift' },
    tx('2020-07-31', -100, 'Savings'),
  ];
  const { statement, totals } = L.generateInterest(txns, rates, { toCat: 'Kids', until: '2020-08-09' });
  const i1 = statement[1].interest, i2 = statement[3].interest;
  assert.deepEqual(statement.map(r => [r.date, r.kind, r.description, r.balance]), [
    ['2020-07-04', 'deposit', 'First gift', 840],
    ['2020-07-31', 'interest', '27 days at 5.39% on $840.00', r2(840 + i1)],
    ['2020-07-31', 'deposit', 'Gift', r2(940 + i1)],
    ['2020-08-09', 'interest', `9 days at 5.39% on $${(940 + i1).toFixed(2)}`, r2(940 + i1 + i2)],
  ]);
  assert.deepEqual(totals, { deposits: 940, interest: r2(i1 + i2), balance: r2(940 + i1 + i2) });
});

test('interest: ignores To-category txns after the end date', () => {
  const txns = [tx('2020-07-04', 840, 'Kids'), tx('2020-08-31', 100, 'Kids')];
  const { statement, totals } = L.generateInterest(txns, rates, { toCat: 'Kids', until: '2020-08-09' });
  assert.equal(statement.filter(r => r.kind === 'deposit').length, 1);
  assert.equal(totals.deposits, 840);
});

test('interest: errors when no rate covers the start', () => {
  assert.throws(() => L.generateInterest([tx('2018-12-31', 1, 'Kids')], rates, { toCat: 'Kids', until: '2019-01-31' }), /No interest rate/);
});

test('buckets: each bucket accrues on its own balance and statements stay separate', () => {
  const txns = [tx('2020-07-04', 840, 'Kids'), tx('2020-07-04', 200, 'Twins'), tx('2020-07-04', 500, 'Bills')];
  const buckets = [{ toCat: 'Kids', fromCat: 'Savings' }, { toCat: 'Twins', fromCat: 'Bills' }];
  const res = L.generateBucketsInterest(txns, rates, buckets, '2020-08-09');
  const single = b => L.generateInterest(txns, rates, { ...b, until: '2020-08-09' });
  assert.deepEqual(res.statements.map(s => [s.toCat, s.totals]), buckets.map(b => [b.toCat, single(b).totals]));
  assert.deepEqual(res.txns, buckets.flatMap(b => single(b).txns));
});

test('buckets: rejects a To category that is reused, pays itself, or funds another bucket', () => {
  const run = buckets => () => L.generateBucketsInterest([], rates, buckets, '2020-08-09');
  assert.throws(run([{ toCat: 'Kids', fromCat: 'Savings' }, { toCat: 'Kids', fromCat: 'Bills' }]), /more than one bucket/);
  assert.throws(run([{ toCat: 'Kids', fromCat: 'Kids' }]), /itself/);
  assert.throws(run([{ toCat: 'Kids', fromCat: 'Savings' }, { toCat: 'Twins', fromCat: 'Kids' }]), /can't also pay/);
});
