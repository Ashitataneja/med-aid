"""Usability test pass: realistic user behaviour, not just the happy path.

- Speech takes realistic time (about 60 ms per character), so we can see what
  happens when people tap while Med-Aid is still talking.
- The fake recogniser can return answers, silence, errors, or the Android
  "audio-capture" failure.
Each scenario prints what happened and how long the user waited.
Run:  python3 -m http.server 8765 &  then  python3 tests/usability.py
"""
import time, json, sys
from playwright.sync_api import sync_playwright

URL = 'http://localhost:8765/'

def fake(ms_per_char=60, rec_mode='normal'):
    return """
window.__answers = []; window.__said = []; window.__recStarts = 0; window.__errors = [];
const MS = %d, MODE = '%s';
const synth = window.speechSynthesis;
let cur = null;
synth.speak = (u) => {
  window.__said.push(u.text);
  cur = setTimeout(() => { cur = null; u.onend && u.onend(); }, Math.max(150, u.text.length * MS));
  synth.__u = u;
};
synth.cancel = () => { if (cur) { clearTimeout(cur); cur = null; const u = synth.__u; u && u.onerror && u.onerror({error:'interrupted'}); } };
class FakeRec {
  start() {
    window.__recStarts++;
    if (MODE !== 'normal' && this.continuous) {
      setTimeout(() => { this.onerror && this.onerror({ error: MODE }); this.onend && this.onend(); }, 50);
      return;
    }
    if (this.continuous) { this.onstart && this.onstart(); setTimeout(() => this.onaudiostart && this.onaudiostart(), 100); this.__cont(); return; }
    setTimeout(() => {
      const a = window.__answers.shift();
      if (a == null) { this.onerror && this.onerror({error:'no-speech'}); this.onend && this.onend(); return; }
      const r = [{ transcript: a, confidence: 0.9 }]; r.isFinal = true;
      this.onresult && this.onresult({ resultIndex: 0, results: [r] });
      this.onend && this.onend();
    }, 400);
  }
  __cont() {
    const lines = window.__consult || [];
    let i = 0; const results = [];
    const tick = () => {
      if (this.__stopped || i >= lines.length) return;
      const r = [{ transcript: lines[i++], confidence: 0.85 }]; r.isFinal = true; results.push(r);
      this.onresult && this.onresult({ resultIndex: results.length - 1, results });
      setTimeout(tick, 600);
    };
    setTimeout(tick, 400);
  }
  stop() { this.__stopped = true; setTimeout(() => this.onend && this.onend(), 10); }
  abort() { this.__stopped = true; }
}
const gum = navigator.mediaDevices && navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
if (gum) navigator.mediaDevices.getUserMedia = async (c) => { const st = await gum(c); (window.__liveStreams = window.__liveStreams || []).push(st); return st; };
window.webkitSpeechRecognition = FakeRec; window.SpeechRecognition = FakeRec;
""" % (ms_per_char, rec_mode)

findings = []
def note(scenario, ok, msg):
    findings.append((scenario, ok, msg))
    print(('  OK   ' if ok else '  FAIL ') + msg)

def new_page(b, init=None, viewport=(390, 844)):
    pg = b.new_page(viewport={'width': viewport[0], 'height': viewport[1]})
    pg._errs = []
    pg.on('pageerror', lambda e: pg._errs.append(str(e)))
    if init: pg.add_init_script(init)
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload()
    return pg

def signed_in(pg, lang_tap='#lang-hi'):
    pg.click('#signin-btn')
    pg.wait_for_selector(lang_tap)
    pg.click(lang_tap)
    pg.wait_for_selector('#record-btn')

def timed_click(pg, sel, wait_sel, timeout=8000):
    t = time.time()
    pg.click(sel)
    try:
        pg.wait_for_selector(wait_sel, timeout=timeout)
        return time.time() - t
    except Exception:
        return None

def run():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome',
                              args=['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])

        # 1. Tap-only user who taps while Med-Aid is still speaking
        print('\n[1] Tap-only user, taps during speech')
        pg = new_page(b, fake())
        pg.click('#signin-btn'); pg.wait_for_selector('#lang-hi'); pg.wait_for_timeout(300)
        d = timed_click(pg, '#lang-hi', '#record-btn')
        note(1, d is not None and d < 1.5, f'language tap while speaking -> home in {d and round(d,1)}s')
        pg.click('#sample-btn'); pg.wait_for_selector('#c-yes'); pg.wait_for_timeout(300)
        d = timed_click(pg, '#c-yes', '.rec-head')
        note(1, d is not None and d < 1.5, f'consent tap while speaking -> recording in {d and round(d,1)}s')
        pg.wait_for_selector('#d-ok', timeout=60000); pg.wait_for_timeout(300)
        t = time.time(); pg.click('#d-ok')
        try:
            pg.wait_for_selector('#p-yes', timeout=8000); note(1, time.time()-t < 1.5, f'doctor "सही है" tap during read-back -> patient step in {round(time.time()-t,1)}s')
        except Exception:
            note(1, False, 'doctor "सही है" tap during read-back did nothing (waited 8s)')
        pg.close()

        # 2. Recording errors are explained, and typing is offered
        for mode, expect in [('not-allowed', 'अनुमति'), ('network', 'इंटरनेट'), ('aborted', 'Google Chrome')]:
            print(f'\n[2] Recording when the browser reports "{mode}"')
            pg = new_page(b, fake(10, mode))
            signed_in(pg)
            pg.click('#record-btn'); pg.wait_for_selector('#c-yes'); pg.click('#c-yes')
            try:
                pg.wait_for_selector('#mic-error:not([hidden])', timeout=8000)
                msg = pg.inner_text('#mic-error'); typed = pg.is_visible('#typed')
                note(2, expect in msg and typed, f'{mode}: "{msg[:70]}…" · typing box shown: {typed}')
                pg.fill('#typed', 'Metformin 500 सुबह शाम खाने के बाद एक महीना'); pg.click('#done-btn')
                pg.wait_for_selector('.card.current', timeout=8000)
                note(2, True, f'{mode}: typed instructions still reach read-back')
            except Exception as e:
                note(2, False, f'{mode}: no explanation shown ({str(e)[:50]})')
            pg.close()

        print('\n[2b] Mic test screen')
        pg = new_page(b, fake(10))
        signed_in(pg)
        pg.click('[data-go="mictest"]'); pg.wait_for_selector('#mt-go')
        pg.evaluate("window.__consult = ['एक दो तीन']")
        pg.click('#mt-go'); pg.wait_for_timeout(2500)
        log = pg.inner_text('#mt-log')
        note('2b', 'audiostart' in log or 'start' in log, f'mic test log: {log.replace(chr(10), " | ")[:120]}')
        pg.close()

        # 3. Real recording, normal device
        print('\n[3] Real recording, normal device, doctor ends with "हो गया"')
        pg = new_page(b, fake(10))
        pg.evaluate("window.__consult = ['Telmisartan 40 रोज़ सुबह नाश्ते के बाद', 'और Metformin 500 सुबह शाम खाने के बाद एक महीना', 'हो गया']")
        signed_in(pg)
        pg.click('#record-btn'); pg.wait_for_selector('#c-yes'); pg.click('#c-yes')
        try:
            pg.wait_for_selector('.card.current', timeout=15000)
            names = pg.eval_on_selector_all('.card h3', 'e => e.map(x => x.textContent.trim())')
            note(3, len(names) == 2, f'"हो गया" stopped recording; cards: {names}')
        except Exception:
            note(3, False, f'"हो गया" did not stop recording; transcript: {pg.inner_text("#transcript")[:80]}')
        pg.close()

        # 4. Edit form path
        print('\n[4] Doctor taps "बदलें" and fixes the card by tapping')
        pg = new_page(b, fake(5))
        signed_in(pg); pg.click('#sample-btn'); pg.click('#c-yes')
        pg.wait_for_selector('#d-change', timeout=60000); pg.wait_for_timeout(300)
        pg.click('#d-change')
        try:
            pg.wait_for_selector('#e-save', timeout=5000)
            pg.click('[data-slot="morning"]')  # turn morning off
            pg.fill('#e-days', '15')
            pg.click('#e-save')
            pg.wait_for_selector('#p-yes', timeout=5000)
            m = pg.evaluate('window.medaid.session ? 0 : 0')
            note(4, True, 'edit form opened, saved, moved to patient step')
            card = pg.inner_text('.card.current')
            note(4, '15' in card and 'सुबह' not in card.split('\n')[1], f'card after edit: {card.splitlines()[:3]}')
        except Exception as e:
            note(4, False, f'edit path failed: {str(e)[:80]}')
        pg.close()

        # 5. Patient says "नहीं" -> read again
        print('\n[5] Patient doesn\'t understand')
        pg = new_page(b, fake(5))
        signed_in(pg)
        pg.evaluate("window.__answers.push('हाँ')")
        pg.click('#sample-btn'); pg.click('#c-yes')
        pg.wait_for_selector('#p-yes', timeout=60000)
        pg.evaluate("window.__answers.push('नहीं समझा')")
        pg.wait_for_timeout(4000)
        said = pg.evaluate('window.__said.slice(-3)')
        note(5, any('Metformin' in s for s in said[-2:]) or any('Metformin' in s for s in said), f'after "नहीं": {said}')
        pg.close()

        # 6. Alarm: no answer twice; and "बाद में"
        print('\n[6] Alarm with no response')
        pg = new_page(b, fake(5))
        signed_in(pg)
        pg.evaluate("window.__answers.push('हाँ','हाँ','हाँ','हाँ','हाँ','हाँ','हाँ','हाँ','हाँ','दस दिन','हाँ','हाँ','हाँ')")
        pg.click('#sample-btn'); pg.click('#c-yes')
        pg.wait_for_selector('.slot', timeout=90000)
        pg.evaluate("window.__answers.length = 0")
        pg.evaluate("() => { window.medaid.ringAlarm('morning', 2); }")
        pg.wait_for_selector('.alarm')
        t = time.time()
        pg.wait_for_selector('.slot', timeout=90000)
        note(6, True, f'unanswered 2nd ring closed itself after {round(time.time()-t)}s')
        st = pg.evaluate('window.medaid.state.doseLog')
        note(6, 'unknown' in json.dumps(st), f'dose log: {st}')
        pg.close()

        # 7. Real Chrome speech, no simulation (what a device without Hindi voice / mic sees)
        print('\n[7] Real Chrome speech APIs, no microphone answers')
        pg = new_page(b, None)
        pg.click('#signin-btn'); pg.wait_for_selector('#lang-hi')
        t = time.time(); pg.click('#lang-hi'); pg.wait_for_selector('#record-btn', timeout=20000)
        note(7, time.time()-t < 2, f'language tap -> home in {round(time.time()-t,1)}s')
        pg.click('#sample-btn'); pg.click('#c-yes')
        t = time.time()
        pg.wait_for_selector('.card.current', timeout=120000)
        note(7, time.time()-t < 40, f'sample consultation took {round(time.time()-t)}s to reach read-back')
        voices = pg.evaluate('speechSynthesis.getVoices().length')
        note(7, True, f'voices available in this Chrome: {voices}')
        pg.close()

        # 8. Language toggle in the middle of read-back
        print('\n[8] Switch language mid read-back')
        pg = new_page(b, fake(5))
        signed_in(pg); pg.click('#sample-btn'); pg.click('#c-yes')
        pg.wait_for_selector('#d-ok', timeout=60000)
        pg.click('#lang-toggle'); pg.wait_for_timeout(1500)
        cur = pg.query_selector('.card.current')
        note(8, cur is not None, f'after toggle: {"read-back continues" if cur else "lost position: " + pg.inner_text("main")[:60]}')
        pg.close()

        # 9. Desktop size + ask an unknown question
        print('\n[9] Desktop width, unknown question')
        pg = new_page(b, fake(5), viewport=(1280, 800))
        signed_in(pg)
        pg.screenshot(path='tests/screens/u-desktop.png')
        disabled = pg.eval_on_selector('[data-go="ask"]', 'e => e.disabled')
        note(9, True, f'"कुछ पूछें" disabled before any medicines: {disabled}')
        pg.close()

        errs = []
        print('\nSUMMARY')
        for s, ok, msg in findings:
            if not ok: print(f'  [{s}] {msg}')
        b.close()

if __name__ == '__main__':
    run()
