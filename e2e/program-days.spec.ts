import { test, expect } from '@playwright/test';
test('Dia 1 em 01/01/2027: a contagem entra à meia-noite e as atividades são as da sexta, sem musculação no Dia 1 (academia fechada)',async({page},info)=>{
 const shot=async(name:string)=>{if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${info.project.name}-${name}.png`});};
 await page.clock.install({time:new Date('2026-12-31T23:59:00-03:00')});await page.goto('/');
 const header=page.locator('.ops-header'),picker=page.locator('.date-picker');
 await expect(header).toContainText('qui');await expect(header).not.toContainText('Dia ');await expect(page.locator('.ops-code')).toHaveText('A2');
 await page.clock.runFor(120000);
 await expect(header).toContainText('sex, 01');await expect(picker).toContainText('Dia 1');await expect(page.locator('.module').filter({hasText:'Treino'})).toHaveCount(0);await expect(page.locator('.module').filter({hasText:'Cardio'})).toHaveCount(1);
 
 // Dia N: grande, centralizado na tela e inteiro acima do menu.
 const count=page.locator('.day-count strong');await expect(count).toHaveText('1');await expect(page.locator('.day-count')).toContainText('01 jan 2027');
 const g=await count.evaluate(e=>{const r=e.getBoundingClientRect(),h=e.closest('.day-hero')!.getBoundingClientRect();return {off:Math.abs(r.x+r.width/2-h.x-h.width/2),size:parseFloat(getComputedStyle(e).fontSize)};});expect(g.off).toBeLessThan(2);expect(g.size).toBeGreaterThan(70);
 for(const d of ['2027-01-03','2027-01-04','2027-01-07','2027-04-15','2029-10-01']){await page.goto(`/?date=${d}`);await expect(count).toBeVisible();const f=await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,over:[...document.querySelectorAll('.day-hero *')].some(e=>e.getBoundingClientRect().right>document.querySelector('.day-hero')!.getBoundingClientRect().right+1)}));expect(f,d).toEqual({x:0,over:false});if(info.project.name==='iPhone'){const gap=await page.evaluate(()=>document.querySelector('nav[aria-label="Navegação principal"]')!.getBoundingClientRect().top-Math.max(...[...document.querySelectorAll('.module')].map(e=>e.getBoundingClientRect().bottom)));expect(gap,`folga acima do menu em ${d}`).toBeGreaterThanOrEqual(0);}await shot(`dia-${d}`);}
 await page.goto('/');await expect(page.locator('.rank-counter')).not.toContainText('Sequência');await shot('hoje');
 await page.goto('/?date=2027-01-02');await expect(header).toContainText(/sáb, 02.*Semana 1 · RIR 1–2/);await expect(count).toHaveText('2');await expect(page.locator('.ops-code')).toHaveText('C2');
 await page.goto('/plano?date=2027-04-15');await expect(picker).toContainText('Dia 105');await expect(page.locator('.calendar-today')).toContainText('QUI · DIA 105');await page.goto('/plano?date=2027-01-22');await expect(page.getByRole('heading',{name:'Volume completo, todos os dias'})).toBeVisible();await expect(page.getByText('As 12 semanas')).toHaveCount(0);await page.goto('/treino?date=2027-01-22');await expect(page.getByText(/RIR 1–2/).first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);await shot('plano');
});
