import { test, expect } from '@playwright/test';
test('Dia 1 em 01/01/2027: a contagem entra à meia-noite e as atividades são as da sexta',async({page},info)=>{
 const shot=async(name:string)=>{if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${info.project.name}-${name}.png`});};
 await page.clock.install({time:new Date('2026-12-31T23:59:00-03:00')});await page.goto('/');
 const header=page.locator('.ops-header'),picker=page.locator('.date-picker');
 await expect(header).toContainText('qui');await expect(header).not.toContainText('Dia ');await expect(page.locator('.ops-code')).toHaveText('A2');
 await page.clock.runFor(120000);
 await expect(header).toContainText(/Dia 1 · sex, 01.*Semana 1 · RIR 1–2/);await expect(picker).toContainText('Dia 1');await expect(page.locator('.ops-code')).toHaveText('B2');
 await expect(page.getByText('Total desde 26/11/2026')).toBeVisible();await expect(page.locator('.rank-counter')).not.toContainText('Sequência');await shot('hoje');
 await page.goto('/?date=2027-01-02');await expect(header).toContainText('Dia 2 · sáb, 02');await expect(page.locator('.ops-code')).toHaveText('C2');
 await page.goto('/plano?date=2027-04-15');await expect(picker).toContainText('Dia 105');await expect(page.locator('.calendar-today')).toContainText('QUI · DIA 105');await page.goto('/plano?date=2027-01-22');await expect(page.getByRole('heading',{name:'Volume completo, todos os dias'})).toBeVisible();await expect(page.getByText('As 12 semanas')).toHaveCount(0);await page.goto('/treino?date=2027-01-22');await expect(page.getByText(/RIR 1–2/).first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);await shot('plano');
});
