/**
 * Exact 2026–2027 IRS Schedule 1-A Part IV (IRC §163(h)(4)) Auto Loan Interest Engine
 * Primary sources:
 * - IRC §163(h)(4) & §6050AA (Pub. L. 119-21, tax years 2025–2028)
 * - IRS Schedule 1-A (Form 1040) Part IV
 * - IRS Form 1098-VLI Instructions (Rev. Dec 2026) & IRS Notice 2025-57
 * - IRS Rev. Proc. 2025-32 (2026 federal tax brackets & standard deductions)
 * Live tool: https://vin.agenticsop.app/
 */

export const TAX_2026 = {
  maxAnnualDeduction: 10000,
  lender1098Threshold: 600,
  gvwrMaxLbsExclusive: 14000,
  eligibleYears: [2025, 2026, 2027, 2028],
  phaseoutThresholds: {
    single: 100000,
    hoh: 100000,
    mfs: 100000, // Married Filing Separately IS eligible under IRC §163(h)(4)
    mfj: 200000,
  },
  phaseoutPer1000RoundedUp: 200,
  standardDeduction2026: {
    single: 16100,
    mfs: 16100,
    hoh: 24150,
    mfj: 32200,
  },
  brackets2026: {
    single: [
      { upTo: 12400, rate: 0.10 },
      { upTo: 50400, rate: 0.12 },
      { upTo: 105700, rate: 0.22 },
      { upTo: 201775, rate: 0.24 },
      { upTo: 256225, rate: 0.32 },
      { upTo: 640600, rate: 0.35 },
      { upTo: Infinity, rate: 0.37 },
    ],
    mfs: [
      { upTo: 12400, rate: 0.10 },
      { upTo: 50400, rate: 0.12 },
      { upTo: 105700, rate: 0.22 },
      { upTo: 201775, rate: 0.24 },
      { upTo: 256225, rate: 0.32 },
      { upTo: 384350, rate: 0.35 },
      { upTo: Infinity, rate: 0.37 },
    ],
    hoh: [
      { upTo: 17700, rate: 0.10 },
      { upTo: 67450, rate: 0.12 },
      { upTo: 105700, rate: 0.22 },
      { upTo: 201750, rate: 0.24 },
      { upTo: 256200, rate: 0.32 },
      { upTo: 640600, rate: 0.35 },
      { upTo: Infinity, rate: 0.37 },
    ],
    mfj: [
      { upTo: 24800, rate: 0.10 },
      { upTo: 100800, rate: 0.12 },
      { upTo: 211400, rate: 0.22 },
      { upTo: 403550, rate: 0.24 },
      { upTo: 512450, rate: 0.32 },
      { upTo: 768700, rate: 0.35 },
      { upTo: Infinity, rate: 0.37 },
    ],
  },
};

export function computeProgressiveTax2026(taxableIncome, status) {
  const brackets = TAX_2026.brackets2026[status];
  if (!brackets) throw new Error(`Unsupported filingStatus: ${status}`);
  const inc = Math.max(0, Number(taxableIncome) || 0);
  let prev = 0;
  let tax = 0;
  for (const b of brackets) {
    if (inc <= prev) break;
    const slice = Math.min(inc, b.upTo) - prev;
    tax += slice * b.rate;
    prev = b.upTo;
  }
  return tax;
}

export function getMarginalRate2026(taxableIncome, status) {
  const brackets = TAX_2026.brackets2026[status];
  if (!brackets) throw new Error(`Unsupported filingStatus: ${status}`);
  const inc = Math.max(0, Number(taxableIncome) || 0);
  for (const b of brackets) {
    if (inc <= b.upTo) return b.rate;
  }
  return 0.37;
}

export function calculateSchedule1APartIV(input) {
  const disqualifyingReasons = [];
  if (!input.isBrandNew) {
    disqualifyingReasons.push('Used or pre-owned vehicles fail the "original use begins with taxpayer" rule.');
  }
  if (!input.isPurchaseLoan) {
    disqualifyingReasons.push('Leases and lease payments do not qualify (must be a first-lien purchase loan).');
  }
  if (!input.originatedPost2024) {
    disqualifyingReasons.push('Loan must have originated after December 31, 2024.');
  }
  if (!input.isPersonalOver50) {
    disqualifyingReasons.push('Vehicle must be used more than 50% for personal (non-business) use.');
  }

  const cleanInterest = Math.max(0, Number(input.interestPaid) || 0);
  const cleanMagi = Math.max(0, Number(input.magi) || 0);
  const cappedInterest = Math.min(cleanInterest, TAX_2026.maxAnnualDeduction);
  const magiThreshold = TAX_2026.phaseoutThresholds[input.filingStatus];
  if (magiThreshold === undefined) {
    throw new Error(`Unsupported filingStatus: ${input.filingStatus}`);
  }

  const excessMagi = Math.max(0, cleanMagi - magiThreshold);
  // IRC §163(h)(4)(C): $200 reduction for each $1,000 (or fraction thereof) over threshold -> Math.ceil
  const phaseoutSteps = excessMagi > 0 ? Math.ceil(excessMagi / 1000) : 0;
  const phaseoutReduction = phaseoutSteps * TAX_2026.phaseoutPer1000RoundedUp;

  const allowableDeduction =
    disqualifyingReasons.length > 0 ? 0 : Math.max(0, cappedInterest - phaseoutReduction);

  const stdDed = TAX_2026.standardDeduction2026[input.filingStatus];
  const taxableBefore = Math.max(0, cleanMagi - stdDed);
  const taxableAfter = Math.max(0, taxableBefore - allowableDeduction);
  const taxBefore = computeProgressiveTax2026(taxableBefore, input.filingStatus);
  const taxAfter = computeProgressiveTax2026(taxableAfter, input.filingStatus);
  const estimatedTaxSavings = Math.round(taxBefore - taxAfter);
  const marginalRate = getMarginalRate2026(taxableBefore, input.filingStatus);

  return {
    disqualifyingReasons,
    cappedInterest,
    magiThreshold,
    excessMagi,
    phaseoutSteps,
    phaseoutReduction,
    allowableDeduction,
    taxableBefore,
    taxableAfter,
    marginalRate,
    estimatedTaxSavings,
    needs1098VliWarning: cleanInterest > 0 && cleanInterest < TAX_2026.lender1098Threshold,
  };
}
