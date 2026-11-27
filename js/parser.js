// Med-Aid instruction parser.
// Turns a consultation transcript (Hindi, English, or a mix — in Devanagari
// or Latin script, as a speech recogniser writes it) into one structured
// object per medicine. Rule-based on purpose: predictable, explainable,
// and needs no API key.

import { MEDICINES, USE_WORDS } from './medicines.js';

// ---------- text helpers ----------

const DEV_DIGITS = '०१२३४५६७८९';

export function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(DEV_DIGITS.indexOf(d)))
    .replace(/़/g, '') // nukta: ज़ → ज
    .replace(/ँ/g, 'ं') // chandrabindu → anusvara: पाँच → पांच
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a, b) {
  const A = [...a];
  const B = [...b];
  const prev = new Array(B.length + 1);
  for (let j = 0; j <= B.length; j++) prev[j] = j;
  for (let i = 1; i <= A.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= B.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (A[i - 1] === B[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[B.length];
}

export function similarity(a, b) {
  if (!a || !b) return 0;
  const len = Math.max([...a].length, [...b].length);
  return 1 - levenshtein(a, b) / len;
}

function hasAny(text, phrases) {
  return phrases.some((p) => text.includes(normalize(p)));
}

// Split into word tokens, remembering where each token sits in the text.
function tokenize(text) {
  const tokens = [];
  const re = /[^\s,.।?!;:"'()\-]+/g;
  let m;
  while ((m = re.exec(text))) tokens.push({ word: m[0], start: m.index, end: m.index + m[0].length });
  return tokens;
}

// ---------- medicine name matching ----------

export const CONFIDENT = 0.9; // at or above: accept the name
export const POSSIBLE = 0.65; // between POSSIBLE and CONFIDENT: ask the doctor

const ALIASES = MEDICINES.flatMap((med) => med.aliases.map((a) => ({ med, alias: normalize(a) })));

export function bestMedicineMatch(word) {
  const w = normalize(word);
  let best = { med: null, score: 0 };
  for (const { med, alias } of ALIASES) {
    const s = similarity(w, alias);
    if (s > best.score) best = { med, score: s };
  }
  return best;
}

const MARKERS = ['tablet', 'tab', 'goli', 'capsule', 'cap', 'syrup', 'गोली', 'टैबलेट', 'टेबलेट', 'कैप्सूल', 'सिरप'];
const NOT_NAMES = new Set(['यह', 'ये', 'है', 'हैं', 'की', 'का', 'के', 'और', 'one', 'is', 'the', 'a', 'ek', 'एक', 'do', 'दो', 'aur', 'yeh', 'ye', 'hai', 'bhi', 'भी', 'लेनी', 'लेना', 'leni', 'lena']);

function findMentions(text) {
  const tokens = tokenize(text);
  const mentions = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if ([...normalize(t.word)].length < 4 || /^\d/.test(t.word)) continue;
    let { med, score } = bestMedicineMatch(t.word);
    let end = t.end;
    // two-word names, e.g. "vitamin d3"
    if (tokens[i + 1]) {
      const pair = bestMedicineMatch(t.word + ' ' + tokens[i + 1].word);
      if (pair.score > score && pair.score >= CONFIDENT) {
        ({ med, score } = pair);
        end = tokens[i + 1].end;
        i++;
      }
    }
    if (score >= POSSIBLE) mentions.push({ med, score, heardAs: text.slice(t.start, end), start: t.start, end });
  }
  // A word after "tablet / goli" that matches nothing is still a medicine —
  // we just don't know which one. Flag it so the doctor can say it again.
  for (let i = 0; i < tokens.length - 1; i++) {
    if (!MARKERS.includes(normalize(tokens[i].word))) continue;
    const next = tokens[i + 1];
    const w = normalize(next.word);
    if (NOT_NAMES.has(w) || /^\d/.test(w) || [...w].length < 3) continue;
    const covered = mentions.some((m) => next.start >= m.start && next.start < m.end + 1);
    if (!covered) mentions.push({ med: null, score: 0, heardAs: next.word, start: next.start, end: next.end });
  }
  mentions.sort((a, b) => a.start - b.start);
  return mentions;
}

// ---------- instruction details ----------

const NUM_WORDS = {
  '1': ['ek', 'एक', 'one'], '2': ['do', 'दो', 'two'], '3': ['teen', 'तीन', 'three'],
  '4': ['char', 'chaar', 'चार', 'four'], '5': ['paanch', 'panch', 'पांच', 'five'],
  '6': ['chhe', 'chhah', 'छह', 'छः', 'six'], '7': ['saat', 'सात', 'seven'], '10': ['das', 'दस', 'ten'],
  '14': ['chaudah', 'चौदह', 'fourteen'], '15': ['pandrah', 'पंद्रह', 'fifteen'],
  '20': ['bees', 'बीस', 'twenty'], '30': ['tees', 'तीस', 'thirty'], '60': ['saath', 'साठ', 'sixty'],
  '90': ['nabbe', 'नब्बे', 'ninety'],
};
const NUM_ALT = Object.values(NUM_WORDS).flat().map(normalize).join('|');
function toNumber(s) {
  if (/^\d+$/.test(s)) return Number(s);
  for (const [n, words] of Object.entries(NUM_WORDS)) if (words.map(normalize).includes(s)) return Number(n);
  return null;
}

const UNITS = [
  { days: 1, words: ['din', 'दिन', 'days', 'day'] },
  { days: 7, words: ['hafte', 'hafta', 'हफ्ते', 'हफ्ता', 'हफ़्ते', 'सप्ताह', 'weeks', 'week'] },
  { days: 30, words: ['mahine', 'mahina', 'महीने', 'महीना', 'months', 'month'] },
];

function parseDuration(t) {
  for (const unit of UNITS) {
    const unitAlt = unit.words.map(normalize).join('|');
    // "din mein do baar" means "twice a day", not a duration
    const m = t.match(new RegExp(`(?:^|\\s)(\\d+|${NUM_ALT})\\s*(?:${unitAlt})(?=$|\\s|[,.।])(?!\\s*(?:में|मे|mein|me|main)(?:$|\\s))`));
    if (m) {
      const n = toNumber(m[1]);
      if (n) return n * unit.days;
    }
  }
  // "mahine tak" / "for a month" with no number
  if (hasAny(t, ['महीने तक', 'mahine tak', 'a month', 'one month'])) return 30;
  if (hasAny(t, ['हफ्ते तक', 'hafte tak', 'a week', 'one week'])) return 7;
  return null;
}

const TIME_WORDS = {
  morning: ['subah', 'सुबह', 'morning', 'नाश्ते', 'nashte', 'breakfast'],
  afternoon: ['dopahar', 'dopehar', 'दोपहर', 'afternoon', 'lunch', 'लंच'],
  night: ['raat', 'रात', 'night', 'shaam', 'sham', 'शाम', 'evening', 'dinner', 'डिनर', 'सोने से पहले', 'bedtime'],
};

function parseTimes(t, words) {
  const times = Object.keys(TIME_WORDS).filter((slot) => hasAny(t, TIME_WORDS[slot]));
  if (times.length) return times;
  if (hasAny(t, ['तीन बार', 'teen baar', 'thrice', 'three times']) || words.has('tds')) return ['morning', 'afternoon', 'night'];
  if (hasAny(t, ['दो बार', 'do baar', 'twice', 'two times']) || words.has('bd')) return ['morning', 'night'];
  if (hasAny(t, ['एक बार', 'ek baar', 'once', 'रोज', 'roz', 'daily']) || words.has('od')) return ['morning'];
  return [];
}

function parseFood(t) {
  if (hasAny(t, ['खाली पेट', 'khali pet', 'khaali pet', 'empty stomach'])) return 'empty_stomach';
  if (hasAny(t, ['खाने से पहले', 'खाने के पहले', 'नाश्ते से पहले', 'khane se pehle', 'khaane se pehle', 'before food', 'before meal', 'before breakfast'])) return 'before';
  if (hasAny(t, ['खाने के बाद', 'नाश्ते के बाद', 'खाना खाने के बाद', 'khane ke baad', 'khaane ke baad', 'after food', 'after meal', 'after breakfast', 'after lunch', 'after dinner'])) return 'after';
  return null;
}

function parseCondition(t, words) {
  const when = hasAny(t, ['तभी', 'होने पर', 'हो तो', 'tabhi', 'ho to', 'hone par', 'only if', 'if ', 'when ', 'जब']) || words.has('sos');
  if (hasAny(t, ['दर्द', 'dard', 'pain']) && when) return 'pain';
  if (hasAny(t, ['बुखार', 'bukhar', 'fever']) && when) return 'fever';
  if (hasAny(t, ['जरूरत', 'zarurat', 'zaroorat', 'if needed', 'when needed']) || words.has('sos')) return 'need';
  return null;
}

function parseDose(t) {
  if (hasAny(t, ['आधी', 'aadhi', 'adhi', 'half'])) return 0.5;
  if (hasAny(t, ['दो गोली', 'do goli', 'two tablets', '2 tablets', '2 goli'])) return 2;
  if (hasAny(t, ['एक गोली', 'ek goli', 'one tablet', '1 tablet', '1 goli'])) return 1;
  return null;
}

function parseStrength(afterName) {
  const m = afterName.match(/^\s*(\d+(?:\.\d+)?)\s*(mg|एमजी|मिलीग्राम|mcg|ml|एमएल)?/i);
  if (!m) return null;
  const rest = afterName.slice(m[0].length);
  // "5 din" is a duration, not a strength
  if (!m[2] && new RegExp(`^\\s*(?:${UNITS.flatMap((u) => u.words).map(normalize).join('|')})`).test(rest)) return null;
  const unit = m[2] ? (/^(mcg)$/i.test(m[2]) ? 'mcg' : /ml|एमएल/i.test(m[2]) ? 'ml' : 'mg') : 'mg';
  return `${m[1]} ${unit}`;
}

const ONGOING = ['लगातार', 'हमेशा', 'चलती रहेगी', 'चलेगी', 'lagatar', 'hamesha', 'continue', 'regular', 'long term', 'lifelong'];

/**
 * Pull out instruction details from any piece of speech.
 * With { partial: true } only the details actually heard are returned —
 * used for spoken corrections like "nahi, sirf raat ko".
 */
export function parseAttributes(text, { partial = false } = {}) {
  const t = normalize(text);
  const words = new Set(tokenize(t).map((x) => x.word));
  const found = {
    times: parseTimes(t, words),
    food: parseFood(t),
    durationDays: parseDuration(t),
    ongoing: hasAny(t, ONGOING),
    condition: parseCondition(t, words),
    dose: parseDose(t),
  };
  if (found.condition && !hasAny(t, Object.values(TIME_WORDS).flat())) found.times = [];
  if (!partial) return found;
  const out = {};
  if (found.times.length) out.times = found.times;
  if (found.food) out.food = found.food;
  if (found.durationDays) { out.durationDays = found.durationDays; out.ongoing = false; }
  if (found.ongoing) { out.ongoing = true; out.durationDays = null; }
  if (found.condition) out.condition = found.condition;
  if (found.dose) out.dose = found.dose;
  return out;
}

export function missingFields(med) {
  const missing = [];
  if (!med.name) missing.push('name');
  if (!med.times.length && !med.condition) missing.push('times');
  if (!med.durationDays && !med.ongoing && !med.condition) missing.push('duration');
  return missing;
}

let idCounter = 0;

/**
 * Parse a whole consultation. Each medicine mention starts a segment that
 * runs until the next mention; the details inside a segment belong to it.
 */
export function parseConsultation(transcript) {
  const text = normalize(transcript);
  const mentions = findMentions(text);
  return mentions.map((m, i) => {
    const segEnd = i + 1 < mentions.length ? mentions[i + 1].start : text.length;
    const segment = text.slice(m.start, segEnd);
    const attrs = parseAttributes(segment);
    const confident = m.med && m.score >= CONFIDENT;
    const med = {
      id: `med-${Date.now().toString(36)}-${idCounter++}`,
      name: confident ? m.med.name : null,
      suggestedName: m.med ? m.med.name : null,
      heardAs: m.heardAs,
      matchScore: Number(m.score.toFixed(2)),
      use: m.med ? m.med.use : null,
      strength: parseStrength(text.slice(m.end, segEnd)),
      dose: attrs.dose || 1,
      times: attrs.times,
      food: attrs.food || 'any',
      durationDays: attrs.ongoing ? null : attrs.durationDays,
      ongoing: attrs.ongoing,
      condition: attrs.condition,
      segment: { start: m.start, end: segEnd, text: segment.trim() },
      doctorConfirmed: false,
      patientConfirmed: false,
      askDoctor: [],
    };
    med.missing = missingFields(med);
    return med;
  });
}

// ---------- answering patient questions ----------

export function findUseInQuestion(question) {
  const q = normalize(question);
  for (const [use, words] of Object.entries(USE_WORDS)) if (hasAny(q, words)) return use;
  return null;
}

export function findMedicineInQuestion(question, meds) {
  for (const tok of tokenize(normalize(question))) {
    if ([...tok.word].length < 4) continue;
    const { med, score } = bestMedicineMatch(tok.word);
    if (med && score >= 0.8) {
      const hit = meds.find((m) => m.name === med.name);
      if (hit) return hit;
    }
  }
  return null;
}

// ---------- voice commands ----------

const COMMANDS = {
  yes: ['haan', 'han', 'haa', 'ha', 'हां', 'हाँ', 'हा', 'जी', 'ji', 'yes', 'yeah', 'theek', 'ठीक', 'sahi', 'सही', 'okay', 'ok', 'ओके', 'bilkul', 'बिल्कुल'],
  no: ['nahi', 'nahin', 'नहीं', 'नही', 'no', 'galat', 'गलत', 'mat', 'मत'],
  taken: ['le li', 'le liya', 'le lee', 'ले ली', 'ले लिया', 'ले ली है', 'खा ली', 'खा लिया', 'kha li', 'taken', 'took'],
  later: ['baad mein', 'bad mein', 'baad me', 'बाद में', 'बाद मे', 'later', 'thodi der'],
  stop: ['band karo', 'band kar', 'बंद करो', 'बंद कर', 'बंद', 'stop', 'chup'],
  done: ['ho gaya', 'ho gya', 'हो गया', 'done', 'bas', 'बस'],
  louder: ['zor se', 'jor se', 'ज़ोर से', 'जोर से', 'louder', 'tez'],
};

/** Which command (if any) is in what the user said. "Taken" wins over "yes". */
export function matchCommand(text, allowed = Object.keys(COMMANDS)) {
  const t = ` ${normalize(text)} `;
  const order = ['taken', 'later', 'stop', 'done', 'louder', 'no', 'yes'];
  for (const cmd of order) {
    if (!allowed.includes(cmd)) continue;
    for (const p of COMMANDS[cmd]) {
      const np = normalize(p);
      // short words must match as whole words; phrases can match anywhere
      const hit = np.includes(' ') ? t.includes(np) : new RegExp(`(?:^|\\s)${np}(?=$|\\s)`).test(t);
      if (hit) return cmd;
    }
  }
  return null;
}
