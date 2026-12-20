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
  assert 'A partir de R' in a.inner_text('#grade')
  if w==375:
   a.click('#menu')
   assert a.is_visible('#nav')
   a.keyboard.press('Escape')
   assert not a.is_visible('#nav')
  check()
  a.locator('.sv a').first.click()
  a.wait_for_selector('#service')
  assert a.locator('#service').input_value() in a.url
  check()
  if a.is_disabled('#date'):
   assert 'ainda não possui' in a.inner_text('#times')
  else:
   a.fill('#date',a.get_attribute('#date','max'))
   a.wait_for_function("document.querySelector('#times').textContent.startsWith('Sem horários') || document.querySelector('#times button')")
  a.goto(url+'caixa.html')
  a.wait_for_selector('#login')
  check()
