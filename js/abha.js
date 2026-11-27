// Mock of the ABHA (Ayushman Bharat Health Account) connection.
//
// In production, Med-Aid would register as a Personal Health Record (PHR)
// app on the Ayushman Bharat Digital Mission (ABDM) network and use its
// sandbox, then production, APIs to:
//   1. sign the patient in with their ABHA address,
//   2. read their profile (name, age, preferred language),
//   3. save the confirmed instructions as a health record — only after
//      the patient consents.
// That needs client credentials issued by the National Health Authority,
// so this prototype keeps the same three calls but stores data on the phone.
// Replace the bodies of these functions to connect the real ABDM APIs.

const KEY = 'medaid.abha';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || { records: [] }; } catch (e) { return { records: [] }; }
}
function store(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage unavailable */ }
}

const DEMO_PROFILE = { name: 'रमेश कुमार', shortName: 'रमेश', nameEn: 'Ramesh Kumar', shortNameEn: 'Ramesh', age: 67, preferredLanguage: 'hi' };

/** REAL INTEGRATION POINT: ABDM PHR sign-in with ABHA address + OTP. */
export async function signIn(abhaAddress) {
  await wait(700);
  const data = load();
  data.profile = { ...DEMO_PROFILE, abhaAddress: abhaAddress || 'ramesh.kumar@abdm' };
  store(data);
  return data.profile;
}

export function currentProfile() { return load().profile || null; }

/** REAL INTEGRATION POINT: link a health record to the patient's ABHA, with consent. */
export async function saveRecord(prescription) {
  await wait(1200);
  const data = load();
  const record = {
    recordId: 'HR-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
    linkedAt: new Date().toISOString(),
    facility: 'OPD visit (demo)',
    ...prescription,
  };
  data.records.unshift(record);
  store(data);
  return record;
}

/** REAL INTEGRATION POINT: fetch the patient's linked records. */
export function getRecords() { return load().records; }

export function resetAll() { try { localStorage.removeItem(KEY); localStorage.removeItem('medaid.app'); } catch (e) { /* ignore */ } }
