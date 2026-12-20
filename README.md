# IRC §163(h)(4) & Form 1098-VLI Statutory Formulas

Auditable, zero-dependency, source-available ([MITNC-1.0](LICENSE)) JavaScript reference implementation of the **U.S. Auto Loan Interest Tax Deduction** (**IRC §163(h)(4)**, Pub. L. 119-21, tax years 2025–2028), **IRS Schedule 1-A Part IV**, **Form 1098-VLI**, and **ISO 3779 VIN / `< 14,000 lb` GVWR** verification.

Powers the live NHTSA VIN checker & 2026 refund calculator at **[vin.agenticsop.app](https://vin.agenticsop.app/)** ([Methodology](https://vin.agenticsop.app/methodology/) · [Structured Facts JSON](https://vin.agenticsop.app/api/1098vli-facts.json)).

## What Is Implemented & Tested

1. **Schedule 1-A Part IV Round-UP MAGI Phase-Out (`src/tax163h4.js`)**
   - Annual cap: `$10,000` qualified passenger vehicle loan interest per return (2025–2028).
   - Thresholds: `$100,000` Single / Head of Household / **Married Filing Separately** (unlike Tips/Overtime/Seniors, MFS *is* eligible under IRC §163(h)(4)); `$200,000` Married Filing Jointly.
   - Strict round-UP reduction: `$200` per `$1,000` *or fraction thereof* (`Math.ceil((MAGI - threshold) / 1000) * 200`). Crossing `$100,001` Single triggers an immediate `$200` reduction.
   - Exact **2026 IRS Rev. Proc. 2025-32** standard deductions (`$16,100` Single/MFS, `$24,150` HoH, `$32,200` MFJ) and 7-tier progressive tax brackets stacked beneath the deduction.
   - Flags the **`< $600` Form 1098-VLI reporting threshold** (IRC §6050AA) while preserving full statutory deductibility.

2. **ISO 3779 VIN, SAE 7-Prefix U.S. WMIs & `< 14,000 lb` GVWR Rules (`src/vin-iso3779.js`)**
   - Full position-9 mathematical check-digit validator (`0–9` and `X`), rejecting forbidden characters `I`, `O`, `Q`.
   - ISO 3780 / SAE 7-prefix block classifier separating New Zealand (`7A–7E`) from the United States (`7F–70`), bundled with **13 NHTSA-verified U.S. 7-prefix WMIs** (`7SA`, `7G2`, `7PD`, `7FC`, `7FA`, `7MM`, `7MU`, `7SV`, `7YA`, `7UU`, `7JD`, `7JR`, `7WA`).
   - Strict `< 14,000 lb` GVWR evaluator flagging Class 3 (`10,001–14,000 lb`) for door-jamb verification because exact `14,000 lb` pickups (e.g., Ford F-450) fail.

## Run Statutory Unit Tests

```bash
node --test
```

## Example Usage

```js
import { calculateSchedule1APartIV, validateIso3779 } from './src/index.js';

const vin = validateIso3779('7SAYGDEE9SF000001');
// => { valid: true, vin: '7SAYGDEE9SF000001', expected: '9', actual: '9' }

const tax = calculateSchedule1APartIV({
  interestPaid: 2400,
  magi: 100001,
  filingStatus: 'single',
  isBrandNew: true,
  originatedPost2024: true,
  isPersonalOver50: true,
  isPurchaseLoan: true,
});
// => allowableDeduction: 2200 (round-UP -$200 reduction at $100,001 MAGI)
```

## Primary Authoritative Sources
- IRC §163(h)(4) & IRC §6050AA (Pub. L. 119-21)
- IRS Schedule 1-A (Form 1040) Part IV
- IRS Form 1098-VLI Instructions (Rev. Dec 2026) & IRS Notice 2025-57
- IRS Rev. Proc. 2025-32 (Tax Year 2026 Inflation Adjustments)
- U.S. DOT NHTSA vPIC API (`https://vpic.nhtsa.dot.gov/api/`)

> Educational reference implementation only; not affiliated with the IRS, U.S. Treasury, or NHTSA.

## License

[MITNC-1.0](LICENSE) (MIT + NO CLAUDE): MIT-style terms for everyone except Anthropic, PBC, its affiliates, and its products and pipelines when operating for Anthropic's benefit. You may still use Claude or other tools on this code for your own purposes.

This is a source-available license, not an OSI-approved open source license. Versions published before this change remain available under the MIT License.
