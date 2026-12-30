# Page breaks in Safari's engine, with long paragraphs: every size, justified or
# not, every typeface. No line in a gap, no page left more than 3 lines short.
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wk import start, wait, aw
d = start(1180, 900); ok=True
AUD='''const gaps=[...document.querySelectorAll('#beno-gaps div')].map(d=>d.getBoundingClientRect());const r=document.createRange();const all=[];let bad=0,most=0;
for(const p of document.querySelectorAll('.chapter-body > p')){r.selectNodeContents(p);for(const x of r.getClientRects())if(x.width){all.push(x);for(const g of gaps)if(x.bottom>g.top-60&&x.top<g.bottom+40)bad++;}}
for(const g of gaps){let l=0;for(const x of all)if(x.bottom<g.top)l=Math.max(l,x.bottom);most=Math.max(most,g.top-90-l);}
const p=document.querySelectorAll('.chapter-body > p')[1],cs=getComputedStyle(p);return {gaps:gaps.length,bad,emptyLines:+(most/parseFloat(cs.lineHeight)).toFixed(1),lh:cs.lineHeight}'''
try:
    d.get('http://localhost:8123/beno/'); assert wait(d,"window.benoBreaks && typeof library!=='undefined' && library && library.shelves")
    bid=aw(d,'''localStorage.setItem('beno-tip-hidden','1'); library.firstRunDone=true; const b=await neo.createBook({title:'Long',author:'Ada Example'});
      const w='the lantern field was dark and every wick had gone out before the rain came over the hill to find her waiting <i>there</i>'.split(' ');let q=5;const rnd=n=>(q=q*16807%2147483647)%n;
      let h='';for(let i=0;i<40;i++){let t='She';const n=[120,340,60,520,210,15][i%6]+rnd(60);for(let k=0;k<n;k++)t+=' '+w[rnd(w.length)];h+='<p>'+t+'.</p>';}
      await neo.writeChapter(b.id,'ch-1',h);const m=await neo.readBookMeta(b.id);m.chapterOrder=['ch-1'];await neo.writeBookMeta(b.id,m);library.shelves[0].bookIds.push(b.id);await neo.writeLibrary(library);return b.id;''')
    d.refresh(); assert wait(d,"typeof openBook==='function' && typeof library!=='undefined' && library && library.shelves")
    d.execute_script('openBook(arguments[0])',bid); time.sleep(1.5); d.execute_script('benoBreaks.set(true)')
    for z in [0.8,1,1.1,1.25,1.37,1.5]:
        d.execute_script('rememberZoom(pageZoomKey(),arguments[0]);applyPageZoom()',z); time.sleep(.7)
        for just in [False,True]:
            d.execute_script('benoEditing.setJustify(arguments[0])',just); time.sleep(.4)
            a=d.execute_script(AUD); good=a['bad']==0 and a['emptyLines']<3 and a['gaps']>5; ok=ok and good
            print('✓' if good else '✗',z,'justified' if just else 'ragged',a)
    d.execute_script('rememberZoom(pageZoomKey(),1);applyPageZoom()')
    fonts = d.execute_script('''return [...document.querySelectorAll('#pocket-menu-sheet button')].length''')
    d.execute_script("document.getElementById('pocket-more').click()"); time.sleep(.5)
    msgs = d.execute_script('''return [...new Set([...document.querySelectorAll('#pocket-menu-sheet button[data-msg]')].map(b=>b.dataset.msg).filter(m=>/font/i.test(m)&&!/size|zoom|cap/i.test(m)))]''')
    d.execute_script("document.getElementById('pocket-more').click()")
    for m in msgs:
        d.execute_script('pocketMenu(JSON.parse(arguments[0]))', m); time.sleep(1.2)
        a = d.execute_script(AUD); good = a['bad'] == 0 and a['emptyLines'] < 3 and a['gaps'] > 5; ok = ok and good
        print('✓' if good else '✗', m[:70], a, d.execute_script("return getComputedStyle(document.querySelector('.chapter-body')).fontFamily")[:30])
    ok = ok and len(msgs) > 3
    print('all passed' if ok else 'FAILED')
finally: d.quit()
