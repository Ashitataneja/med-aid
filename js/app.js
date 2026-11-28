// Med-Aid — the voice-first flow.
// Every step works by voice first, with one large button as an equal alternative.

import { parseConsultation, parseAttributes, matchCommand, missingFields, bestMedicineMatch, findUseInQuestion, findMedicineInQuestion, normalize } from './parser.js';
import { T, readbackText, instructionText, medName, conditionText } from './words.js';
import { speak, stopSpeaking, listenOnce, abortListening, startConsultation, micTest, ERROR_HELP, canListen, beep, unlockAudio, voiceSettings, hasVoiceFor } from './speech.js';
import * as abha from './abha.js';
import { I } from './icons.js';

const CONFIG = Object.assign({ abhaConfigured: false, smsConfigured: false, abhaEnv: 'sandbox' }, window.MEDAID_CONFIG || {});
import { SAMPLE_CONSULTATION } from './sample.js';

// ---------- state ----------

const APP_KEY = 'medaid.app';
const state = loadState();
let session = { audioUrl: null, sample: false, recorder: null };
let flow = 0; // bumps on every screen change so old async steps stop

function loadState() {
  const base = { lang: 'hi', meds: [], doseLog: {}, signedIn: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem(APP_KEY)) }; } catch (e) { return base; }
}
function save() {
  try { localStorage.setItem(APP_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
}

const t = () => T[state.lang];
const profile = () => abha.currentProfile();
const patientName = () => {
  const p = profile();
  if (!p) return '';
  return state.lang === 'hi' ? p.shortName : p.shortNameEn;
};

// ---------- small DOM helpers ----------

const $ = (sel, root = document) => root.querySelector(sel);
const app = $('#app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function render(html) {
  flow++;
  abortListening();
  stopSpeaking();
  app.innerHTML = html;
  window.scrollTo(0, 0);
  app.scrollTop = 0;
  return flow;
}
const alive = (id) => id === flow;

function setBubble(text) {
  const b = $('#bubble');
  if (b) { b.textContent = text; b.classList.add('show'); }
}
function setListening(on) {
  document.body.classList.toggle('listening', on);
  const l = $('#listen-indicator');
  if (l) l.hidden = !on;
}

/** Say something: show it in large text and speak it. */
async function say(text, opts) {
  setBubble(text);
  await speak(text, state.lang, opts);
}

function toast(text, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('show'), 10);
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); }, 4200);
}

/**
 * Wait for an answer by voice OR by tapping. `buttons` maps a command name
 * to a button element. Voice is tried a few times; the buttons always work.
 */
function awaitAnswer(id, { commands, buttons = {}, tries = 2, timeoutMs = 6000, freeText = false, speak: question = null }) {
  return new Promise((resolve) => {
    let done = false;
    // Buttons work immediately — even while Med-Aid is still speaking.
    const finish = (val) => {
      if (done) return;
      done = true;
      if (val && val.by === 'tap') stopSpeaking();
      setListening(false);
      abortListening();
      Object.values(buttons).forEach((b) => b && b.removeEventListener('click', b._medaid));
      resolve(val);
    };
    for (const [cmd, btn] of Object.entries(buttons)) {
      if (!btn) continue;
      btn._medaid = () => finish({ cmd, by: 'tap' });
      btn.addEventListener('click', btn._medaid);
    }
    const listenRound = async (n) => {
      for (let i = 0; i < n && !done && alive(id) && canListen; i++) {
        setListening(true);
        const heard = await listenOnce(state.lang, { timeoutMs, onInterim: (x) => showHeard(x) });
        setListening(false);
        if (done || !alive(id)) return;
        if (!heard || !heard.text) continue;
        showHeard(heard.text);
        const cmd = matchCommand(heard.text, commands);
        if (cmd || freeText) return finish({ cmd, text: heard.text, by: 'voice', confidence: heard.confidence });
        // heard something, but not an answer — say what we expect
        if (commands.includes('yes')) await say(state.lang === 'hi' ? '“हाँ” या “नहीं” बोलिए।' : 'Please say “yes” or “no”.');
      }
    };
    (async () => {
      // Speak the question first; listen only after it ends, so Med-Aid doesn't hear itself.
      if (question) await say(question);
      if (done || !alive(id) || !canListen) return;
      await listenRound(tries);
      if (done || !alive(id)) return;
      // nobody answered: ask once more
      if (question) { await say(question); if (done || !alive(id)) return; await listenRound(tries); }
      if (done || !alive(id)) return;
      // still nothing: offer a clear "tap to speak" button so voice is never lost
      const again = $('#listen-again');
      if (!again) return;
      again.hidden = false;
      again.onclick = async () => { again.hidden = true; await listenRound(1); if (!done && alive(id)) again.hidden = false; };
    })();
  });
}

function showHeard(text) {
  const h = $('#heard');
  if (h) { h.textContent = text ? `“${text}”` : ''; }
}

// shared chrome around each screen
function shell(body, { title = '', back = null } = {}) {
  const p = profile();
  return `
    <header class="top">
      ${back ? `<button class="ghost back" data-go="${back}" aria-label="${esc(t().back)}">${I.back()}</button>` : '<span class="logo-mark" aria-hidden="true">+</span>'}
      <div class="brand">Med-Aid${title ? `<small>${esc(title)}</small>` : ''}</div>
      <button class="ghost lang" id="lang-toggle" aria-label="Change language">${state.lang === 'hi' ? 'EN' : 'हिं'}</button>
      ${p ? `<span class="abha-chip ${CONFIG.abhaConfigured ? '' : 'abha-demo'}" title="${esc(p.abhaAddress)}">ABHA${CONFIG.abhaConfigured ? ' ✓' : ' · demo'}</span>` : ''}
    </header>
    <main class="screen">
      ${body}
      <p id="bubble" class="bubble" aria-live="polite"></p>
      <p id="heard" class="heard" aria-live="polite"></p>
    </main>
    <div class="voicebar">
      <div id="listen-indicator" class="listen-indicator" hidden><span class="pulse"></span>${esc(t().listening)}</div>
      <button id="listen-again" class="listen-again" hidden>${I.mic(22)} ${state.lang === 'hi' ? 'बोलने के लिए दबाएँ' : 'Tap to speak'}</button>
    </div>`;
}

document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) { screens[go.dataset.go](); return; }
  if (e.target.closest('#lang-toggle')) {
    state.lang = state.lang === 'hi' ? 'en' : 'hi';
    save();
    (screens[currentScreen] || screens.home)();
  }
});

let currentScreen = 'signin';
const screens = {};
function screen(name, fn) { screens[name] = (...a) => { currentScreen = name; return fn(...a); }; }

// ---------- 1. sign in with ABHA (mocked) ----------

screen('signin', () => {
  const L = state.lang;
  render(`
    <main class="screen signin">
      <div class="hero">
        <div class="hero-mark" aria-hidden="true"><span class="cross"></span></div>
        <h1>Med-Aid</h1>
        <p class="tagline">${esc(t().appTagline)}</p>
      </div>
      <ul class="values">
        <li><span class="v-ico">${I.mic(22)}</span>${L === 'hi' ? 'डॉक्टर की बात रिकॉर्ड करे' : "Records the doctor's instructions"}</li>
        <li><span class="v-ico">${I.check(22)}</span>${L === 'hi' ? 'डॉक्टर और आप दोनों पुष्टि करें' : 'Doctor and you both confirm'}</li>
        <li><span class="v-ico">${I.bell(22)}</span>${L === 'hi' ? 'हर खुराक पर बोलकर याद दिलाए' : 'Speaks a reminder at every dose'}</li>
      </ul>
      <section class="signin-card">
        <h2><span class="abha-badge">ABHA</span>${esc(t().signInTitle)}</h2>
        <label class="field">${L === 'hi' ? 'ABHA पता' : 'ABHA address'}
          <input id="abha-addr" value="ramesh.kumar@abdm" autocomplete="off" />
        </label>
        <p class="hint">${esc(t().signInHint)}</p>
        <button class="big primary" id="signin-btn">${esc(t().signIn)}</button>
      </section>
      <p class="fine center">${CONFIG.abhaConfigured ? `ABHA: ${esc(CONFIG.abhaEnv)}` : 'ABHA key not set — demo sign-in'} · ${L === 'hi' ? 'प्रोटोटाइप · चिकित्सा सलाह नहीं' : 'Prototype · not medical advice'}</p>
    </main>`);
  $('#signin-btn').addEventListener('click', async (e) => {
    unlockAudio();
    e.target.disabled = true;
    e.target.textContent = '…';
    await abha.signIn($('#abha-addr').value.trim());
    state.signedIn = true;
    save();
    screens.language();
  });
});

// ---------- 2. language check ----------

screen('language', async () => {
  const id = render(shell(`
    <div class="center-block">
      <p class="question">${esc(T.hi.askLanguage)}</p>
      <p class="question sub">${esc(T.en.askLanguage)}</p>
      <div class="row">
        <button class="big primary" id="lang-hi">हाँ — हिंदी</button>
        <button class="big" id="lang-en">English</button>
      </div>
    </div>`));
  state.lang = 'hi';
  const ans = await awaitAnswer(id, { speak: T.hi.askLanguage, commands: ['yes', 'no'], buttons: { yes: $('#lang-hi'), no: $('#lang-en') }, freeText: true });
  if (!alive(id)) return;
  const saidEnglish = ans.text && /english|इंग्लिश|अंग्रेज/i.test(normalize(ans.text));
  state.lang = ans.cmd === 'no' || saidEnglish || (ans.by === 'tap' && ans.cmd === 'no') ? 'en' : 'hi';
  save();
  screens.home();
});

// ---------- 3. home ----------

const SLOT_HOURS = { morning: 8, afternoon: 14, night: 21 };
const SLOT_ICON = { morning: I.sun, afternoon: I.noon, night: I.moon };

function nextDose() {
  const now = new Date();
  const slots = Object.keys(SLOT_HOURS).filter((sl) => medsForSlot(sl).length);
  if (!slots.length) return null;
  const upcoming = slots.find((sl) => SLOT_HOURS[sl] * 60 > now.getHours() * 60 + now.getMinutes() && state.doseLog[logKey(sl)] !== 'taken');
  return { slot: upcoming || slots[0], tomorrow: !upcoming };
}

screen('home', async () => {
  const L = state.lang;
  const hasMeds = state.meds.length > 0;
  const nd = hasMeds ? nextDose() : null;
  const dateText = new Date().toLocaleDateString(L === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const row = (go, icon, title, sub, disabled = false, extra = '') => `
    <button class="row-btn" ${go ? `data-go="${go}"` : ''} ${extra} ${disabled ? 'disabled' : ''}>
      <span class="row-ico">${icon}</span>
      <span class="row-text"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span>
      <span class="row-chev">${I.chevron(20)}</span>
    </button>`;
  const id = render(shell(`
    <div class="greet-block">
      <p class="date">${esc(dateText)}</p>
      <h1 class="greet">${esc(t().greeting(patientName()))}</h1>
    </div>
    ${canListen ? '' : `<p class="warn">${esc(t().noMic)}</p>`}
    ${hasVoiceFor(state.lang) === false ? `<p class="warn">${L === 'hi'
      ? 'इस फ़ोन में हिंदी आवाज़ नहीं है, इसलिए Med-Aid बोल नहीं पाएगी। सेटिंग → भाषा → टेक्स्ट-टू-स्पीच → Google → हिंदी डाउनलोड करें। तब तक सब कुछ स्क्रीन पर लिखा दिखेगा।'
      : 'This phone has no voice for this language, so Med-Aid cannot speak. Settings → Languages → Text-to-speech → Google → download the voice. Meanwhile everything is shown on screen.'}</p>` : ''}
    ${nd ? `
    <button class="next-dose" data-go="schedule">
      <span class="nd-ico">${SLOT_ICON[nd.slot](30)}</span>
      <span class="nd-text">
        <small>${L === 'hi' ? 'अगली खुराक' : 'Next dose'}${nd.tomorrow ? (L === 'hi' ? ' · कल' : ' · tomorrow') : ''}</small>
        <strong>${esc(t().slots[nd.slot])} ${t().slotTimes[nd.slot]}</strong>
        <span>${esc(medsForSlot(nd.slot).map((m) => m.name).join(', '))}</span>
      </span>
    </button>` : ''}
    <button class="mic-hero" id="record-btn">
      <span class="mic-circle">${I.mic(52)}</span>
      <span class="mic-label">${esc(t().record)}</span>
      <span class="mic-sub">${L === 'hi' ? 'डॉक्टर के सामने दबाएँ — वे बोलें, मैं लिख लूँगी' : 'Press in front of the doctor — they speak, I take note'}</span>
    </button>
    <div class="rows">
      ${row('schedule', I.clock(), t().schedule, hasMeds ? `${state.meds.length} ${L === 'hi' ? 'दवाइयाँ' : 'medicines'}` : (L === 'hi' ? 'पहले डॉक्टर की बात रिकॉर्ड करें' : 'Record a consultation first'), !hasMeds)}
      ${row('ask', I.ask(), t().ask, t().askHint, !hasMeds)}
      ${row('records', I.folder(), t().abhaRecord, CONFIG.abhaConfigured ? (L === 'hi' ? 'ABHA से जुड़ा' : 'Linked to ABHA') : (L === 'hi' ? 'डेमो मोड — ABHA key not set' : 'Demo mode — ABHA key not set'))}
    </div>
    <button class="demo-row" id="sample-btn">${I.play(20)} <span><strong>${esc(t().sample)}</strong><small>${L === 'hi' ? 'बिना डॉक्टर के पूरा फ़्लो देखें' : 'See the whole flow without a doctor'}</small></span></button>
    <div class="foot">
      <span class="pill-status ${CONFIG.abhaConfigured ? 'on' : ''}">ABHA: ${CONFIG.abhaConfigured ? 'connected' : 'key not set'}</span>
      <span class="pill-status ${CONFIG.smsConfigured ? 'on' : ''}">${L === 'hi' ? 'परिवार SMS' : 'Family SMS'}: ${CONFIG.smsConfigured ? 'on' : 'key not set'}</span>
    </div>
    <div class="foot">
      <button class="link" data-go="mictest">${L === 'hi' ? 'माइक जाँचें' : 'Test the microphone'}</button>
      <button class="link" id="reset-btn">${esc(t().reset)}</button>
    </div>`));
  $('#record-btn').addEventListener('click', () => { session.sample = false; screens.consent(); });
  $('#sample-btn').addEventListener('click', () => { session.sample = true; screens.consent(); });
  $('#reset-btn').addEventListener('click', () => { abha.resetAll(); location.reload(); });
  await speak(t().greeting(patientName()), state.lang); // greeting is already on screen — no bubble
  if (!alive(id)) return;
});

// ---------- 4. consent ----------

screen('consent', async () => {
  unlockAudio();
  const id = render(shell(`
    <div class="center-block">
      <div class="consent-icon" aria-hidden="true">${I.steth(44)}</div>
      <p class="question">${esc(t().consentAsk)}</p>
      <div class="row">
        <button class="big primary" id="c-yes">${I.check()} ${esc(t().consentGiven)}</button>
        <button class="big" id="c-no">${esc(t().no)}</button>
      </div>
    </div>`, { back: 'home' }));
  const ans = await awaitAnswer(id, { speak: t().consentAsk, commands: ['yes', 'no'], buttons: { yes: $('#c-yes'), no: $('#c-no') } });
  if (!alive(id)) return;
  if (ans.cmd === 'yes') screens.recording();
  else { await say(t().consentDenied); if (alive(id)) screens.home(); }
});

// ---------- 5. recording the consultation ----------

screen('recording', async () => {
  const id = render(shell(`
    <div class="rec-head"><span class="rec-dot"></span><strong>${esc(t().recording)}</strong><span id="rec-time">0:00</span></div>
    <div class="orb-wrap"><div id="rec-orb" class="orb ${session.sample ? 'hearing' : ''}"><span class="orb-ring"></span><span class="orb-ring r2"></span><span class="orb-core">${I.mic(44)}</span></div></div>
    ${session.sample ? '' : `<p id="mic-status" class="mic-status">${state.lang === 'hi' ? 'माइक चालू हो रहा है…' : 'Starting the microphone…'}</p>`}
    <p id="mic-error" class="warn" hidden></p>
    <p id="noise" class="noise" hidden>${esc(t().tooNoisy)}</p>
    <div class="transcript" id="transcript" aria-live="polite"><span class="interim" id="interim"></span></div>
    ${session.sample ? '' : `<textarea id="typed" class="typed" ${canListen ? 'hidden' : ''} placeholder="${state.lang === 'hi' ? 'डॉक्टर ने जो कहा, यहाँ लिखें…' : 'Type what the doctor said…'}"></textarea>
    ${canListen ? `<button class="link" id="type-instead">${state.lang === 'hi' ? 'आवाज़ काम नहीं कर रही? टाइप करें' : 'Voice not working? Type instead'}</button>` : ''}
    <button class="link" data-go="mictest">${state.lang === 'hi' ? 'माइक जाँचें' : 'Test the microphone'}</button>`}
    ${session.sample ? '' : `<details class="rec-details"><summary>${state.lang === 'hi' ? 'तकनीकी जानकारी' : 'Details'}</summary><ol id="rec-log" class="mt-log"></ol></details>`}
    <p class="hint center">${esc(t().sayDone)}</p>
    <button class="big primary" id="done-btn">${I.stop()} ${esc(t().done)}</button>
    <div id="silence" class="overlay" hidden>
      <div class="sheet"><p class="question">${esc(t().silenceAsk)}</p>
        <div class="row"><button class="big primary" id="sil-yes">${esc(t().yes)}</button><button class="big" id="sil-no">${esc(t().no)}</button></div>
      </div>
    </div>`));

  const started = Date.now();
  const clock = setInterval(() => {
    if (!alive(id)) return clearInterval(clock);
    const s = Math.floor((Date.now() - started) / 1000);
    const el = $('#rec-time');
    if (el) el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }, 500);

  const box = $('#transcript');
  const interimEl = $('#interim');
  const addFinal = (text, low) => {
    const span = document.createElement('span');
    span.className = 'final' + (low ? ' low' : '');
    span.textContent = text + ' ';
    box.insertBefore(span, interimEl);
    box.scrollTop = box.scrollHeight;
  };

  let stopped = false;
  let resolveStop;
  const stopRequested = new Promise((r) => { resolveStop = r; });
  const requestStop = () => { if (!stopped) { stopped = true; resolveStop(); } };
  $('#done-btn').addEventListener('click', requestStop);
  const typeBtn = $('#type-instead');
  if (typeBtn) typeBtn.addEventListener('click', () => { $('#typed').hidden = false; $('#typed').focus(); typeBtn.hidden = true; });

  let finals = [];
  let audio = null;

  if (session.sample) {
    // Demo: a sample doctor speaks; the transcript appears as it would from the recogniser.
    for (const line of SAMPLE_CONSULTATION) {
      if (!alive(id) || stopped) break;
      const startMs = Date.now() - started;
      interimEl.textContent = line;
      await speak(line, 'hi', { asDoctor: true });
      if (!alive(id)) return;
      interimEl.textContent = '';
      addFinal(line);
      finals.push({ text: line, confidence: 0.9, startMs, endMs: Date.now() - started });
    }
    requestStop();
  } else {
    const statusEl = $('#mic-status');
    const L = state.lang;
    const STATUS = {
      starting: L === 'hi' ? 'माइक चालू हो रहा है…' : 'Starting the microphone…',
      'mic-on': L === 'hi' ? 'माइक चालू है — डॉक्टर साहब, बोलिए' : 'Microphone on — doctor, please speak',
      hearing: L === 'hi' ? 'आवाज़ सुनाई दे रही है' : 'Hearing speech',
    };
    const rec = startConsultation(state.lang, {
      onEvent: (name, data) => {
        const log = $('#rec-log');
        if (!log) return;
        const li = document.createElement('li');
        li.textContent = `${((Date.now() - started) / 1000).toFixed(1)}s ${name}${data ? ': ' + data : ''}`;
        log.appendChild(li);
        while (log.children.length > 40) log.removeChild(log.firstChild);
      },
      onStatus: (x) => {
        if (statusEl && STATUS[x]) { statusEl.textContent = STATUS[x]; statusEl.className = 'mic-status ' + x; }
        const orb = $('#rec-orb'); if (orb) orb.className = 'orb ' + x;
      },
      onInterim: (x) => { interimEl.textContent = x; },
      onFinal: (item) => {
        if (matchCommand(item.text, ['done'])) {
          const cleaned = item.text.replace(/हो गया|ho gaya|ho gya|done/gi, '').trim();
          if (cleaned) { addFinal(cleaned); item.text = cleaned; } else rec.finals.pop();
          requestStop();
          return;
        }
        // low confidence usually means noise or distance
        addFinal(item.text, item.confidence < 0.45);
        if (item.confidence < 0.45) showNoise();
      },
      onSilence: () => { $('#silence').hidden = false; beep(1); },
      onError: (err) => {
        const help = ERROR_HELP[err] || { hi: `आवाज़ पहचान में दिक्कत (${err})। नीचे टाइप कर सकते हैं।`, en: `Speech recognition problem (${err}). You can type below.` };
        const box = $('#mic-error');
        if (box) { box.textContent = help[state.lang]; box.hidden = false; }
        const soft = ['language-not-supported', 'no-words', 'no-words-again'].includes(err);
        const orb = $('#rec-orb'); if (orb && !soft) orb.className = 'orb off';
        if (soft && err !== 'language-not-supported') { const typed = $('#typed'); if (typed) typed.hidden = false; }
        if (!soft) {
          if (statusEl) statusEl.hidden = true;
          const typed = $('#typed'); if (typed) typed.hidden = false;
          const tb = $('#type-instead'); if (tb) tb.hidden = true;
        }
      },
    });
    session.recorder = rec;
    $('#sil-yes').addEventListener('click', requestStop);
    $('#sil-no').addEventListener('click', () => { $('#silence').hidden = true; });
    await stopRequested;
    const out = await rec.stop();
    finals = out.finals;
    audio = out.audio;
    const typedText = (($('#typed') || {}).value || '').trim();
    if (typedText) finals.push({ text: typedText, confidence: 0.9, startMs: 0, endMs: 0 });
  }
  clearInterval(clock);
  if (!alive(id)) return;

  if (session.audioUrl) URL.revokeObjectURL(session.audioUrl);
  session.audioUrl = audio ? URL.createObjectURL(audio) : null;
  processTranscript(finals);

  function showNoise() {
    const n = $('#noise');
    if (!n || !n.hidden) return;
    n.hidden = false;
    if (navigator.vibrate) navigator.vibrate(200);
    setTimeout(() => { if (n) n.hidden = true; }, 5000);
  }
});

function processTranscript(finals) {
  const transcript = finals.map((f) => f.text).join(' ');
  const meds = parseConsultation(transcript);
  // Link each medicine to the moment the doctor said it, to replay their words later.
  meds.forEach((m, i) => {
    const heard = normalize(m.heardAs);
    const fi = finals.findIndex((f) => normalize(f.text).includes(heard));
    const next = meds[i + 1] ? finals.findIndex((f) => normalize(f.text).includes(normalize(meds[i + 1].heardAs))) : -1;
    if (fi >= 0) {
      const endF = next > fi ? finals[next - 1] : finals[fi];
      m.clip = { startMs: finals[fi].startMs, endMs: endF.endMs, text: finals.slice(fi, next > fi ? next : fi + 1).map((f) => f.text).join(' ') };
    }
  });
  session.pending = { meds, transcript, recordedAt: new Date().toISOString() };
  screens.readback(0);
}

// ---------- 6. read-back with two-way confirmation ----------

function medCard(m, i, current) {
  const flagName = !m.name;
  const flagDur = m.missing.includes('duration');
  const flagTimes = m.missing.includes('times');
  const both = m.doctorConfirmed && m.patientConfirmed;
  const slots = (m.condition ? `<span class="chip need-chip">${esc(conditionText(m, state.lang))}</span>` : '') + m.times.map((s) => `<span class="chip">${esc(t().slots[s])}</span>`).join('');
  if (!current) {
    // other medicines collapse to one line, so the one being checked always fits on screen
    return `<article class="card mini ${both ? 'ok' : ''}" data-i="${i}"><div class="card-top"><span class="num">${i + 1}</span><h3>${esc(m.name || m.suggestedName || m.heardAs)} <small>${esc(m.strength || '')}</small></h3>${both ? `<span class="tick">${I.check(20)}</span>` : ''}</div></article>`;
  }
  return `
    <article class="card ${current ? 'current' : ''} ${both ? 'ok' : ''} ${flagName || flagDur || flagTimes ? 'flag' : ''}" data-i="${i}">
      <div class="card-top">
        <span class="num">${i + 1}</span>
        <h3 class="${flagName ? 'amber' : ''}">${esc(m.name || m.suggestedName || m.heardAs)}${flagName ? ' ?' : ''} <small>${esc(m.strength || '')}</small></h3>
        ${both ? `<span class="tick">${I.check(20)}</span>` : ''}
      </div>
      <div class="chips">${slots}
        ${m.food !== 'any' ? `<span class="chip food">${esc({ after: state.lang === 'hi' ? 'खाने के बाद' : 'after food', before: state.lang === 'hi' ? 'खाने से पहले' : 'before food', empty_stomach: state.lang === 'hi' ? 'खाली पेट' : 'empty stomach' }[m.food])}</span>` : ''}
        ${m.ongoing ? `<span class="chip">${state.lang === 'hi' ? 'लगातार' : 'ongoing'}</span>` : m.durationDays ? `<span class="chip">${m.durationDays} ${state.lang === 'hi' ? 'दिन' : 'days'}</span>` : ''}
        ${flagDur ? `<span class="chip amber-chip">${state.lang === 'hi' ? 'कितने दिन?' : 'How many days?'}</span>` : ''}
        ${m.askDoctor.length ? `<span class="chip amber-chip">${esc(t().askDoctorLater)}</span>` : ''}
      </div>
      ${current ? `<p class="instr">${esc(instructionText(m, state.lang))}</p>` : ''}
      ${current ? '<div class="card-actions" id="card-actions"></div>' : ''}
    </article>`;
}

function readbackShell(meds, i) {
  return shell(`
    <h2>${esc(t().readbackTitle)}</h2>
    <div class="steps"><span id="step-doc" class="step">① ${esc(t().doctorStep)}</span><span id="step-pat" class="step">② ${esc(t().patientStep)}</span></div>
    <div class="cards">${meds.map((m, j) => medCard(m, j, j === i)).join('')}</div>`, { title: `${i + 1} / ${meds.length}` });
}

screen('readback', async (i = 0) => {
  const meds = session.pending.meds;
  if (!meds.length) {
    const id = render(shell(`<p class="question">${esc(t().noneFound)}</p><button class="big primary" data-go="home">${esc(t().home)}</button>`));
    await say(t().noneFound);
    return;
  }
  if (i >= meds.length) return screens.save();
  const m = meds[i];
  const focusCard = () => { const c = $('.card.current'); if (c && i > 0) c.scrollIntoView({ block: 'start', behavior: 'instant' }); };
  let id = render(readbackShell(meds, i));
  focusCard();
  const rerender = () => { id = render(readbackShell(meds, i)); focusCard(); return id; };
  const actions = () => $('#card-actions');

  // a) unclear name — ask, never guess
  if (!m.name) {
    rerender();
    const q = m.suggestedName ? t().askName(m.suggestedName) : t().askNameUnknown(m.heardAs);
    actions().innerHTML = `
      ${m.suggestedName ? `<button class="big primary" id="n-yes">${I.check()} ${esc(t().yesName)}</button>` : ''}
      <button class="big" id="n-again">${I.mic()} ${esc(t().sayAgain)}</button>
      <input id="n-type" class="inline-input" placeholder="${state.lang === 'hi' ? 'या नाम टाइप करें' : 'or type the name'}" />`;
    $('#n-type').addEventListener('change', (e) => { if (e.target.value.trim()) { m.name = e.target.value.trim(); finishName(); } });
    const ans = await awaitAnswer(id, { speak: q, commands: ['yes', 'no'], buttons: { yes: $('#n-yes'), no: $('#n-again') }, freeText: true });
    if (!alive(id)) return;
    if (ans.cmd === 'yes' && m.suggestedName) m.name = m.suggestedName;
    else {
      // the doctor may have already said the name in their answer
      let spoken = ans.by === 'voice' && ans.cmd !== 'no' ? ans.text : null;
      if (!spoken) {
        const r = await awaitAnswer(id, { speak: state.lang === 'hi' ? 'कृपया दवाई का नाम बोलिए।' : 'Please say the medicine name.', commands: [], freeText: true, tries: 3 });
        if (!alive(id)) return;
        spoken = r.text;
      }
      if (spoken) {
        const best = bestMedicineMatch(spoken.replace(/^(नहीं|nahi|no)[, ]*/i, ''));
        m.name = best.score >= 0.75 ? best.med.name : spoken.trim();
        if (best.score >= 0.75) m.use = best.med.use;
      }
    }
    return finishName();
    function finishName() {
      if (!m.name) return;
      m.use = m.use || (bestMedicineMatch(m.name).score >= 0.75 ? bestMedicineMatch(m.name).med.use : null);
      m.missing = missingFields(m);
      screens.readback(i);
    }
  }

  // b) missing duration or timing — ask the doctor
  for (const field of ['duration', 'times']) {
    if (!m.missing.includes(field) || m.askDoctor.includes(field)) continue;
    rerender();
    actions().innerHTML = `<button class="big" id="ask-later">${esc(t().askDoctorLater)}</button>`;
    const ans = await awaitAnswer(id, { speak: field === 'duration' ? t().askDuration : t().askTimes, commands: [], buttons: { later: $('#ask-later') }, freeText: true, tries: 2 });
    if (!alive(id)) return;
    const got = ans.text ? parseAttributes(ans.text, { partial: true }) : {};
    if (field === 'duration' && (got.durationDays || got.ongoing)) Object.assign(m, { durationDays: got.durationDays || null, ongoing: !!got.ongoing });
    else if (field === 'times' && got.times) m.times = got.times;
    else m.askDoctor.push(field); // doctor left / not answered: patient is told to ask
    if (got.food && m.food === 'any') m.food = got.food;
    m.missing = missingFields(m);
    return screens.readback(i);
  }

  // c) doctor checks the card
  if (!m.doctorConfirmed) {
    $('#step-doc').classList.add('active');
    actions().innerHTML = `
      <button class="big primary" id="d-ok">${I.check()} ${esc(t().doctorOk)}</button>
      <button class="big" id="d-change">${I.edit()} ${esc(t().doctorChange)}</button>`;
    const ans = await awaitAnswer(id, { speak: readbackText(m, i, state.lang), commands: ['yes', 'no'], buttons: { yes: $('#d-ok'), no: $('#d-change') }, freeText: true });
    if (!alive(id)) return;
    const correction = ans.text ? parseAttributes(ans.text, { partial: true }) : {};
    if (ans.cmd === 'yes' && !Object.keys(correction).length) {
      m.doctorConfirmed = true;
      return screens.readback(i);
    }
    // a correction was spoken already ("nahi, sirf raat ko")
    if (Object.keys(correction).length) { Object.assign(m, correction); m.missing = missingFields(m); return screens.readback(i); }
    return editCard(m, i, id);
  }

  // d) patient listens and agrees
  if (!m.patientConfirmed) {
    $('#step-doc').classList.add('done');
    $('#step-pat').classList.add('active');
    actions().innerHTML = `
      <button class="big primary" id="p-yes">${I.check()} ${esc(t().yes)}</button>
      <button class="big" id="p-no">${esc(t().no)}</button>`;
    while (alive(id)) {
      const ans = await awaitAnswer(id, { speak: `${t().askPatient(patientName())}`, commands: ['yes', 'no'], buttons: { yes: $('#p-yes'), no: $('#p-no') } });
      if (!alive(id)) return;
      if (ans.cmd === 'yes') { m.patientConfirmed = true; break; }
      // not understood: read it again, slower
      const old = voiceSettings.rate;
      voiceSettings.rate = 0.72;
      await say(`${medName(m)}। ${instructionText(m, state.lang)}।`);
      voiceSettings.rate = old;
    }
    if (!alive(id)) return;
    if (i + 1 >= meds.length) { rerender(); await say(t().allConfirmed); if (!alive(id)) return; }
    return screens.readback(i + 1);
  }
  return screens.readback(i + 1);
});

// Manual + voice editing of one card (the doctor can read and tap)
function editCard(m, i, id) {
  const L = state.lang;
  const slotBtns = ['morning', 'afternoon', 'night'].map((s) => `<button class="toggle ${m.times.includes(s) ? 'on' : ''}" data-slot="${s}">${esc(t().slots[s])}</button>`).join('');
  const foods = { after: L === 'hi' ? 'खाने के बाद' : 'After food', before: L === 'hi' ? 'खाने से पहले' : 'Before food', empty_stomach: L === 'hi' ? 'खाली पेट' : 'Empty stomach', any: L === 'hi' ? 'कभी भी' : 'Any time' };
  const foodBtns = Object.entries(foods).map(([k, v]) => `<button class="toggle ${m.food === k ? 'on' : ''}" data-food="${k}">${esc(v)}</button>`).join('');
  $('#card-actions').innerHTML = `
    <div class="edit">
      <label>${L === 'hi' ? 'नाम' : 'Name'} <input id="e-name" value="${esc(m.name || '')}" /></label>
      <label>${L === 'hi' ? 'ताकत' : 'Strength'} <input id="e-str" value="${esc(m.strength || '')}" /></label>
      <div class="toggles">${slotBtns}</div>
      <div class="toggles">${foodBtns}</div>
      <label>${L === 'hi' ? 'कितने दिन (0 = लगातार)' : 'Days (0 = ongoing)'} <input id="e-days" type="number" min="0" value="${m.ongoing ? 0 : m.durationDays || ''}" /></label>
      <button class="big primary" id="e-save">${I.check()} ${esc(t().doctorOk)}</button>
    </div>`;
  const card = $('#card-actions');
  card.addEventListener('click', (e) => {
    const s = e.target.closest('[data-slot]');
    if (s) { s.classList.toggle('on'); return; }
    const f = e.target.closest('[data-food]');
    if (f) { card.querySelectorAll('[data-food]').forEach((b) => b.classList.remove('on')); f.classList.add('on'); }
  });
  const apply = () => {
    m.name = $('#e-name').value.trim() || m.name;
    m.strength = $('#e-str').value.trim() || null;
    m.times = [...card.querySelectorAll('[data-slot].on')].map((b) => b.dataset.slot);
    m.food = (card.querySelector('[data-food].on') || {}).dataset?.food || 'any';
    const d = $('#e-days').value;
    if (d !== '') { m.ongoing = Number(d) === 0; m.durationDays = Number(d) || null; }
    m.missing = missingFields(m);
  };
  $('#e-save').addEventListener('click', () => { apply(); m.doctorConfirmed = true; screens.readback(i); });
  // at the same time, listen for a spoken correction
  (async () => {
    const ans = await awaitAnswer(id, { speak: t().sayCorrection, commands: [], freeText: true, tries: 2, timeoutMs: 8000 });
    if (!alive(id) || !ans.text) return;
    const fix = parseAttributes(ans.text, { partial: true });
    const nameHit = bestMedicineMatch(ans.text.split(/\s+/).find((w) => bestMedicineMatch(w).score >= 0.85) || '');
    if (nameHit.score >= 0.85) { fix.name = nameHit.med.name; fix.use = nameHit.med.use; }
    if (Object.keys(fix).length) { Object.assign(m, fix); m.missing = missingFields(m); screens.readback(i); }
  })();
}

// ---------- 7. save to ABHA (consent) ----------

screen('save', async () => {
  const id = render(shell(`
    <div class="center-block">
      <div class="abha-logo" aria-hidden="true">ABHA</div>
      <p class="question">${esc(t().saveAsk)}</p>
      <div class="row">
        <button class="big primary" id="s-yes">${I.check()} ${esc(t().yes)}</button>
        <button class="big" id="s-no">${esc(t().no)}</button>
      </div>
      <p class="fine">${CONFIG.abhaConfigured ? "Links a health record via the ABDM network, only with the patient's consent." : 'ABHA key not set — demo mode: the record is kept on this phone. With ABDM keys it links to the real ABHA record, only with consent.'}</p>
    </div>`));
  const ans = await awaitAnswer(id, { speak: t().saveAsk, commands: ['yes', 'no'], buttons: { yes: $('#s-yes'), no: $('#s-no') } });
  if (!alive(id)) return;
  const confirmed = session.pending.meds.filter((m) => m.doctorConfirmed && m.patientConfirmed);
  if (ans.cmd === 'yes') {
    app.querySelector('.center-block').innerHTML = `<div class="spinner"></div><p class="question">${esc(t().saving)}</p>`;
    const rec = await abha.saveRecord({ meds: confirmed, transcript: session.pending.transcript, recordedAt: session.pending.recordedAt });
    if (!alive(id)) return;
    app.querySelector('.center-block').innerHTML = `<div class="big-tick">${I.check(52)}</div><p class="question">${esc(t().saved)}</p><p class="mono">${esc(rec.recordId)}</p>`;
    await say(t().saved);
  } else {
    await say(t().savedLocal);
  }
  // keep the doctor's words for this session's alarms
  confirmed.forEach((m) => { if (m.clip && session.audioUrl) m.clip.audioUrl = session.audioUrl; });
  state.meds = confirmed;
  state.doseLog = {};
  save();
  if (!alive(id)) return;
  await say(t().alarmsSet);
  if (alive(id)) screens.schedule();
});

// ---------- 8. dose schedule + alarms ----------

const today = () => new Date().toISOString().slice(0, 10);
const logKey = (slot) => `${today()}:${slot}`;
const medsForSlot = (slot) => state.meds.filter((m) => m.times.includes(slot));

screen('schedule', async () => {
  const slots = ['morning', 'afternoon', 'night'].filter((s) => medsForSlot(s).length);
  const asNeeded = state.meds.filter((m) => m.condition);
  render(shell(`
    <h2>${esc(t().schedule)}</h2>
    ${slots.map((s) => {
      const status = state.doseLog[logKey(s)] || 'pending';
      return `<section class="slot">
        <div class="slot-head"><h3>${esc(t().slots[s])} <span class="time">${t().slotTimes[s]}</span></h3><span class="status ${status}">${esc(t().status[status])}</span></div>
        <ul>${medsForSlot(s).map((m) => `<li><strong>${esc(medName(m))}</strong> — ${esc(instructionText({ ...m, times: [] }, state.lang))}</li>`).join('')}</ul>
        <button class="mid" data-ring="${s}">${I.bell(20)} ${esc(t().ringNow)}</button>
      </section>`;
    }).join('')}
    ${asNeeded.length ? `<section class="slot needed"><h3>${state.lang === 'hi' ? 'ज़रूरत होने पर' : 'When needed'}</h3><ul>${asNeeded.map((m) => `<li><strong>${esc(medName(m))}</strong> — ${esc(instructionText(m, state.lang))}</li>`).join('')}</ul></section>` : ''}
    <div class="grid2">
      <button class="big primary" data-go="ask">${I.ask()} ${esc(t().ask)}</button>
      <button class="big" data-go="home">${esc(t().home)}</button>
    </div>`, { back: 'home' }));
  app.querySelectorAll('[data-ring]').forEach((b) => b.addEventListener('click', () => {
    unlockAudio();
    b.disabled = true;
    b.textContent = '10…';
    setTimeout(() => ringAlarm(b.dataset.ring, 1), 10000);
  }));
});

// Real-time alarms while the app is open (a native Android build would use system alarms).
function scheduleRealAlarms() {
  const now = new Date();
  const hours = { morning: 8, afternoon: 14, night: 21 };
  for (const [slot, h] of Object.entries(hours)) {
    if (!medsForSlot(slot).length) continue;
    const at = new Date(now); at.setHours(h, 0, 0, 0);
    const ms = at - now;
    if (ms > 0 && ms < 24 * 3600 * 1000) setTimeout(() => ringAlarm(slot, 1), ms);
  }
}

const SNOOZE_MS = 15000; // demo: 15 minutes shortened to 15 seconds

async function ringAlarm(slot, attempt) {
  const meds = medsForSlot(slot);
  if (!meds.length || state.doseLog[logKey(slot)] === 'taken') return;
  currentScreen = 'alarm';
  const id = render(`
    <div class="alarm" role="alertdialog" aria-label="Medicine alarm">
      <div class="alarm-time">${t().slotTimes[slot]} · ${esc(t().slots[slot])}</div>
      <div class="alarm-icon">${I.bell(40)}</div>
      <h1>${esc(patientName())}${state.lang === 'hi' ? ' जी' : ''}</h1>
      <ul class="alarm-meds">${meds.map((m) => `<li><strong>${esc(medName(m))}</strong><span>${esc(instructionText({ ...m, times: [] }, state.lang))}</span></li>`).join('')}</ul>
      <p id="bubble" class="bubble show alarm-bubble" aria-live="assertive"></p>
      <p id="heard" class="heard"></p>
      <div id="listen-indicator" class="listen-indicator" hidden><span class="pulse"></span>${esc(t().listening)}</div>
      <p class="hint">${esc(t().alarmPrompt)}</p>
      <button class="huge taken-btn" id="a-taken">${I.check(40)} ${esc(t().taken)}</button>
      <div class="row">
        <button class="big" id="a-later">${I.snooze()} ${esc(t().later)}</button>
        <button class="big" id="a-stop">${I.x()} ${esc(t().stop)}</button>
      </div>
      ${attempt > 1 ? `<p class="fine">${state.lang === 'hi' ? 'दूसरी बार याद दिला रही हूँ' : 'Second reminder'}</p>` : ''}
    </div>`);
  document.body.classList.add('ringing');

  const started = Date.now();
  let outcome = null;
  const buttons = { taken: $('#a-taken'), later: $('#a-later'), stop: $('#a-stop') };
  Object.entries(buttons).forEach(([k, b]) => b.addEventListener('click', () => { outcome = k; abortListening(); stopSpeaking(); }));

  while (!outcome && alive(id) && Date.now() - started < 60000) {
    if (navigator.vibrate) navigator.vibrate([500, 250, 500, 250, 500]);
    await beep(3);
    if (outcome || !alive(id)) break;
    const list = meds.map((m) => `${medName(m)}, ${instructionText({ ...m, times: [], durationDays: null, ongoing: false }, state.lang)}`).join('। ');
    await say(t().alarmSay(patientName(), list));
    if (outcome || !alive(id)) break;
    // the doctor's own words for each medicine
    for (const m of meds) {
      if (outcome || !alive(id)) break;
      await playDoctorWords(m);
    }
    if (outcome || !alive(id)) break;
    // listen for 5 seconds
    setListening(true);
    const heard = await listenOnce(state.lang, { timeoutMs: 5000, onInterim: showHeard });
    setListening(false);
    if (outcome) break;
    if (heard && heard.text) {
      showHeard(heard.text);
      const cmd = matchCommand(heard.text, ['taken', 'later', 'stop', 'louder', 'yes']);
      if (cmd === 'louder') { voiceSettings.rate = 0.75; document.body.classList.add('larger'); continue; }
      if (cmd === 'yes') outcome = 'taken';
      else if (cmd) outcome = cmd;
    }
  }
  if (navigator.vibrate) navigator.vibrate(0);
  document.body.classList.remove('ringing');
  if (!alive(id)) return;

  if (outcome === 'taken') {
    state.doseLog[logKey(slot)] = 'taken';
    save();
    await say(t().markedTaken);
  } else if (attempt < 2) {
    // later, stop, or no answer for 60 seconds: one more reminder, then stop for good
    state.doseLog[logKey(slot)] = 'snoozed';
    save();
    if (outcome === 'later') await say(t().snoozed);
    setTimeout(() => ringAlarm(slot, 2), SNOOZE_MS);
  } else {
    state.doseLog[logKey(slot)] = 'unknown';
    save();
    toast(t().caregiverAlert(patientName(), t().slots[slot]) + (CONFIG.smsConfigured ? '' : ' (SMS key not set — shown here only)'), 'info');
  }
  if (alive(id)) screens.schedule();
}

function playDoctorWords(m) {
  return new Promise((resolve) => {
    if (!m.clip) return resolve();
    setBubble(`${t().doctorWords}: “${m.clip.text}”`);
    if (m.clip.audioUrl) {
      const a = new Audio(m.clip.audioUrl);
      const stopAt = m.clip.endMs / 1000;
      a.currentTime = m.clip.startMs / 1000;
      a.ontimeupdate = () => { if (a.currentTime >= stopAt) { a.pause(); resolve(); } };
      a.onended = resolve;
      a.onerror = resolve;
      a.play().catch(resolve);
      setTimeout(resolve, (m.clip.endMs - m.clip.startMs) + 1500);
    } else {
      // sample consultation: replay the sample doctor's voice
      speak(m.clip.text, 'hi', { asDoctor: true }).then(resolve);
    }
  });
}

// ---------- 9. questions ----------

screen('ask', async () => {
  const id = render(shell(`
    <h2>${esc(t().ask)}</h2>
    <p class="hint">${esc(t().askHint)}</p>
    <button class="mic-hero" id="ask-btn"><span class="mic-circle">${I.mic(48)}</span><span class="mic-label">${esc(t().ask)}</span></button>
    <form id="ask-form" class="ask-form"><input id="ask-text" placeholder="${state.lang === 'hi' ? 'या यहाँ लिखें' : 'or type here'}" /><button class="mid">→</button></form>
    <div class="grid2"><button class="big" data-go="schedule">⏰ ${esc(t().schedule)}</button><button class="big" data-go="home">${esc(t().home)}</button></div>`, { back: 'home' }));
  $('#ask-btn').addEventListener('click', async () => {
    unlockAudio();
    const ans = await awaitAnswer(id, { commands: [], freeText: true, tries: 1, timeoutMs: 8000 });
    if (alive(id) && ans.text) answer(ans.text);
  });
  $('#ask-form').addEventListener('submit', (e) => { e.preventDefault(); const q = $('#ask-text').value.trim(); if (q) { showHeard(q); answer(q); } });
});

function answer(question) {
  const meds = state.meds;
  const med = findMedicineInQuestion(question, meds);
  if (med) return say(`${medName(med)}: ${instructionText(med, state.lang)}।`);
  const use = findUseInQuestion(question);
  if (use) {
    const hits = meds.filter((m) => m.use === use);
    if (hits.length) {
      const list = hits.map((m) => `${medName(m)} (${instructionText(m, state.lang)})`).join(state.lang === 'hi' ? ' और ' : ' and ');
      return say(t().takingFor(t().uses[use], list));
    }
  }
  // only answer from what the doctor actually said
  return say(t().notTold);
}

// ---------- mic test: shows exactly what the browser is doing ----------

screen('mictest', () => {
  const L = state.lang;
  const id = render(shell(`
    <h2>${L === 'hi' ? 'माइक जाँचें' : 'Microphone test'}</h2>
    <p class="hint">${L === 'hi' ? 'बटन दबाएँ और 8 सेकंड तक कुछ भी बोलें, जैसे “एक दो तीन”।' : 'Press the button and say anything for 8 seconds, e.g. “one two three”.'}</p>
    <button class="big primary" id="mt-go">${I.play()} ${L === 'hi' ? 'जाँच शुरू करें' : 'Start test'}</button>
    <div id="mt-result" class="mt-result" hidden></div>
    <ol id="mt-log" class="mt-log"></ol>
    <button class="big" data-go="home">${esc(t().home)}</button>`, { back: 'home' }));
  $('#mt-go').addEventListener('click', () => {
    const log = $('#mt-log');
    const result = $('#mt-result');
    log.innerHTML = '';
    result.hidden = true;
    let heard = '';
    let error = null;
    const add = (txt) => { const li = document.createElement('li'); li.textContent = txt; log.appendChild(li); };
    $('#mt-go').disabled = true;
    micTest(state.lang, (ev, data) => {
      if (!alive(id)) return;
      if (ev === 'info') { add(`https: ${data.secure ? 'yes' : 'NO'} · speech recognition: ${data.recognition ? 'yes' : 'NO'}`); add(data.browser); return; }
      if (ev === 'permission') return add(`mic permission: ${data}`);
      if (ev === 'error') error = data;
      if (ev === 'final') heard += data + ' ';
      add(`${ev}${data ? ': ' + data : ''}`);
      if (ev === 'end' || ev === 'error') {
        $('#mt-go').disabled = false;
        result.hidden = false;
        if (heard.trim()) { result.className = 'mt-result ok'; result.textContent = (L === 'hi' ? '✓ माइक काम कर रहा है। सुना: ' : '✓ The microphone works. Heard: ') + `“${heard.trim()}”`; }
        else if (error) { const h = ERROR_HELP[error]; result.className = 'mt-result bad'; result.textContent = '✕ ' + (h ? h[L] : `${L === 'hi' ? 'त्रुटि' : 'Error'}: ${error}`); }
        else if (ev === 'end') { result.className = 'mt-result bad'; result.textContent = L === 'hi' ? '✕ कुछ सुनाई नहीं दिया। फ़ोन के पास ज़ोर से बोलें, या ऊपर की सूची का स्क्रीनशॉट भेजें।' : '✕ Nothing was heard. Speak louder near the phone, or send a screenshot of the list above.'; }
      }
    });
  });
});

// ---------- 10. ABHA record / show to doctor ----------

screen('records', () => {
  const records = abha.getRecords();
  render(shell(`
    <h2>${esc(t().abhaRecord)}</h2>
    ${records.length ? records.map((r) => `
      <section class="record">
        <div class="record-head"><strong>${new Date(r.recordedAt).toLocaleDateString(state.lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</strong><span class="mono">${esc(r.recordId)}</span></div>
        <p class="fine">${esc(r.facility)} · ${state.lang === 'hi' ? 'डॉक्टर और मरीज़ द्वारा पुष्टि' : 'Confirmed by doctor and patient'}</p>
        <table class="rx"><thead><tr><th>${state.lang === 'hi' ? 'दवाई' : 'Medicine'}</th><th>${state.lang === 'hi' ? 'कैसे लेनी है' : 'How to take'}</th></tr></thead>
        <tbody>${r.meds.map((m) => `<tr><td><strong>${esc(medName(m))}</strong></td><td>${esc(instructionText(m, state.lang))}</td></tr>`).join('')}</tbody></table>
      </section>`).join('') : `<p class="question">${esc(t().noRecords)}</p>`}
    <button class="big" data-go="home">${esc(t().home)}</button>`, { back: 'home', title: t().showDoctor }));
});

// ---------- start ----------

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
if (state.signedIn && profile()) { scheduleRealAlarms(); screens.home(); } else screens.signin();

// expose for debugging / automated demo checks
window.medaid = { state, screens, ringAlarm };
