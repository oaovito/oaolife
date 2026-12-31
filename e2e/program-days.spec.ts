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

test('Estudar 2 h desde o Dia 1: um toque conclui e Hoje cabe acima do menu',async({page},info)=>{
 await page.clock.install({time:new Date('2027-01-01T12:00:00-03:00')});
 // Sexta (4 itens em Cuidado Casa), sábado, domingo (pesagem e ManCare), segunda (hormonal) e terça.
 for(const date of ['2027-01-01','2027-01-02','2027-01-03','2027-01-04','2027-01-05']){
  await page.goto(`/?date=${date}`);await expect(page.getByRole('button',{name:'Estudar 2 h',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
  if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${info.project.name}-estudo-${date}.png`});
  if(info.project.name!=='desktop'){const last=await page.locator('.module-grid>*').last().boundingBox(),nav=await page.getByRole('navigation').boundingBox();expect.soft(last!.y+last!.height,date).toBeLessThanOrEqual(nav!.y);}
 }
 await page.goto('/?date=2027-01-01');await page.getByRole('button',{name:'Estudar 2 h',exact:true}).click();
 await expect(page.getByRole('region',{name:/^Estudar/})).toHaveCount(0);await page.reload();
 await page.getByText(/^Concluídos \(1\)/).click();await expect(page.getByRole('region',{name:/^Estudar: Concluído/})).toBeVisible();
 await page.goto('/?date=2026-12-31');await expect(page.locator('.mission-count')).toBeVisible();await expect(page.getByRole('region',{name:/^Estudar/})).toHaveCount(0);
});
