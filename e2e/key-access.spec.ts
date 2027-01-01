import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
// Instalação nova de verdade: sem a marca de "tela de chave já vista". Chromium: o autenticador virtual é do CDP.
// Passkeys não aceitam endereço IP como domínio: estes testes usam localhost.
test.use({baseURL:'http://localhost:4173',actionTimeout:8000,storageState:{cookies:[],origins:[]}});

async function setup(page:Page){
 const files=new Map<string,Map<string,string>>();
 await page.context().route('**/api/sync*',async route=>{
  const req=route.request(),id=req.headers()['x-sync-id'],vault=files.get(id)??new Map<string,string>();files.set(id,vault);
  if(req.method()==='PUT'){for(const f of req.postDataJSON().files)vault.set(f.name,f.data);return route.fulfill({json:{ok:true}});}
  const names=new URL(req.url()).searchParams.get('files');
  return route.fulfill({json:names?{data:Object.fromEntries(names.split(',').map(n=>[n,vault.get(n)]))}:{files:[...vault].map(([name,d])=>({name,size:d.length*3/4}))}});
 });
 const cdp=await page.context().newCDPSession(page);await cdp.send('WebAuthn.enable');
 await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 return {files,errors};
}
const wipe=async(page:Page)=>{await page.goto('/icon.svg');await page.evaluate(async()=>{localStorage.clear();await new Promise((r,j)=>{const q=indexedDB.deleteDatabase('oaolife');q.onsuccess=r;q.onerror=j;q.onblocked=j;});});await page.goto('/');};
const water=async(page:Page)=>{await page.goto('/hidratacao');await page.getByRole('button',{name:'Adicionar 500 ml',exact:true}).first().click();};

test('remover e reinstalar: o Face ID traz os registros de volta, sem código',async({page},info)=>{
 const {files,errors}=await setup(page);await page.goto('/');
 await expect(page.getByRole('heading',{name:'Recupere seus registros'})).toBeVisible();expect(files.size).toBe(0);
 await page.screenshot({path:info.outputPath('nova.png')});expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
 await page.getByRole('button',{name:'Primeiro uso, sem registros anteriores'}).click();
 await page.getByRole('button',{name:'Ativar Face ID'}).click();await page.getByRole('button',{name:'Confirmar com Face ID'}).click();
 await expect(page.locator('.ops-header h1')).toBeVisible();await expect(page.getByText('NUVEM PENDENTE')).toHaveCount(0);
 await water(page);await expect(page.getByRole('heading',{name:'500 ml registrados'})).toBeVisible();
 await expect.poll(()=>[...files.values()][0].size,{timeout:15000}).toBeGreaterThan(1);
 await wipe(page);await page.getByRole('button',{name:'Recuperar com Face ID'}).click();
 await expect(page.locator('.ops-header h1')).toBeVisible();await page.goto('/hidratacao');
 await expect(page.getByRole('heading',{name:'500 ml registrados'})).toBeVisible();expect(files.size).toBe(1);expect(errors).toEqual([]);
});

test('código antigo soma os registros sem trocar a chave já protegida',async({page},info)=>{
 const {files}=await setup(page);await page.goto('/');
 // Instalação antiga, sem Face ID: registra água e guarda só o código.
 await page.getByRole('button',{name:'Primeiro uso, sem registros anteriores'}).click();await page.getByRole('button',{name:'Agora não'}).click();
 await water(page);await expect.poll(()=>[...files.values()][0]?.size??0,{timeout:15000}).toBeGreaterThan(1);
 const code=await page.evaluate(()=>JSON.parse(localStorage.getItem('oaolife-sync-code')!));
 await wipe(page);await page.getByRole('button',{name:'Primeiro uso, sem registros anteriores'}).click();
 await page.getByRole('button',{name:'Ativar Face ID'}).click();await page.getByRole('button',{name:'Confirmar com Face ID'}).click();await expect(page.locator('.ops-header h1')).toBeVisible();
 const own=await page.evaluate(()=>localStorage.getItem('oaolife-sync-code'));
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Ajustes',exact:true}).click();
 await expect(page.getByText('Chave guardada nas Senhas do iCloud.')).toBeVisible();
 await page.locator('input[name=code]').fill(code);await page.getByRole('button',{name:'Recuperar com código'}).click();
 await expect(page.getByText(/Registros recuperados: 1 dia/)).toBeVisible();await page.locator('.cloud-sync').screenshot({path:info.outputPath('ajustes.png')});
 expect(await page.evaluate(()=>localStorage.getItem('oaolife-sync-code'))).toBe(own);
 await page.goto('/hidratacao');await expect(page.getByRole('heading',{name:'500 ml registrados'})).toBeVisible();
});

test('instalação em uso: pede a chave na abertura sem perder o que já foi registrado',async({page},info)=>{
 await setup(page);await page.goto('/');await page.getByRole('button',{name:'Primeiro uso, sem registros anteriores'}).click();await page.getByRole('button',{name:'Agora não'}).click();await water(page);
 await page.evaluate(()=>localStorage.removeItem('oaolife-key-intro'));await page.goto('/');
 await expect(page.getByRole('heading',{name:'Proteja a chave dos registros'})).toBeVisible();await page.screenshot({path:info.outputPath('em-uso.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByRole('button',{name:'Agora não'}).click();await expect(page.getByRole('button',{name:/Chave dos registros só neste aparelho/})).toBeVisible();
});
