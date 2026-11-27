// Common generic medicines prescribed in Indian OPDs, with the ways a
// speech recogniser is likely to write them (Latin and Devanagari).
// `use` lets the app answer "what am I taking for sugar / BP?".
// Generic names only — no brand names.

export const MEDICINES = [
  { name: 'Metformin', use: 'sugar', aliases: ['metformin', 'metaformin', 'metphormin', 'मेटफॉर्मिन', 'मेटफोर्मिन', 'मेटफॉरमिन', 'मेटफार्मिन'] },
  { name: 'Glimepiride', use: 'sugar', aliases: ['glimepiride', 'glimepride', 'ग्लिमेपिराइड', 'ग्लिमीपिराइड', 'ग्लाइमेपिराइड'] },
  { name: 'Vildagliptin', use: 'sugar', aliases: ['vildagliptin', 'विल्डाग्लिप्टिन'] },
  { name: 'Amlodipine', use: 'bp', aliases: ['amlodipine', 'amlodipin', 'एम्लोडिपिन', 'अम्लोडिपिन', 'एमलोडिपिन', 'एम्लोडिपीन'] },
  { name: 'Telmisartan', use: 'bp', aliases: ['telmisartan', 'टेल्मिसर्टन', 'टेलमिसार्टन', 'टेल्मीसार्टन'] },
  { name: 'Losartan', use: 'bp', aliases: ['losartan', 'लोसार्टन', 'लोसर्टन'] },
  { name: 'Atenolol', use: 'bp', aliases: ['atenolol', 'एटेनोलोल', 'अटेनोलोल'] },
  { name: 'Atorvastatin', use: 'cholesterol', aliases: ['atorvastatin', 'एटोरवास्टेटिन', 'अटोरवास्टेटिन'] },
  { name: 'Rosuvastatin', use: 'cholesterol', aliases: ['rosuvastatin', 'रोसुवास्टेटिन'] },
  { name: 'Aspirin', use: 'heart', aliases: ['aspirin', 'एस्पिरिन', 'ऐस्पिरिन'] },
  { name: 'Clopidogrel', use: 'heart', aliases: ['clopidogrel', 'क्लोपिडोग्रेल'] },
  { name: 'Paracetamol', use: 'pain', aliases: ['paracetamol', 'parasitamol', 'पैरासिटामोल', 'पेरासिटामोल', 'पैरासीटामोल'] },
  { name: 'Diclofenac', use: 'pain', aliases: ['diclofenac', 'डाइक्लोफेनाक', 'डिक्लोफेनाक'] },
  { name: 'Pantoprazole', use: 'acidity', aliases: ['pantoprazole', 'पैंटोप्राजोल', 'पेंटोप्राजोल', 'पैन्टोप्राजोल'] },
  { name: 'Omeprazole', use: 'acidity', aliases: ['omeprazole', 'ओमेप्राजोल'] },
  { name: 'Levothyroxine', use: 'thyroid', aliases: ['levothyroxine', 'thyroxine', 'थायरोक्सिन', 'लेवोथायरोक्सिन'] },
  { name: 'Cetirizine', use: 'allergy', aliases: ['cetirizine', 'सेटिरिज़िन', 'सेटीरिजीन'] },
  { name: 'Amoxicillin', use: 'infection', aliases: ['amoxicillin', 'एमोक्सिसिलिन', 'अमोक्सिसिलिन'] },
  { name: 'Azithromycin', use: 'infection', aliases: ['azithromycin', 'एज़िथ्रोमाइसिन', 'एजिथ्रोमाइसिन'] },
  { name: 'Calcium', use: 'bones', aliases: ['calcium', 'कैल्शियम', 'कैल्सियम'] },
  { name: 'Vitamin D3', use: 'bones', aliases: ['vitamin d3', 'vitamin d', 'विटामिन डी', 'विटामिन d3'] },
];

// Words people say when asking "what am I taking for X?"
export const USE_WORDS = {
  sugar: ['sugar', 'शुगर', 'diabetes', 'डायबिटीज', 'मधुमेह', 'चीनी'],
  bp: ['bp', 'बीपी', 'blood pressure', 'ब्लड प्रेशर', 'प्रेशर'],
  cholesterol: ['cholesterol', 'कोलेस्ट्रॉल', 'कोलेस्ट्रोल'],
  heart: ['heart', 'दिल', 'हार्ट'],
  pain: ['pain', 'दर्द', 'बुखार', 'fever'],
  acidity: ['acidity', 'एसिडिटी', 'गैस'],
  thyroid: ['thyroid', 'थायराइड'],
  allergy: ['allergy', 'एलर्जी'],
  infection: ['infection', 'इन्फेक्शन'],
  bones: ['bones', 'हड्डी', 'हड्डियों'],
};
