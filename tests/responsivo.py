"""Validação visual local, sem gravar pedidos ou alterar dados."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

sizes = [(320,568),(360,640),(375,667),(390,844),(414,896),(430,932),(480,800),
         (768,1024),(1024,768),(1280,720),(1366,768),(1440,900),(1600,900),
         (1920,1080),(1920,720),(1600,640),(1366,600),(568,320),(480,741),(1901,911)]
url = os.getenv('DG_URL','http://127.0.0.1:8091/')
out = os.getenv('DG_SHOTS')
errors = []
with sync_playwright() as api:
    browser = api.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page = browser.new_page(ignore_https_errors=os.getenv('DG_TEST_PROXY')=='1', reduced_motion='reduce')
    page.set_default_timeout(12000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda msg: print('Console',msg.text[:95]) if msg.type=='error' else None)
    page.on('response',lambda r:print('HTTP',r.status,r.url.split('?')[0][:90]) if r.status>=400 else None)
    for route in ['', 'agendamento.html','minha-agenda.html','privacidade.html','politica.html','termos.html','cookies.html']:
        page.goto(url+route,wait_until='domcontentloaded')
        if not route:
            page.wait_for_selector('.procedimento',state='attached')
            page.evaluate("document.querySelectorAll('img,iframe').forEach(el=>el.loading='eager')")
            page.wait_for_function('Array.from(document.images).every(i=>i.complete && i.naturalWidth)')
            page.locator('.mapa').scroll_into_view_if_needed()
            page.wait_for_timeout(800)
            page.evaluate('window.scrollTo(0,0)')
        page.evaluate('document.fonts.ready')
        for w,h in sizes:
            page.set_viewport_size(dict(width=w,height=h))
            if page.evaluate('document.documentElement.scrollWidth>innerWidth'):
                errors.append((route,w,'largura'))
            if route:
                continue
            fail = page.evaluate('''() => {
              const bad=[];
              for (const card of document.querySelectorAll("#grade article")){
                if(card.scrollWidth>card.clientWidth+1 || card.clientWidth>card.parentElement.clientWidth) bad.push("procedimento");
              }
              for (const el of document.querySelectorAll(".barra .logo,#nav,.atalho,.hero h1,.hero .btn,#grade,.pessoa,.mapa,.rod,.legal,.bl,#categorias,#navegar,.historia,.mini,.info,.setas")){
                const r=el.getBoundingClientRect();
                if(!r.width) continue;
                if(r.left<-1 || r.right>innerWidth+1 || (el.id!=="grade" && el.scrollWidth>el.clientWidth+2) ||
                   (el.closest(".hero,.barra") && (r.top< -1 || r.bottom>innerHeight+1))) bad.push(el.id||el.className||el.tagName);
              }
              return bad;
            }''')
            if abs(page.locator('#sobre').bounding_box()['y'] - h) > 1:
                errors.append((w,h,'A capa deve ocupar exatamente a primeira tela'))
            scene = page.locator('#sobre').bounding_box()
            photo = page.locator('.retrato img').bounding_box()
            story = page.locator('.historia').bounding_box()
            assert scene['height'] >= h-1 and photo['x'] > 0, (w,h)
            assert photo['x']+photo['width'] < w, (w,h)
            assert (photo['x']+photo['width'] <= story['x'] or
                    photo['y']+photo['height'] <= story['y']), (w,h)
            assert page.locator('.retrato').evaluate("e=>getComputedStyle(e).opacity==='1'")
            bottle = page.locator('.studio').bounding_box()
            if bottle['y'] < 0 or bottle['y']+bottle['height']>h:
                errors.append((w,h,'frasco'))
            if fail: errors.append((w,h,fail))
            print(w,h,round(page.locator('.hero').bounding_box()['height']),fail,flush=True)
            if out:
                page.screenshot(path=Path(out)/f'{w}x{h}.jpg',quality=86)
                if w in (390,1440):
                    page.screenshot(path=Path(out)/f'tudo-{w}.jpg',full_page=True,quality=82)
        if route:
            continue

        for w in [390,1440]:
            page.set_viewport_size(dict(width=w,height=850))
            for section,track in [('cartela','l1'),('avaliacoes','trilho')]:
                page.locator('#'+section+' .setas button').last.click()
                page.wait_for_timeout(350)
                assert page.locator('#'+track).evaluate('e=>e.scrollLeft')>0, (w,section)
                page.locator('#'+section+' .setas button').first.click()
        page.locator('#categorias button').last.click()
        assert 0<page.locator('.procedimento:visible').count()<12
        page.locator('#categorias button').first.click()
        assert page.locator('.procedimento:visible').count()==12
        page.evaluate('window.scrollTo(0,0)')
        page.emulate_media(reduced_motion='no-preference')
        page.wait_for_timeout(150)
        assert page.locator('.polish').evaluate('e=>e.getAnimations().map(a=>a.animationName)')==['chegada','flutuar']
        page.wait_for_timeout(1400)
        start=page.locator('.polish').bounding_box()
        page.wait_for_timeout(2200)
        end=page.locator('.polish').bounding_box()
        assert start['y']-end['y']>7
        page.evaluate('window.scrollTo(0,document.body.scrollHeight)')
        page.wait_for_selector('.studio.pausa',state='attached')
        page.emulate_media(reduced_motion='reduce')
        page.emulate_media(reduced_motion='no-preference')
        page.evaluate("scrollTo({top:document.querySelector('#cartela').offsetTop,behavior:'instant'})")
        page.mouse.move(0,0)
        page.wait_for_selector('.cartela.visivel')
        def offsets():
            return page.evaluate("""[...document.querySelectorAll('.linha')].map(
                el=>el.firstElementChild.getBoundingClientRect().left)""")
        page.wait_for_timeout(250)
        x1,x2=offsets()
        page.wait_for_timeout(500)
        y1,y2=offsets()
        assert y1<x1 and y2>x2
        page.locator('.pausar').click()
        page.wait_for_timeout(100)
        paused=offsets()
        page.wait_for_timeout(300)
        assert offsets()==paused
        # Verifica o progresso real da animação e sua reversão, não só a regra CSS.
        for w,h in [(1440,900),(390,844)]:
            page.set_viewport_size(dict(width=w,height=h))
            page.emulate_media(reduced_motion='no-preference')
            for fraction in [0,.25,1,.25]:
                page.evaluate("v=>scrollTo({top:v*innerHeight,behavior:'instant'})",fraction)
                page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
                values = page.evaluate("""['.retrato','#autora em','.historia p+p'].map(
                    s=>Number(getComputedStyle(document.querySelector(s)).opacity))""")
                if fraction==.25:
                    assert 0<values[0]<1 and values[1:]==[0,0], (w,values)
                else:
                    assert values==[fraction]*3, (w,values)
    browser.close()
assert not errors,errors
print('Responsividade OK')
