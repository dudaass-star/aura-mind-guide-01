import asyncio,json,re
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
ROOT=Path('/tmp/browser/annual-upgrade')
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
    elif name=='change-subscription-plan':attempted.append(name);data={'error':'blocked_for_test'}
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
   await home.screenshot(path=str(ROOT/'desktop-card.png'));print('check 1: Início e valores Essencial, sessão autenticada com dados fictícios')
   await home.get_by_role('button',name='Ver plano anual',exact=True).click()
   dialog=page.get_by_role('dialog').filter(has=page.get_by_role('heading',name='Trocar de plano',exact=True))
   await expect(dialog).to_be_visible();await expect(dialog.get_by_role('radio',name=re.compile('^Anual'))).to_have_attribute('aria-checked','true')
   await expect(dialog.get_by_role('radio',name=re.compile('^Essencial'))).to_have_attribute('aria-checked','true')
   await dialog.get_by_role('button',name='Continuar',exact=True).click();await expect(dialog.get_by_role('button',name='Confirmar troca',exact=True)).to_be_visible();await expect(dialog).to_contain_text('118,80')
   await expect(dialog).to_contain_text('à vista pelo período de 12 meses');await expect(dialog).to_contain_text('Renovação automática anual');await expect(dialog).to_contain_text('sem multa');await expect(dialog).to_contain_text('até o fim do período pago');await dialog.screenshot(path=str(ROOT/'annual-confirmation.png'));await page.keyboard.press('Escape');print('check 2: abre anual selecionado, mostra total e confirmação sem cobrar')
   await page.get_by_role('button',name='Abrir menu da conta',exact=True).click();await page.get_by_role('menuitem',name='Gerenciar assinatura',exact=True).click()
   manage=page.get_by_role('dialog').filter(has=page.get_by_role('heading',name='Sua assinatura',exact=True))
   await expect(manage.get_by_role('region',name='Plano Anual',exact=True)).to_be_visible();await manage.get_by_role('button',name='Ver plano anual',exact=True).click()
   await expect(dialog).to_be_visible();await expect(dialog.get_by_role('radio',name=re.compile('^Anual'))).to_have_attribute('aria-checked','true');await page.keyboard.press('Escape');print('check 3: Gerenciar assinatura abre o mesmo fluxo, cancelamento preservado')
   for width in [393,320]:
    await page.set_viewport_size({'width':width,'height':852});await expect(home).to_be_visible();await home.screenshot(path=str(ROOT/f'card-{width}.png'))
    await home.get_by_role('button',name='Ver plano anual',exact=True).click();await expect(dialog).to_be_visible();await dialog.get_by_role('button',name='Continuar',exact=True).click();await expect(dialog.get_by_text('Renovação automática anual',exact=False)).to_be_visible();await dialog.screenshot(path=str(ROOT/f'dialog-{width}.png'));await page.keyboard.press('Escape')
    assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
   print('check 4: 393/320px, sem transbordamento; controles e total visíveis')
   await home.get_by_role('button',name='Dispensar',exact=True).click();await expect(home).to_have_count(0)
   await page.reload(wait_until='domcontentloaded');await expect(page.get_by_role('heading',name='Seu espaço',exact=True)).to_be_visible();await expect(home).to_have_count(0);print('check 5: dispensa e recarga, escrita interceptada')
   dismissed=False;profile['plan']='direcao'
   await page.evaluate("localStorage.removeItem('aura-portal-profile:d2d4526a-0094-4e26-a435-429ed074b102')")
   await page.goto('http://localhost:8080/meu-espaco?open_plans=true&annual=true',wait_until='domcontentloaded');await expect(dialog).to_be_visible();await expect(dialog.get_by_role('radio',name=re.compile('^Direção'))).to_have_attribute('aria-checked','true');await expect(dialog).to_contain_text('202,80');await expect(dialog).to_contain_text('396,00');await page.keyboard.press('Escape')
   profile['plan']='transformacao'
   await page.evaluate("localStorage.removeItem('aura-portal-profile:d2d4526a-0094-4e26-a435-429ed074b102')")
   await page.goto('http://localhost:8080/meu-espaco?open_plans=true&annual=true',wait_until='domcontentloaded');await expect(dialog).to_be_visible();await expect(dialog.get_by_role('radio',name=re.compile('^Transformação'))).to_have_attribute('aria-checked','true');await expect(dialog).to_contain_text('322,80');await expect(dialog).to_contain_text('636,00');print('check 6: link direto e valores Direção/Transformação')
   assert not errors,errors
   assert 'change-subscription-plan' not in attempted,attempted
   assert any(a.get('action')=='dismiss' for a in actions)
   print('PASS: sem erros de página, cobrança, envio ou gravação real; ações de conta interceptadas:',len(attempted))
  except Exception:
   print('FAILED:',page.url);print('ERRORS:',errors);print(await page.locator('body').aria_snapshot());await page.screenshot(path=str(ROOT/'failure.png'));raise
  await browser.close()
asyncio.run(main())
