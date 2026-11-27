// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseConsultation, parseAttributes, matchCommand, findUseInQuestion } from '../js/parser.js';
import { readbackText } from '../js/words.js';
import { SAMPLE_CONSULTATION } from '../js/sample.js';

test('sample consultation: four medicines with correct details', () => {
  const meds = parseConsultation(SAMPLE_CONSULTATION.join(' '));
  assert.equal(meds.length, 4);

  const [met, aml, para, pan] = meds;
  assert.equal(met.name, 'Metformin');
  assert.equal(met.strength, '500 mg');
  assert.deepEqual(met.times, ['morning', 'night']);
  assert.equal(met.food, 'after');
  assert.equal(met.durationDays, 30);

  assert.equal(aml.name, 'Amlodipine');
  assert.deepEqual(aml.times, ['morning']);
  assert.equal(aml.food, 'empty_stomach');
  assert.equal(aml.ongoing, true);

  assert.equal(para.name, 'Paracetamol');
  assert.equal(para.condition, 'pain');
  assert.deepEqual(para.times, []);
  assert.equal(para.durationDays, 5);

  // mis-heard name: not accepted, but a suggestion is offered
  assert.equal(pan.name, null);
  assert.equal(pan.suggestedName, 'Pantoprazole');
  assert.equal(pan.food, 'before');
  assert.deepEqual(pan.missing, ['name', 'duration']);
});

test('Devanagari medicine names and Hindi number words', () => {
  const [m] = parseConsultation('मेटफॉर्मिन 500 दिन में दो बार खाने के बाद पंद्रह दिन');
  assert.equal(m.name, 'Metformin');
  assert.deepEqual(m.times, ['morning', 'night']);
  assert.equal(m.durationDays, 15);
});

test('English prescription shorthand', () => {
  const [m] = parseConsultation('Telmisartan 40 once daily after breakfast for 2 weeks');
  assert.equal(m.name, 'Telmisartan');
  assert.deepEqual(m.times, ['morning']);
  assert.equal(m.food, 'after');
  assert.equal(m.durationDays, 14);
});

test('unknown medicine after "tablet" is flagged, not guessed', () => {
  const [m] = parseConsultation('tablet zorvex 10 raat ko 7 din');
  assert.equal(m.name, null);
  assert.equal(m.suggestedName, null);
  assert.equal(m.heardAs, 'zorvex');
  assert.deepEqual(m.times, ['night']);
  assert.equal(m.durationDays, 7);
});

test('"5 din" is a duration, not a strength', () => {
  const [m] = parseConsultation('Paracetamol 5 din tak dard ho to');
  assert.equal(m.strength, null);
  assert.equal(m.durationDays, 5);
});

test('spoken correction overrides only what was said', () => {
  assert.deepEqual(parseAttributes('नहीं, सिर्फ़ रात को', { partial: true }), { times: ['night'] });
  assert.deepEqual(parseAttributes('das din', { partial: true }), { durationDays: 10, ongoing: false });
});

test('voice commands', () => {
  assert.equal(matchCommand('हाँ जी'), 'yes');
  assert.equal(matchCommand('नहीं'), 'no');
  assert.equal(matchCommand('हाँ ले ली'), 'taken');
  assert.equal(matchCommand('बाद में'), 'later');
  assert.equal(matchCommand('band karo'), 'stop');
  assert.equal(matchCommand('डॉक्टर साहब हो गया'), 'done');
  assert.equal(matchCommand('dawai', ['yes', 'no']), null);
});

test('questions about a condition', () => {
  assert.equal(findUseInQuestion('मैं शुगर के लिए क्या ले रहा हूँ'), 'sugar');
  assert.equal(findUseInQuestion('BP ki dawai konsi hai'), 'bp');
});

test('read-back sentence in Hindi', () => {
  const [met] = parseConsultation(SAMPLE_CONSULTATION.join(' '));
  assert.equal(readbackText(met, 0, 'hi'), 'पहली दवाई: Metformin 500 mg। एक गोली, सुबह और रात, खाने के बाद, एक महीने तक। क्या यह सही है?');
});
