from playwright.sync_api import sync_playwright
import os
url=os.getenv('DG_URL','http://127.0.0.1:8091/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w in [375,1366]:
  a=b.new_page(ignore_https_errors=os.getenv('DG_TEST_PROXY')=='1',viewport={'width':w,'height':820})
  a.set_default_timeout(12000)
  errors=[]
  a.on('pageerror',lambda e:errors.append(str(e)))
  a.on('requestfailed',lambda r: print(r.url.split('?')[0][:65],r.failure) if 'supabase' in r.url else None)
  def check():
   print(w,a.title(),a.evaluate('document.documentElement.scrollWidth'),errors,flush=True)
   assert not errors and a.evaluate('document.documentElement.scrollWidth')<=w
  a.goto(url,wait_until='domcontentloaded')
  a.wait_for_selector('.sv',state='attached')
  assert a.locator('.pessoa').count()>0
  assert a.locator('.sv').count()==12
  assert 'R$' not in a.inner_text('body')
  a.screenshot(path='/tmp/home'+str(w)+'.png')
  if w==375:
   a.click('#menu')
   assert a.is_visible('#nav')
   a.keyboard.press('Escape')
   assert not a.is_visible('#nav')
  assert 'DIONÉSIA GUARINO' in a.inner_text('.logo')
  assert a.evaluate('''[...document.links].every(link => !link.hash || document.getElementById(link.hash.slice(1)))''')
  assert a.eval_on_selector('#fan','e=>e.children.length')>0
  assert a.evaluate('''[...document.querySelectorAll("#fan a")].every(link =>
    [...document.querySelectorAll(".sv a")].some(item=>item.href===link.href))''')
  a.emulate_media(reduced_motion="reduce")
  assert a.eval_on_selector('.polish','e=>getComputedStyle(e).animationName')=='none'
  assert a.locator('.solicitar[href="agendamento.html"]').count()==2
  a.click('.produto')
  for shade in ['rose','nude','vinho']:
   a.click('[data-cor="'+shade+'"]')
   a.eval_on_selector('.polish','e=>e.decode()')
   assert a.locator('.polish').get_attribute('src')=='assets/frasco-'+shade+'.webp'
  a.keyboard.press('Escape')
  assert not a.is_visible('#tons')
  a.locator('.hero .solicitar').click()
  a.wait_for_selector('#service')
  assert a.url.endswith('/agendamento.html')
  assert not a.locator('#chave').count()
  assert a.inner_text('#step')=='Etapa 1 de 5'
  a.goto(url,wait_until='domcontentloaded')
  a.wait_for_selector('.sv',state='attached')
  a.click('#t1')
  assert a.locator('#val li').count()==12
  a.keyboard.press('ArrowLeft')
  assert a.is_visible('#grade')
  check()
  a.locator('.sv a').first.click()
  a.wait_for_selector('#service')
  assert a.locator('#service').input_value() in a.url
  check()
  assert 'R$' not in a.inner_text('body')
  if a.is_disabled('#go'):assert 'ainda não possui' in a.inner_text('#empty')
  a.screenshot(path='/tmp/book'+str(w)+'.png')
  for page in ['termos','politica','privacidade']:
   a.goto(url+page+'.html',wait_until='domcontentloaded')
   assert a.locator('article h1').count()==1
   check()
  a.goto(os.getenv('ADM_URL','http://127.0.0.1:8092/'))
  a.wait_for_selector('#login')
  check()
  with a.expect_request('**/auth/v1/authorize?*') as req:
   a.click('#login')
  from urllib.parse import urlparse,parse_qs
  assert parse_qs(urlparse(req.value.url).query)['redirect_to']==[os.getenv('ADM_URL','http://127.0.0.1:8092/')]
  a.close()
