/**
 * ISO 3779 VIN Check-Digit Validator, SAE 7-Prefix U.S. WMI Registry, & Strict <14,000 lb GVWR Parser
 * Verified against U.S. DOT NHTSA vPIC (2026-12-18).
 * Live verifier: https://vin.agenticsop.app/
 */

const TRANSLIT = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};

const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

export const SEVEN_PREFIX_US_WMIS = [
  { wmi: '7SA', make: 'Tesla', plant: 'Fremont, CA & Austin, TX' },
  { wmi: '7G2', make: 'Tesla', plant: 'Austin, TX' },
  { wmi: '7PD', make: 'Rivian', plant: 'Normal, IL (R1S, R1T, R2)' },
  { wmi: '7FC', make: 'Rivian', plant: 'Normal, IL (R1T Truck)' },
  { wmi: '7FA', make: 'Honda', plant: 'Greensburg, IN (CR-V / Hybrid)' },
  { wmi: '7MM', make: 'Mazda', plant: 'Huntsville, AL (CX-50)' },
  { wmi: '7MU', make: 'Toyota', plant: 'Madison/Huntsville, AL (Corolla Cross)' },
  { wmi: '7SV', make: 'Toyota', plant: 'San Antonio, TX (Sequoia / Tundra)' },
  { wmi: '7YA', make: 'Hyundai', plant: 'Ellabell, GA (IONIQ 5 / IONIQ 9)' },
  { wmi: '7UU', make: 'Lucid', plant: 'Casa Grande, AZ (Air / Gravity)' },
  { wmi: '7JD', make: 'Volvo', plant: 'Ridgeville, SC (EX90 / S60)' },
  { wmi: '7JR', make: 'Volvo / Polestar', plant: 'Ridgeville, SC (S60 / Polestar 3)' },
  { wmi: '7WA', make: 'Scout Motors', plant: 'Blythewood, SC (Traveler / Terra)' },
];

export function normalizeVin(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function validateIso3779(rawVin) {
  const vin = normalizeVin(rawVin);
  if (vin.length !== 17) {
    return { valid: false, vin, error: 'VIN must be exactly 17 alphanumeric characters.' };
  }
  if (/[IOQ]/.test(vin)) {
    return { valid: false, vin, error: 'VIN cannot contain letters I, O, or Q.' };
  }
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const ch = vin[i];
    const val = ch >= '0' && ch <= '9' ? Number(ch) : TRANSLIT[ch];
    if (val === undefined) {
      return { valid: false, vin, error: `Invalid character "${ch}" at position ${i + 1}.` };
    }
    sum += val * WEIGHTS[i];
  }
  const rem = sum % 11;
  const expected = rem === 10 ? 'X' : String(rem);
  const actual = vin[8];
  return { valid: actual === expected, vin, expected, actual };
}

/**
 * ISO 3780 / SAE 7-prefix block split:
 * 7A–7E = New Zealand (ineligible under IRC §163(h)(4))
 * 7F–70 = United States (eligible when NHTSA confirms U.S. PlantCountry)
 */
export function classifySevenPrefixBlock(rawVin) {
  const vin = normalizeVin(rawVin);
  if (vin.length < 2 || vin[0] !== '7') return 'NOT_SEVEN_PREFIX';
  const second = vin[1];
  if (second >= 'A' && second <= 'E') return 'NEW_ZEALAND_7A_7E';
  return 'US_SAE_7F_70';
}

export function parseGvwrEligibility(gvwrText) {
  const s = String(gvwrText || '').trim();
  if (!s) return { status: 'unknown', maxLbs: null };
  const classMatch = s.match(/Class\s*(\d+)/i);
  if (classMatch) {
    const cls = Number(classMatch[1]);
    if (cls <= 2) return { status: 'pass', maxLbs: cls === 1 ? 6000 : 10000 };
    if (cls === 3) return { status: 'check_sticker', maxLbs: 14000 }; // exact 14,000 lb fails strictly < 14,000 lb
    return { status: 'fail', maxLbs: 14001 };
  }
  const nums = [...s.matchAll(/(\d{1,3}(?:,\d{3})+)/g)].map((m) => Number(m[1].replace(/,/g, '')));
  if (nums.length) {
    const hi = Math.max(...nums);
    if (hi < 14000) return { status: 'pass', maxLbs: hi };
    if (hi === 14000) return { status: 'check_sticker', maxLbs: hi };
    return { status: 'fail', maxLbs: hi };
  }
  return { status: 'unknown', maxLbs: null };
}
