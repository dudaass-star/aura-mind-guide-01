import asyncio,json,re
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
ROOT=Path('/tmp/browser/annual-errors')
ROOT.mkdir(parents=True,exist_ok=True)
expect.set_options(timeout=15000)
UID='d2d4526a-0094-4e26-a435-429ed074b102'
OID='00000000-0000-4000-8000-000000000002'
profile={'id':'00000000-0000-4000-8000-000000000003','user_id':UID,'name':'Pessoa fictícia','status':'active','plan':'essencial','billing_cycle':'monthly','card_gateway':'woovi','plan_tier':None,'plan_expires_at':'2026-12-31T16:00:00Z','created_at':'2026-09-01T16:00:00Z','journeys_completed':0,'current_episode':0,'sessions_used_this_month':0,'messages_used_this_month':0}
async def main():
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(headless=True)
  context=await signed_in_context(browser,viewport={'width':1280,'height':1800})
  attempted=[]; errors=[]; actions=[]; dismissed=False
  notice='Já existe uma autorização válida para outra escolha. Aguarde a expiração antes de gerar uma nova.'
  async def intercept(route):
   nonlocal dismissed
   req=route.request; u=urlparse(req.url);data=[]; headers={'content-range':'0-0/0'}
   if '/functions/v1/' in u.path:
    name=u.path.split('/functions/v1/')[1];body=json.loads(req.post_data or '{}')
    if name=='annual-upgrade':
     actions.append(body)
     if body.get('action')=='dismiss':dismissed=True;data={'dismissed':True}
     elif body.get('action')=='view':data={'ok':True}
     else:data={'eligible':not dismissed,'plan':profile['plan'],'offer':None if dismissed else {'id':OID,'plan':profile['plan'],'expires_at':'2026-12-13T19:30:00Z'}}
    elif name=='link-portal-account':data={'linked':True}
    elif name=='today-direction':data={'heroSignals':{},'items':[]}
    elif name=='change-subscription-plan':
     attempted.append(name);data={'error':notice}
     await route.fulfill(status=409 if 'expiração' in notice else 502,content_type='application/json',body=json.dumps(data));return
    else:data={'result':None,'messages':[],'items':[]}
   elif '/rest/v1/rpc/' in u.path:
    data=False if u.path.endswith('/has_role') else None
   elif '/rest/v1/' in u.path:
    table=u.path.split('/rest/v1/')[1]
    if req.method not in ['GET','HEAD','OPTIONS']:attempted.append('intercepted_write:'+table)
    if table=='profiles':data=[profile]
   else:return await route.continue_()
   await route.fulfill(status=200,content_type='application/json',body=json.dumps(data),headers=headers)
  await context.route('**/rest/v1/**',intercept);await context.route('**/functions/v1/**',intercept)
  await context.route_web_socket(re.compile(r'.*/realtime/v1/.*'),lambda ws:ws.close())
  page=await context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda m:m.type=='error' and print('CONSOLE:',m.text))
  try:
   await page.goto('http://localhost:8080/meu-espaco',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='Seu espaço',exact=True)).to_be_visible()
   home=page.get_by_role('region',name='Plano Anual',exact=True)
   await expect(home).to_be_visible();await expect(home).to_contain_text('67% de desconto');await expect(home).to_contain_text('118,80');await expect(home).to_contain_text('240,00')
   for width in [1280,393]:
    await page.set_viewport_size({'width':width,'height':1800 if width==1280 else 852})
    await home.get_by_role('button',name='Ver plano anual',exact=True).click()
    dialog=page.get_by_role('dialog').filter(has=page.get_by_role('heading',name='Trocar de plano',exact=True))
    await expect(dialog).to_be_visible()
    await dialog.get_by_role('button',name='Continuar',exact=True).click()
    await dialog.get_by_role('button',name='Confirmar troca',exact=True).click()
    await expect(page.get_by_text(notice,exact=True)).to_be_visible()
    await expect(dialog).to_be_visible()
    await expect(page.get_by_text('Me chama no WhatsApp',exact=False)).to_have_count(0)
    await page.screenshot(path=str(ROOT/f'error-{width}.png'))
    await page.keyboard.press('Escape')
    await page.reload(wait_until='domcontentloaded')
    await expect(home).to_be_visible()
   notice='Não foi possível gerar a autorização de PIX agora. Tente novamente em instantes. Se continuar, abra o suporte no App.'
   await home.get_by_role('button',name='Ver plano anual',exact=True).click()
   await expect(dialog).to_be_visible()
   await dialog.get_by_role('button',name='Continuar',exact=True).click()
   await dialog.get_by_role('button',name='Confirmar troca',exact=True).click()
   await expect(page.get_by_text(notice,exact=True)).to_be_visible()
   assert attempted.count('change-subscription-plan')==3
   assert not errors,errors
   print('PASS: aviso específico 409 em computador/celular e fallback 502 pelo suporte no App; três trocas interceptadas, nenhuma cobrança.')
  except Exception:
   print('FAILED:',page.url);print('ERRORS:',errors);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(ROOT/'failure.png'));raise
  await browser.close()
asyncio.run(main())
