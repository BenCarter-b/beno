import sys; sys.path.insert(0, '/home/claude/wk')
from wk import *
from tap import FIND, SEL, tap_at, click_at
from selenium.webdriver.common.action_chains import ActionChains
d = start(1366, 1000)
ok = True
try:
    setup(d)
    d.execute_script("window.benoPages.set(arguments[0])", sys.argv[1] if len(sys.argv) > 1 else 'one')
    time.sleep(1.8)
    print('layout:', d.execute_script('''let out = 0, n = 0; for (const b of document.querySelectorAll('#chapters .chapter-body')) { const box = b.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(b);
      for (const x of r.getClientRects()) { if (x.width < 6) continue; n++; if (x.left < box.left - 3 || x.left > box.right - 3 || x.top < box.top - 3 || x.bottom > box.bottom + 3) out++; } } return { lines: n, outside: out, pages: document.getElementById('beno-pgnums').dataset.pages };'''))
    sc = 'document.getElementById("paper-scroll")'
    plan = [('page 1', 0, 'lantern'), ('page 1 again', 0, 'harbour'), ('page 1 again', 0, 'marsh'), ('3 pages on', 3, 'bell'), ('back to page 1', 0, 'lantern'), ('8 pages on', 8, 'harbour')]
    for i, (label, pg, word) in enumerate(plan):
        d.execute_script(sc + '.scrollLeft = arguments[0] * 630 * 0.96', pg)
        time.sleep(0.5)
        spot = d.execute_script(FIND, word, 40)
        if not spot: print(label, ': no', word, 'on screen'); continue
        tap_at(d, spot['x'], spot['y'])
        time.sleep(0.5)
        at = d.execute_script(SEL)
        ActionChains(d).send_keys(str(i)).perform()
        time.sleep(0.4)
        after = d.execute_script(SEL)
        good = bool(at and word[2:3] in at['around'] and str(i) in after['around'])
        ok &= good
        print(('  ✓ ' if good else '  ✗ ') + f"{label}: tap “{word}” → cursor at {at['around']!r}, typed '{i}' → {after['around']!r}")
    d.save_screenshot('/home/claude/wk/taps.png')
finally:
    d.quit()
print('ALL GOOD' if ok else 'SOMETHING FAILED')
