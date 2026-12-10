import sys; sys.path.insert(0, '/home/claude/wk')
from wk import *
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.actions.action_builder import ActionBuilder
from selenium.webdriver.common.actions.pointer_input import PointerInput
from selenium.webdriver.common.actions import interaction

FIND = '''
  const want = arguments[0], minX = arguments[1];
  const sc = document.getElementById('paper-scroll'); const scBox = sc.getBoundingClientRect();
  for (const p of document.querySelectorAll('#chapters .chapter-body p')) {
    const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    for (let tn = w.nextNode(); tn; tn = w.nextNode()) {
      let m; const re = new RegExp('\\\\b' + want + '\\\\b', 'g');
      while ((m = re.exec(tn.data))) {
        const r = document.createRange(); r.setStart(tn, m.index + 2); r.setEnd(tn, m.index + 3);
        const b = r.getBoundingClientRect();
        if (b.left > scBox.left + minX && b.right < scBox.right - 30 && b.top > scBox.top + 10 && b.bottom < scBox.bottom - 10)
          return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2), page: Math.floor((b.left - scBox.left + sc.scrollLeft) / 600) };
      }
    }
  }
  return null;'''
SEL = '''const s = getSelection(); if (!s.anchorNode) return null;
  const t = s.anchorNode.nodeType === 3 ? s.anchorNode.data : s.anchorNode.textContent;
  return { around: t.slice(Math.max(0, s.anchorOffset - 6), s.anchorOffset + 6), node: s.anchorNode.nodeName, focused: document.activeElement && (document.activeElement.className || document.activeElement.id), scrollLeft: Math.round(document.getElementById('paper-scroll').scrollLeft) };'''

def click_at(d, x, y):
    # a pointer click at viewport coordinates
    ab = ActionBuilder(d, mouse=PointerInput(interaction.POINTER_MOUSE, 'mouse'))
    ab.pointer_action.move_to_location(x, y).click()
    ab.perform()

def tap_at(d, x, y):
    ab = ActionBuilder(d, mouse=PointerInput(interaction.POINTER_TOUCH, 'finger'))
    ab.pointer_action.move_to_location(x, y).pointer_down().pointer_up()
    ab.perform()

if __name__ == "__main__":
  d = start()
  try:
      setup(d)
      d.execute_script("window.benoPages.set('one')")
      time.sleep(1.5)
      how = sys.argv[1] if len(sys.argv) > 1 else 'mouse'
      act = tap_at if how == 'touch' else click_at
      for label, scroll in [('page 1', 0), ('5 pages in', 4)]:
          d.execute_script('const sc = document.getElementById("paper-scroll"); sc.scrollLeft = arguments[0] * (sc.scrollWidth / 13);', scroll)
          time.sleep(0.6)
          spot = d.execute_script(FIND, 'lantern', 40)
          print(label, 'target', spot)
          if not spot: continue
          try:
              act(d, spot['x'], spot['y'])
          except Exception as e:
              print('  action failed:', str(e).split('\n')[0]); continue
          time.sleep(0.6)
          print('  after', how, ':', d.execute_script(SEL))
          try:
              ActionChains(d).send_keys('X').perform()
          except Exception as e:
              print('  typing failed:', str(e).split('\n')[0])
          time.sleep(0.5)
          print('  after typing:', d.execute_script(SEL))
          d.save_screenshot('/home/claude/wk/w-%s-%s.png' % (how, label.replace(' ', '')))
  finally:
      d.quit()
