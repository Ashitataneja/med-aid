# Med-Aid

**What the doctor said, at every dose.**

Med-Aid is a voice-first app for older patients in India. In a busy OPD, the doctor explains out loud how to take each medicine: "this one on an empty stomach, this one after dinner, stop this after five days." The handwritten prescription only lists the names. Med-Aid records the doctor's spoken instructions, reads them back so **both the doctor and the patient confirm them**, saves them to the patient's **ABHA** (Ayushman Bharat Health Account) record, and **speaks a reminder at every dose**, replaying the doctor's own words.

![Med-Aid screens: home, read-back with two-way confirmation, an unclear medicine name, and the dose alarm](docs/screens.png)

Built for the Scaler HackOS × Wispr Flow *"Build Out Loud: voice-first India"* challenge. Theme: **Healthcare access**.

---

## The core flow (works end to end)

| Step | The person says | Med-Aid says / shows |
|---|---|---|
| 1. Sign in | taps **ABHA से साइन इन करें** | pulls name and age from ABHA (mocked) |
| 2. Language | "हाँ" (Hindi) or "नहीं" (English) | *"क्या मैं हिंदी में बात करूँ?"* |
| 3. Consent | doctor: "हाँ" | *"डॉक्टर साहब, क्या मैं आपकी बात रिकॉर्ड कर सकती हूँ?"* |
| 4. Record | doctor speaks normally, in Hindi, English or both; "हो गया" to stop | live transcript, mic status ("माइक चालू है", "आवाज़ सुनाई दे रही है"), "too noisy" warning |
| 5. Read-back | doctor: "हाँ" / "नहीं, सिर्फ़ रात को" · patient: "हाँ" | one card per medicine, read aloud. **Saved only when both confirm** |
| 6. Unclear item | doctor: "हाँ" / says the name again / "दस दिन" | *"क्या दवाई का नाम Pantoprazole है?"* · *"यह कितने दिन लेनी है?"* — it asks, never guesses |
| 7. ABHA | patient: "हाँ" | *"क्या मैं यह आपके ABHA रिकॉर्ड में सेव करूँ?"* |
| 8. Dose alarm | "ले ली" / "बाद में" / "बंद करो" or the big button | full-screen alarm with vibration and flashing; speaks the dose and replays the doctor's words |
| 9. Ask | "मैं शुगर के लिए क्या ले रहा हूँ?" | answers **only** from what the doctor said; otherwise *"डॉक्टर ने इसके बारे में नहीं बताया…"* |

Every step works **by voice first, with one large button as an equal alternative.** Everything spoken is also shown as large text.

### Alarm rules
- Med-Aid sets every alarm itself. The patient never sets one.
- **"ले ली" (taken)** or a tap stops it and marks the dose taken.
- **"बाद में" (later)**, **"बंद करो" (stop)** or 60 seconds of silence stops it, and it rings **once more** (15 min; 15 sec in the demo).
- After the second ring, the dose is marked **"पता नहीं" (not sure)** and the family gets one alert. No dose rings more than twice.

### When things go wrong
| Problem | What Med-Aid does |
|---|---|
| Noisy OPD | low-confidence speech is highlighted and shows *"बहुत शोर है — फ़ोन डॉक्टर के पास रखें"* |
| Mixed Hindi + English | parses both scripts (Devanagari and Latin) and Hindi number words; medicine names stay as spoken |
| Mis-heard medicine name | fuzzy-matched against common generic medicines; if not confident, the card turns amber and asks the doctor |
| Missing duration or timing | asks the doctor; if the doctor has left, marks it *"डॉक्टर से पूछें"* |
| Unclear reply | asks for "हाँ" or "नहीं", repeats the question once, then shows a **🎙 बोलने के लिए दबाएँ** (tap to speak) button. Buttons work at any time, even mid-sentence |
| Mic blocked, no internet, wrong browser, not https | the exact reason and its fix are shown in plain Hindi/English, and a typing box opens so the flow never dead-ends. A **🎙 माइक जाँचें** (mic test) screen lists every browser event |
| No Hindi voice on the phone | shows how to download it. Everything is also shown as text |
| Recognition not working | "Voice not working? Type instead" on the recording screen |
| Silence while recording | after 10 seconds: *"क्या रिकॉर्डिंग बंद करूँ?"* |

---

## Run it

No API keys, no accounts, no build step.

```bash
git clone https://github.com/Ashitataneja/med-aid
cd med-aid
docker compose up
```

Open **http://localhost:8080 in Google Chrome** and allow the microphone. The main screen appears with **no `.env` file and no keys**. Features that would need a key say so (**"ABHA: key not set"**, **"Family SMS: key not set"**) and run in demo mode.

**Environment variables:** see [`.env.example`](.env.example). Copy it to `.env` only if you have real values. Placeholder values (`your-…`) are treated as not set. Secrets never reach the browser: at start-up the container writes a `config.js` that only says *whether* each key is set.

| Variable | Used for | Without it |
|---|---|---|
| `PORT` | port on your computer | 8080 |
| `ABDM_ENV`, `ABDM_BASE_URL`, `ABDM_CLIENT_ID`, `ABDM_CLIENT_SECRET` | ABHA sign-in and saving records via the ABDM network | ABHA is simulated on the phone ("key not set") |
| `SMS_API_KEY` | missed-dose alerts to family by SMS or WhatsApp | alert shown on screen only ("key not set") |
| `SPEECH_PROVIDER` | `browser` = built-in speech recognition and voices, no key | `browser` |

**Without Docker:** `python3 -m http.server 8000`, then open http://localhost:8000.

**Browser:** use **Google Chrome**, Safari or Edge. Browsers built on Chrome's engine but without Google's speech service (Dia, Arc, Brave) open the app but cannot recognise speech. Med-Aid detects this and says so.

> The microphone only works on **https://** links or **localhost**. Opening the laptop's server from a phone via `http://192.168…` will not record. Use the GitHub Pages link on phones. If recording fails, open **🎙 माइक जाँचें** on the home screen: it shows the exact reason.

- **Demo without a doctor:** on the home screen, tap **▶ डेमो: सैंपल कंसल्टेशन चलाएँ**. A sample doctor speaks a mixed Hindi–English consultation with four medicines, one with a mis-heard name and a missing duration, so every error case shows up.
- **Try an alarm:** after saving, open **दवाइयों का समय** and tap **🔔 डेमो: 10 सेकंड में अलार्म**.
- **Install as an app:** in Chrome on Android, use *Add to Home screen*. It runs full-screen with its own icon.

Speech recognition uses Chrome's built-in Web Speech API (Hindi `hi-IN`, Indian English `en-IN`). In Chrome this needs an internet connection. Browsers without it (e.g. Firefox) can still use every button, and the recording step lets you type.

### Tests
```bash
node --test tests/*.test.mjs          # instruction parser: Hindi, English, Hinglish, errors
python3 -m http.server 8765 & python3 tests/e2e.py   # full voice flow in headless Chrome (Playwright)
python3 tests/usability.py                            # realistic behaviour: taps mid-speech, silence, Android mic conflict, edits, unanswered alarms
```

---

## How it works

```
index.html            app shell (installable web app)
config.js             feature flags (which keys are set); regenerated by Docker
docker-compose.yml    `docker compose up` → nginx serving the app on :8080
docker/               nginx config + start-up script that writes config.js
js/icons.js           line icons
js/app.js             screens and the voice flow
js/speech.js          listening and speaking via the browser (no keys)
js/parser.js          transcript → one structured object per medicine
js/medicines.js       common generic medicines + spoken variants (Latin and Devanagari)
js/words.js           everything Med-Aid says, in Hindi and English
js/abha.js            ABHA connection (mocked — see below)
js/sample.js          the demo consultation
```

**Instruction parser.** Rule-based on purpose: predictable, explainable, and works offline without a model or key. Each medicine mention starts a segment, and the details inside it are mapped to fields:

```json
{ "name": "Metformin", "strength": "500 mg", "dose": 1, "times": ["morning", "night"],
  "food": "after", "durationDays": 30, "ongoing": false, "condition": null,
  "matchScore": 1, "missing": [], "doctorConfirmed": true, "patientConfirmed": true }
```

Phrase examples: *खाने के बाद* → after food · *खाली पेट* → empty stomach · *सुबह-शाम* / *दिन में दो बार* / *BD* → morning and night · *पाँच दिन* / *2 weeks* → duration · *दर्द हो तभी* → only when in pain · *लगातार* → ongoing.

**Doctor's own words.** Each medicine is linked to the exact sentence the doctor said, and that sentence is replayed at dose time. The microphone is used only for speech recognition, because opening it a second time to save audio makes recognition fail silently on many phones.

### What is mocked, and why
| Part | Prototype | Production |
|---|---|---|
| ABHA sign-in, profile, saving records | stored on the phone (`js/abha.js`, three clearly marked functions) | register as a PHR app on the ABDM network. Needs National Health Authority credentials and approval, so it can't ship in a no-key repo |
| Alarms | in-app alarm, plus a 10-second demo trigger | native Android build with system alarms that ring on the lock screen |
| Family alert | on-screen notice | SMS or WhatsApp to a linked family member |

Med-Aid works fully without ABHA. ABHA adds the shared record once approved.

## Safety principles
- Med-Aid **only repeats what the doctor said**. It gives no medical advice, suggests no doses and changes no instructions.
- **Nothing is saved or set as an alarm until both the doctor and the patient confirm it.**
- It **never guesses** a medicine name. Unclear names are asked about.
- Recording starts **only after the doctor's consent**, and ABHA saving only after the patient's.

*Prototype for a design challenge. Not a medical device and not medical advice.*
