# BENO in WebKit (Safari's engine) via WebKitGTK's WebDriver.
import sys, time, json
from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service

def start(w=1180, h=860):
    o = Options()
    o.binary_location = '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser'
    o.add_argument('--automation')
    d = webdriver.WebKitGTK(options=o, service=Service(executable_path='/usr/bin/WebKitWebDriver'))
    d.set_window_size(w, h)
    return d

def wait(d, js, timeout=20):
    t = time.time()
    while time.time() - t < timeout:
        try:
            if d.execute_script('return !!(' + js + ')'): return True
        except Exception: pass
        time.sleep(0.2)
    return False

def aw(d, body):
    return d.execute_async_script('const done = arguments[arguments.length - 1]; (async () => {' + body + '})().then(done, (e) => done({error: String(e && e.stack || e)}));')

P = ['The salt road ran north from the harbour, past the drowned church and the long wall that nobody remembered building.',
     'Mara had walked it every winter since she was nine, and every winter it was shorter, as though the marsh were eating it from both ends.',
     'She set the lantern on the table and peeled off her gloves, one finger at a time, the way her mother used to.',
     'Somewhere beyond the reeds a bell was ringing, slow and irregular, as if whoever pulled the rope had forgotten what a bell was for.']
def text(n):
    return ''.join('<p>' + ' '.join(P[(i + k) % 4] for k in range(3)) + '</p>' for i in range(n))

def setup(d, url='http://localhost:8123/beno/'):
    d.get(url)
    assert wait(d, 'window.neo && window.benoEditing'), 'BENO did not load'
    bid = aw(d, '''
      localStorage.setItem('beno-tip-hidden', '1');
      const lib = await window.neo.readLibrary(); lib.firstRunDone = true; lib.authorName = 'Rowan Benjamin';
      const b = await window.neo.createBook({ title: 'The Salt Road', author: 'Rowan Benjamin' });
      await window.neo.writeChapter(b.id, 'ch-1', %s);
      await window.neo.writeChapter(b.id, 'ch-2', %s);
      const m = await window.neo.readBookMeta(b.id); m.chapterOrder = ['ch-1', 'ch-2']; await window.neo.writeBookMeta(b.id, m);
      lib.shelves[0].bookIds.push(b.id); await window.neo.writeLibrary(lib); return b.id;''' % (json.dumps(text(30)), json.dumps(text(20))))
    d.refresh()
    assert wait(d, "typeof openBook === 'function' && typeof library !== 'undefined' && library")
    d.execute_script('openBook(arguments[0])', bid)
    assert wait(d, "!document.getElementById('editor-view').hidden")
    time.sleep(0.8)
    return bid
