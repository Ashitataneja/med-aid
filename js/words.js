// Everything Med-Aid says or shows, in Hindi and English.
// Hindi is written in Devanagari so the Hindi text-to-speech voice reads it naturally.

export const T = {
  hi: {
    appTagline: 'डॉक्टर ने जो कहा, हर खुराक पर याद',
    signInTitle: 'ABHA से साइन इन करें',
    signInHint: 'आपका नाम और उम्र ABHA से अपने-आप आ जाएँगे।',
    signIn: 'साइन इन करें',
    askLanguage: 'क्या मैं हिंदी में बात करूँ?',
    askLanguageOther: 'आप कौनसी भाषा बोलते हैं?',
    yes: 'हाँ', no: 'नहीं',
    greeting: (n) => `नमस्ते ${n} जी`,
    record: 'डॉक्टर की बात रिकॉर्ड करें',
    schedule: 'दवाइयों का समय',
    abhaRecord: 'मेरा ABHA रिकॉर्ड',
    sample: 'डेमो: सैंपल कंसल्टेशन चलाएँ',
    consentAsk: 'डॉक्टर साहब, क्या मैं आपकी बात रिकॉर्ड कर सकती हूँ?',
    consentGiven: 'अनुमति मिली',
    consentDenied: 'ठीक है, रिकॉर्डिंग नहीं होगी।',
    recording: 'रिकॉर्ड हो रहा है',
    sayDone: '“हो गया” बोलें या बटन दबाएँ',
    done: 'हो गया',
    tooNoisy: 'बहुत शोर है — फ़ोन डॉक्टर के पास रखें',
    silenceAsk: 'क्या रिकॉर्डिंग बंद करूँ?',
    processing: 'दवाइयाँ समझ रही हूँ…',
    noneFound: 'मुझे कोई दवाई सुनाई नहीं दी। कृपया दोबारा रिकॉर्ड करें।',
    readbackTitle: 'दवाइयाँ पढ़कर सुनाऊँ',
    isThisRight: 'क्या यह सही है?',
    doctorStep: 'डॉक्टर: कार्ड जाँचें',
    patientStep: 'मरीज़: सुनकर हाँ बोलें',
    doctorOk: 'सही है',
    doctorChange: 'बदलें',
    sayCorrection: 'डॉक्टर साहब, सही जानकारी बोलिए।',
    askPatient: (n) => `${n} जी, क्या आप समझ गए?`,
    allConfirmed: 'सब दवाइयाँ कन्फर्म हो गईं।',
    askName: (name) => `डॉक्टर साहब, क्या दवाई का नाम ${name} है?`,
    askNameUnknown: (heard) => `डॉक्टर साहब, मुझे दवाई का नाम साफ़ नहीं सुनाई दिया। मैंने “${heard}” सुना। कृपया नाम दोबारा बोलिए।`,
    askDuration: 'डॉक्टर साहब, यह कितने दिन लेनी है?',
    askTimes: 'डॉक्टर साहब, यह दिन में कब लेनी है?',
    askDoctorLater: 'डॉक्टर से पूछें',
    yesName: 'हाँ, यही नाम',
    sayAgain: 'दोबारा बोलें',
    saveAsk: 'क्या मैं यह आपके ABHA रिकॉर्ड में सेव करूँ?',
    saving: 'ABHA में सेव हो रहा है…',
    saved: 'आपके ABHA रिकॉर्ड में सेव हो गया।',
    savedLocal: 'ठीक है, सिर्फ़ इस फ़ोन पर रखा है।',
    alarmsSet: 'हर खुराक के लिए अलार्म लग गए हैं।',
    slots: { morning: 'सुबह', afternoon: 'दोपहर', night: 'रात' },
    slotTimes: { morning: '8:00', afternoon: '2:00', night: '9:00' },
    ringNow: 'डेमो: 10 सेकंड में अलार्म',
    alarmSay: (n, meds) => `${n} जी, आपको दवाई लेनी है। ${meds}`,
    alarmPrompt: '“ले ली”, “बाद में” या “बंद करो” बोलें',
    taken: 'ले ली',
    later: 'बाद में',
    stop: 'बंद करो',
    markedTaken: 'बहुत अच्छे। दवाई ली गई।',
    snoozed: 'ठीक है, 15 मिनट बाद फिर याद दिलाऊँगी।',
    notSure: 'पता नहीं',
    caregiverAlert: (n, slot) => `परिवार को सूचना भेजी: “${n} जी ने ${slot} की दवाई की पुष्टि नहीं की।”`,
    ask: 'कुछ पूछें',
    askHint: 'जैसे: “मैं शुगर के लिए क्या ले रहा हूँ?”',
    notTold: 'डॉक्टर ने इसके बारे में नहीं बताया। कृपया अपने डॉक्टर या केमिस्ट से पूछें।',
    takingFor: (use, list) => `${use} के लिए आप ${list} ले रहे हैं।`,
    uses: { sugar: 'शुगर', bp: 'बीपी', cholesterol: 'कोलेस्ट्रॉल', heart: 'दिल', pain: 'दर्द', acidity: 'एसिडिटी', thyroid: 'थायराइड', allergy: 'एलर्जी', infection: 'इन्फेक्शन', bones: 'हड्डियों' },
    showDoctor: 'डॉक्टर को दिखाएँ',
    noRecords: 'अभी कोई रिकॉर्ड नहीं है।',
    listening: 'सुन रही हूँ…',
    noMic: 'इस ब्राउज़र में आवाज़ पहचान नहीं है। Chrome में खोलें — तब तक बटन से चलाएँ।',
    back: 'वापस',
    home: 'होम',
    reset: 'डेमो रीसेट करें',
    doctorWords: 'डॉक्टर के शब्द',
    status: { taken: 'ली गई', snoozed: 'बाद में', unknown: 'पता नहीं', pending: 'बाकी' },
  },
  en: {
    appTagline: "What the doctor said, at every dose",
    signInTitle: 'Sign in with ABHA',
    signInHint: 'Your name and age come from ABHA automatically.',
    signIn: 'Sign in',
    askLanguage: 'Shall I speak in English?',
    askLanguageOther: 'Which language do you speak?',
    yes: 'Yes', no: 'No',
    greeting: (n) => `Hello ${n}`,
    record: 'Record the doctor',
    schedule: 'Medicine times',
    abhaRecord: 'My ABHA record',
    sample: 'Demo: play sample consultation',
    consentAsk: 'Doctor, may I record your instructions?',
    consentGiven: 'Permission given',
    consentDenied: 'Okay, I will not record.',
    recording: 'Recording',
    sayDone: 'Say “done” or press the button',
    done: 'Done',
    tooNoisy: 'Too noisy — hold the phone near the doctor',
    silenceAsk: 'Shall I stop recording?',
    processing: 'Understanding the medicines…',
    noneFound: 'I did not hear any medicine. Please record again.',
    readbackTitle: 'Reading back the medicines',
    isThisRight: 'Is this correct?',
    doctorStep: 'Doctor: check the card',
    patientStep: 'Patient: listen and say yes',
    doctorOk: 'Correct',
    doctorChange: 'Change',
    sayCorrection: 'Doctor, please say the correct instruction.',
    askPatient: (n) => `${n}, did you understand?`,
    allConfirmed: 'All medicines are confirmed.',
    askName: (name) => `Doctor, is the medicine called ${name}?`,
    askNameUnknown: (heard) => `Doctor, I did not catch the medicine name clearly. I heard “${heard}”. Please say the name again.`,
    askDuration: 'Doctor, for how many days should this be taken?',
    askTimes: 'Doctor, at what time of day should this be taken?',
    askDoctorLater: 'Ask your doctor',
    yesName: 'Yes, that name',
    sayAgain: 'Say again',
    saveAsk: 'Shall I save this to your ABHA record?',
    saving: 'Saving to ABHA…',
    saved: 'Saved to your ABHA record.',
    savedLocal: 'Okay, kept on this phone only.',
    alarmsSet: 'Alarms are set for every dose.',
    slots: { morning: 'morning', afternoon: 'afternoon', night: 'night' },
    slotTimes: { morning: '8:00', afternoon: '2:00', night: '9:00' },
    ringNow: 'Demo: alarm in 10 seconds',
    alarmSay: (n, meds) => `${n}, it is time for your medicine. ${meds}`,
    alarmPrompt: 'Say “taken”, “later” or “stop”',
    taken: 'Taken',
    later: 'Later',
    stop: 'Stop',
    markedTaken: 'Well done. Dose taken.',
    snoozed: 'Okay, I will remind you again in 15 minutes.',
    notSure: 'Not sure',
    caregiverAlert: (n, slot) => `Family alerted: “${n} has not confirmed the ${slot} medicine.”`,
    ask: 'Ask a question',
    askHint: 'For example: “What am I taking for sugar?”',
    notTold: 'The doctor did not mention this. Please ask your doctor or chemist.',
    takingFor: (use, list) => `For ${use}, you are taking ${list}.`,
    uses: { sugar: 'sugar', bp: 'blood pressure', cholesterol: 'cholesterol', heart: 'heart', pain: 'pain', acidity: 'acidity', thyroid: 'thyroid', allergy: 'allergy', infection: 'infection', bones: 'bones' },
    showDoctor: 'Show to doctor',
    noRecords: 'No records yet.',
    listening: 'Listening…',
    noMic: 'Voice recognition is not available in this browser. Open in Chrome — buttons work meanwhile.',
    back: 'Back',
    home: 'Home',
    reset: 'Reset demo',
    doctorWords: "Doctor's words",
    status: { taken: 'Taken', snoozed: 'Later', unknown: 'Not sure', pending: 'Pending' },
  },
};

const ORDINAL_HI = ['पहली', 'दूसरी', 'तीसरी', 'चौथी', 'पाँचवीं', 'छठी', 'सातवीं', 'आठवीं'];
const ORDINAL_EN = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];

const FOOD = {
  hi: { after: 'खाने के बाद', before: 'खाने से पहले', empty_stomach: 'खाली पेट', any: '' },
  en: { after: 'after food', before: 'before food', empty_stomach: 'on an empty stomach', any: '' },
};
const CONDITION = {
  hi: { pain: 'सिर्फ़ दर्द होने पर', fever: 'सिर्फ़ बुखार होने पर', need: 'सिर्फ़ ज़रूरत होने पर' },
  en: { pain: 'only when in pain', fever: 'only when there is fever', need: 'only when needed' },
};

export function conditionText(med, lang) {
  return med.condition ? CONDITION[lang][med.condition] : '';
}

function joinWords(list, lang) {
  if (list.length <= 1) return list.join('');
  const and = lang === 'hi' ? ' और ' : ' and ';
  return list.slice(0, -1).join(', ') + and + list[list.length - 1];
}

function doseText(dose, lang) {
  if (lang === 'hi') return dose === 0.5 ? 'आधी गोली' : dose === 2 ? 'दो गोली' : 'एक गोली';
  return dose === 0.5 ? 'half a tablet' : dose === 2 ? 'two tablets' : 'one tablet';
}

export function durationText(med, lang) {
  if (med.ongoing) return lang === 'hi' ? 'लगातार' : 'continue regularly';
  if (!med.durationDays) return '';
  const d = med.durationDays;
  if (lang === 'hi') return d === 30 ? 'एक महीने तक' : d === 7 ? 'एक हफ़्ते तक' : `${d} दिन तक`;
  return d === 30 ? 'for one month' : d === 7 ? 'for one week' : `for ${d} days`;
}

export function timesText(med, lang) {
  return joinWords(med.times.map((s) => T[lang].slots[s]), lang);
}

/** The short instruction line used on cards and in alarms. */
export function instructionText(med, lang) {
  const parts = [doseText(med.dose, lang)];
  if (med.condition) parts.push(CONDITION[lang][med.condition]);
  if (med.times.length) parts.push(timesText(med, lang));
  if (FOOD[lang][med.food]) parts.push(FOOD[lang][med.food]);
  const dur = durationText(med, lang);
  if (dur) parts.push(dur);
  return parts.join(', ');
}

export function medName(med) {
  return [med.name || med.suggestedName || med.heardAs, med.strength].filter(Boolean).join(' ');
}

/** The full read-back sentence for one medicine. */
export function readbackText(med, index, lang) {
  const ord = (lang === 'hi' ? ORDINAL_HI : ORDINAL_EN)[index] || `${index + 1}`;
  const label = lang === 'hi' ? `${ord} दवाई` : `${ord} medicine`;
  let instr = instructionText(med, lang);
  if (lang === 'en') instr = instr.charAt(0).toUpperCase() + instr.slice(1);
  return `${label}: ${medName(med)}। ${instr}। ${T[lang].isThisRight}`.replace(/।/g, lang === 'hi' ? '।' : '.');
}
