"""End-to-end check of the full voice flow in headless Chrome.

Speech is simulated: text-to-speech finishes instantly and the speech
recogniser returns scripted answers, so the whole flow can run unattended.
Run:  python3 -m http.server 8765 &  then  python3 tests/e2e.py
"""
import sys
from playwright.sync_api import sync_playwright

URL = 'http://localhost:8765/'

FAKE_SPEECH = """
window.__answers = [];
window.__heardLog = [];
window.speechSynthesis.speak = (u) => { window.__heardLog.push(u.text); setTimeout(() => u.onend && u.onend(), 30); };
window.speechSynthesis.cancel = () => {};
class FakeRec {
  start() {
    setTimeout(() => {
      const a = window.__answers.shift();
      if (a == null) { this.onend && this.onend(); return; }
      const res = [{ transcript: a, confidence: 0.9 }]; res.isFinal = true;
      const results = [res];
      this.onresult && this.onresult({ resultIndex: 0, results });
      this.onend && this.onend();
    }, 120);
  }
  stop() {} abort() {}
}
window.webkitSpeechRecognition = FakeRec;
window.SpeechRecognition = FakeRec;
"""

def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        page = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script(FAKE_SPEECH)
        page.goto(URL)
        page.evaluate('localStorage.clear()')
        page.reload()
        shot = lambda name: page.screenshot(path=f'tests/screens/{name}.png')

        shot('01-signin')
        page.evaluate("window.__answers.push('हाँ')")          # language: Hindi
        page.click('#signin-btn')
        page.wait_for_selector('#record-btn')
        shot('02-home')

        answers = [
            'हाँ',                       # consent
            'नहीं, सिर्फ़ रात को',          # Metformin: doctor corrects by voice
            'हाँ', 'हाँ',                 # Metformin: doctor ok, patient yes
            'हाँ', 'हाँ',                 # Amlodipine
            'हाँ', 'हाँ',                 # Paracetamol
        ]
        page.evaluate('a => window.__answers.push(...a)', answers)
        page.click('#sample-btn')
        page.wait_for_selector('.card.current', timeout=30000)
        shot('03-readback')
        # answers run out here, so the flow waits at the unclear name
        page.wait_for_selector('.card.flag.current #n-yes', timeout=30000)
        page.wait_for_timeout(600)
        shot('04-unclear-name')
        page.evaluate('a => window.__answers.push(...a)', [
            'दस दिन',                    # duration asked → ten days
            'हाँ', 'हाँ',                 # Pantoprazole doctor + patient
            'हाँ',                       # save to ABHA
        ])
        page.click('#n-yes')               # voice timed out, so the doctor taps "yes, that name"
        page.wait_for_selector('.slot', timeout=30000)
        shot('05-schedule')

        state = page.evaluate('window.medaid.state')
        meds = {m['name']: m for m in state['meds']}
        assert list(meds) == ['Metformin', 'Amlodipine', 'Paracetamol', 'Pantoprazole'], list(meds)
        assert meds['Metformin']['times'] == ['night'], meds['Metformin']['times']
        assert meds['Pantoprazole']['durationDays'] == 10
        assert all(m['doctorConfirmed'] and m['patientConfirmed'] for m in state['meds'])

        # alarm: patient says "le li"
        page.evaluate("() => { window.medaid.ringAlarm('morning', 1); }")
        page.wait_for_selector('.alarm')
        page.wait_for_timeout(400)
        shot('06-alarm')
        page.evaluate("window.__answers.push(null, 'ले ली')")
        page.wait_for_selector('.slot', timeout=20000)
        state = page.evaluate('window.medaid.state')
        assert any(v == 'taken' for v in state['doseLog'].values()), state['doseLog']

        # question: what am I taking for sugar?
        page.click('[data-go="ask"]')
        page.fill('#ask-text', 'मैं शुगर के लिए क्या ले रहा हूँ?')
        page.press('#ask-text', 'Enter')
        page.wait_for_timeout(300)
        said = page.evaluate('window.__heardLog[window.__heardLog.length - 1]')
        assert 'Metformin' in said, said
        shot('07-ask')

        page.click('.back')
        page.click('[data-go="records"]')
        page.wait_for_selector('.rx')
        shot('08-abha-record')

        print('Spoken lines (sample):')
        for line in page.evaluate('window.__heardLog')[:14]:
            print('  ', line)
        print('page errors:', errors or 'none')
        b.close()
        if errors:
            sys.exit(1)
        print('E2E OK')

if __name__ == '__main__':
    main()
