import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TAX_2026,
  computeProgressiveTax2026,
  calculateSchedule1APartIV,
} from '../src/tax163h4.js';
import {
  SEVEN_PREFIX_US_WMIS,
  validateIso3779,
  classifySevenPrefixBlock,
  parseGvwrEligibility,
} from '../src/vin-iso3779.js';

const BASE_QUALIFYING = {
  interestPaid: 2400,
  magi: 85000,
  filingStatus: 'single',
  isBrandNew: true,
  originatedPost2024: true,
  isPersonalOver50: true,
  isPurchaseLoan: true,
};

test('Single filer under $100k gets full deduction stacked above $16,100 standard deduction at 22%', () => {
  const r = calculateSchedule1APartIV(BASE_QUALIFYING);
  assert.equal(r.allowableDeduction, 2400);
  assert.equal(r.phaseoutReduction, 0);
  assert.equal(r.marginalRate, 0.22);
  assert.equal(r.estimatedTaxSavings, 528);
  assert.equal(r.needs1098VliWarning, false);
});

test('Schedule 1-A Part IV round-UP trap: $100,001 Single MAGI triggers full $200 phase-out', () => {
  const r = calculateSchedule1APartIV({ ...BASE_QUALIFYING, magi: 100001 });
  assert.equal(r.excessMagi, 1);
  assert.equal(r.phaseoutSteps, 1);
  assert.equal(r.phaseoutReduction, 200);
  assert.equal(r.allowableDeduction, 2200);
});

test('Schedule 1-A Part IV round-UP trap: $200,001 MFJ MAGI triggers full $200 phase-out', () => {
  const r = calculateSchedule1APartIV({ ...BASE_QUALIFYING, filingStatus: 'mfj', magi: 200001, interestPaid: 3000 });
  assert.equal(r.magiThreshold, 200000);
  assert.equal(r.phaseoutSteps, 1);
  assert.equal(r.phaseoutReduction, 200);
  assert.equal(r.allowableDeduction, 2800);
});

test('Full phase-out of $10,000 max occurs at $150,000 Single and $250,000 MFJ', () => {
  const s = calculateSchedule1APartIV({ ...BASE_QUALIFYING, magi: 150000, interestPaid: 10000 });
  assert.equal(s.phaseoutReduction, 10000);
  assert.equal(s.allowableDeduction, 0);

  const m = calculateSchedule1APartIV({ ...BASE_QUALIFYING, filingStatus: 'mfj', magi: 250000, interestPaid: 10000 });
  assert.equal(m.phaseoutReduction, 10000);
  assert.equal(m.allowableDeduction, 0);
});

test('Annual cap strictly limits qualified interest to $10,000 before phase-out', () => {
  const r = calculateSchedule1APartIV({ ...BASE_QUALIFYING, interestPaid: 13500, magi: 90000 });
  assert.equal(r.cappedInterest, 10000);
  assert.equal(r.allowableDeduction, 10000);
});

test('Married Filing Separately (MFS) IS eligible under IRC §163(h)(4) at $100,000 threshold', () => {
  const r = calculateSchedule1APartIV({ ...BASE_QUALIFYING, filingStatus: 'mfs', magi: 95000, interestPaid: 3000 });
  assert.equal(r.magiThreshold, 100000);
  assert.equal(r.allowableDeduction, 3000);
  assert.equal(r.estimatedTaxSavings, 660);
});

test('Under-$600 interest flags Form 1098-VLI non-issuance warning while remaining 100% deductible', () => {
  const r = calculateSchedule1APartIV({ ...BASE_QUALIFYING, interestPaid: 450, magi: 75000 });
  assert.equal(r.needs1098VliWarning, true);
  assert.equal(r.allowableDeduction, 450);
  assert.equal(r.estimatedTaxSavings, 99);
});

test('Cross-bracket progressive tax calculation splits 22% and 12% slices accurately', () => {
  // Single taxable income before deduction = 67,500 - 16,100 = 51,400 ($1,000 in 22%, rest in 12%)
  // With $2,000 deduction: $1,000 saved at 22% ($220) + $1,000 saved at 12% ($120) = $340
  const r = calculateSchedule1APartIV({ ...BASE_QUALIFYING, magi: 67500, interestPaid: 2000 });
  assert.equal(r.taxableBefore, 51400);
  assert.equal(r.taxableAfter, 49400);
  assert.equal(r.estimatedTaxSavings, 340);
});

test('Disqualifying loan/vehicle flags force allowableDeduction to $0', () => {
  assert.equal(calculateSchedule1APartIV({ ...BASE_QUALIFYING, isBrandNew: false }).allowableDeduction, 0);
  assert.equal(calculateSchedule1APartIV({ ...BASE_QUALIFYING, isPurchaseLoan: false }).allowableDeduction, 0);
  assert.equal(calculateSchedule1APartIV({ ...BASE_QUALIFYING, originatedPost2024: false }).allowableDeduction, 0);
  assert.equal(calculateSchedule1APartIV({ ...BASE_QUALIFYING, isPersonalOver50: false }).allowableDeduction, 0);
});

test('2026 standard deductions match IRS Rev. Proc. 2025-32', () => {
  assert.equal(TAX_2026.standardDeduction2026.single, 16100);
  assert.equal(TAX_2026.standardDeduction2026.mfs, 16100);
  assert.equal(TAX_2026.standardDeduction2026.hoh, 24150);
  assert.equal(TAX_2026.standardDeduction2026.mfj, 32200);
  assert.equal(computeProgressiveTax2026(12400, 'single'), 1240);
});

test('ISO 3779 validates verified U.S. 7-prefix VIN and rejects position-9 typo', () => {
  const ok = validateIso3779('7SAYGDEE9SF000001');
  assert.equal(ok.valid, true);
  assert.equal(ok.expected, '9');

  const okX = validateIso3779('7MUAAAAGXSV000001');
  assert.equal(okX.valid, true);
  assert.equal(okX.expected, 'X');

  const typo = validateIso3779('7SAYGDEE0PF000001');
  assert.equal(typo.valid, false);
  assert.equal(typo.expected, 'X');
  assert.equal(typo.actual, '0');
});

test('ISO 3779 rejects forbidden VIN characters I, O, Q and wrong lengths', () => {
  assert.equal(validateIso3779('7SAYGDEE9SF00000O').valid, false);
  assert.equal(validateIso3779('SHORTVIN').valid, false);
});

test('7-prefix block split separates New Zealand (7A–7E) from United States (7F–70)', () => {
  assert.equal(classifySevenPrefixBlock('7A100000000000001'), 'NEW_ZEALAND_7A_7E');
  assert.equal(classifySevenPrefixBlock('7E900000000000001'), 'NEW_ZEALAND_7A_7E');
  assert.equal(classifySevenPrefixBlock('7SAYGDEE9SF000001'), 'US_SAE_7F_70');
  assert.equal(classifySevenPrefixBlock('7WA00000000000001'), 'US_SAE_7F_70');
  assert.equal(SEVEN_PREFIX_US_WMIS.length, 13);
  assert.ok(SEVEN_PREFIX_US_WMIS.some((w) => w.wmi === '7WA' && w.make === 'Scout Motors'));
});

test('GVWR eligibility enforces strictly less than 14,000 lb boundary', () => {
  assert.equal(parseGvwrEligibility('Class 1D: 5,001 - 6,000 lb').status, 'pass');
  assert.equal(parseGvwrEligibility('Class 2H: 9,001 - 10,000 lb').status, 'pass');
  assert.equal(parseGvwrEligibility('Class 3: 10,001 - 14,000 lb').status, 'check_sticker');
  assert.equal(parseGvwrEligibility('Class 4: 14,001 - 16,000 lb').status, 'fail');
  assert.equal(parseGvwrEligibility('13,999 lb').status, 'pass');
  assert.equal(parseGvwrEligibility('14,000 lb').status, 'check_sticker');
  assert.equal(parseGvwrEligibility('14,001 lb').status, 'fail');
});
