// A sample OPD consultation in mixed Hindi and English, written the way a
// speech recogniser typically outputs it. Used for the demo button so the
// full flow can be shown without a real doctor. The fourth medicine name is
// deliberately mis-heard ("pantaprazol") and has no duration, to show how
// Med-Aid asks instead of guessing.

export const SAMPLE_CONSULTATION = [
  'नमस्ते रमेश जी, देखिए आपकी शुगर और बीपी दोनों थोड़े बढ़े हुए हैं।',
  'यह Metformin 500 है, सुबह और रात खाने के बाद, एक महीने तक लेनी है।',
  'Amlodipine 5 रोज़ सुबह खाली पेट, यह लगातार चलेगी।',
  'Paracetamol 650 सिर्फ़ दर्द हो तभी लेना, पाँच दिन।',
  'और यह tablet pantaprazol 40 सुबह खाने से पहले।',
];
