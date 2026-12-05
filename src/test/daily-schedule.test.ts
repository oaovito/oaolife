import { describe, expect, it } from 'vitest';
import { emptyData, makeDay } from '../domain/daily';
import { appDataSchema } from '../domain/model';
import { DEFAULT_SCHEDULE, SCHEDULE_2611, activateDailySchedule, cardioTime, nextPending, scheduleDay, scheduleProgress, toggleScheduleItem, updateSchedule } from '../domain/dailySchedule';
import { FOUR_MEAL_PLAN, FOUR_MEAL_PLAN_2611, activateMealPlan, createNutrition, mealNutrients } from '../domain/nutrition';

// Rotina diária de alimentação e hidratação (26/11/2026).
describe('rotina diária de alimentação e hidratação',()=>{
 it('seed: 12 itens em ordem cronológica, 4 refeições (2 líquidas, 2 sólidas) e 8 × 500 ml = 4.000 ml',()=>{
  const data=emptyData(),list=scheduleDay(data.settings,undefined);
  expect(list.map(e=>e.time)).toEqual(['06:00','06:30','08:30','09:30','11:00','11:30','13:00','14:30','15:00','16:30','18:00','19:00']);
  expect(list.filter(e=>e.kind==='meal').map(e=>e.label)).toEqual(['Refeição 1 – Líquida','Refeição 2 – Sólida','Refeição 3 – Líquida','Refeição 4 – Sólida']);
  expect(list.filter(e=>e.kind==='water').reduce((n,e)=>n+e.ml!,0)).toBe(4000);
  expect(list[0].label).toBe('Água · 500 ml (ao acordar)');expect(list[5].label).toBe('Refeição 2 – Sólida');
 });
 it('marca itens no próprio dia: água soma no registro de líquidos, refeição no plano alimentar; próximo pendente avança',()=>{
  const data=emptyData(),day=makeDay(data,'2026-11-27');data.days.push(day);
  expect(nextPending(scheduleDay(data.settings,day))?.time).toBe('06:00');
  toggleScheduleItem(data.settings,day,'agua-0600','2026-11-27T09:00:00.000Z');
  toggleScheduleItem(data.settings,day,'refeicao-1','2026-11-27T10:00:00.000Z');
  const list=scheduleDay(data.settings,day);
  expect(scheduleProgress(list,day)).toMatchObject({waterMl:500,waterGoal:4000,mealsDone:1,mealsTotal:4});
  expect(day.meals[0].every(Boolean)).toBe(true);expect(nextPending(list)?.time).toBe('08:30');
  toggleScheduleItem(data.settings,day,'agua-0600');expect(scheduleProgress(scheduleDay(data.settings,day),day).waterMl).toBe(0);
 });
 it('reset diário: o dia seguinte começa pendente e o anterior permanece no histórico',()=>{
  const data=emptyData(),a=makeDay(data,'2026-11-27'),b=makeDay(data,'2026-11-28');data.days.push(a,b);
  for(const e of scheduleDay(data.settings,a))toggleScheduleItem(data.settings,a,e.id);
  expect(scheduleDay(data.settings,a).every(e=>e.done)).toBe(true);
  expect(scheduleDay(data.settings,b).some(e=>e.done)).toBe(false);
  expect(scheduleProgress(scheduleDay(data.settings,a),a)).toMatchObject({waterMl:4000,mealsDone:4});
 });
 it('edição: horário, volume e tipo; mantém 4 refeições e reordena',()=>{
  const data=emptyData(),items=structuredClone(DEFAULT_SCHEDULE);
  items[0].time='05:45';items[2].ml=600;
  const water=items.find(i=>i.id==='agua-1800')!,meal=items.find(i=>i.id==='refeicao-4')!;
  water.kind='meal';water.ml=null;meal.kind='water';meal.ml=500;
  updateSchedule(data.settings,items);
  const list=scheduleDay(data.settings,undefined);
  expect(list[0].time).toBe('05:45');expect(list.find(e=>e.id==='agua-0830')!.ml).toBe(600);
  expect(list.filter(e=>e.kind==='meal').map(e=>e.time)).toEqual(['06:30','11:30','15:00','18:00']);
  expect(list.filter(e=>e.time>='18:00').map(e=>[e.time,e.label])).toEqual([['18:00','Refeição 4 – Sólida'],['19:00','Água · 500 ml']]);
  expect(()=>updateSchedule(data.settings,items.map(i=>i.id==='refeicao-1'?{...i,kind:'water' as const,ml:500}:i))).toThrow('exatamente 4 refeições');
  expect(()=>updateSchedule(data.settings,items.map(i=>i.id==='agua-0930'?{...i,time:'08:30'}:i))).toThrow('mesmo horário');
 });
 it('rotina de 06/12/2026: acorda 06:00 e dorme 21:00; Refeição 4 às 19:00 é a última; nada colide com treino 08:00 e cardio',()=>{
  const data=emptyData(),list=scheduleDay(data.settings,undefined,'2026-12-07'),meals=list.filter(e=>e.kind==='meal');
  expect(meals.map(e=>`${e.time} ${e.subtype}`)).toEqual(['06:30 Líquida','11:30 Sólida','15:00 Líquida','19:00 Sólida']);
  expect(list.at(-1)!.label).toBe('Refeição 4 – Sólida');
  expect(list.every(e=>e.time>='06:00'&&e.time<='19:00')).toBe(true);
  expect(list.map(e=>e.time)).not.toContain('08:00');expect(list.map(e=>e.time)).not.toContain('10:00');expect(list.map(e=>e.time)).not.toContain('09:00');
  expect(list.filter(e=>e.kind==='water').reduce((n,e)=>n+e.ml!,0)).toBe(4000);
 });
 it('dias até 05/12 mantêm a rotina de 26/11 e os registros por id; ativação única para quem tinha a rotina padrão',()=>{
  const data=emptyData();data.settings.dailySchedule=structuredClone(SCHEDULE_2611);
  const day=makeDay(data,'2026-12-05');data.days.push(day);
  toggleScheduleItem(data.settings,day,'agua-1130','2026-12-05T15:15:00.000Z');
  expect(activateDailySchedule(data,'2026-12-05T15:00:00.000Z')).toBe(true);
  expect(data.settings.dailySchedule).toEqual(DEFAULT_SCHEDULE);
  expect(activateDailySchedule(data)).toBe(false);expect(data.adjustments.filter(a=>a.id==='rotina-2026-12-06')).toHaveLength(1);
  const past=scheduleDay(data.settings,day);
  expect(past.filter(e=>e.kind==='meal').map(e=>e.time)).toEqual(['07:00','11:30','14:00','18:30']);
  expect(past.find(e=>e.id==='agua-1130')).toMatchObject({time:'12:15',done:true});
  const custom=emptyData();custom.settings.dailySchedule[0].time='05:30';
  expect(activateDailySchedule(custom)).toBe(false);expect(custom.settings.dailySchedule[0].time).toBe('05:30');
 });
 it('maior volume de arroz na última refeição (Refeição 4) a partir de 06/12; totais do dia iguais',()=>{
  const data=emptyData(),rice=(p:typeof FOUR_MEAL_PLAN)=>p.map(m=>m.find(([k])=>k==='plainRice')?.[1]??0);
  expect(rice(FOUR_MEAL_PLAN)).toEqual([0,200,0,250]);expect(rice(FOUR_MEAL_PLAN_2611)).toEqual([0,250,0,200]);
  const kcal=(date:string)=>createNutrition(data,date).plan.reduce((n,m)=>n+mealNutrients(m).kcal!,0);
  expect(kcal('2026-12-06')).toBeCloseTo(kcal('2026-12-05'),6);
  expect(createNutrition(data,'2026-12-05').plan[3].foods.map(f=>f.quantity)).toEqual([180,200]);
  expect(makeDay(data,'2026-12-06').nutrition!.plan[3].foods.map(f=>f.quantity)).toEqual([180,250]);
  const open={...makeDay(data,'2026-12-06'),nutrition:createNutrition(data,'2026-12-05')},eaten={...makeDay(data,'2026-12-07'),nutrition:createNutrition(data,'2026-12-05')};
  eaten.meals[1]=eaten.meals[1].map(()=>true);data.days.push(open,eaten);
  expect(activateMealPlan(data,'2026-12-05')).toBe(true);
  expect(open.nutrition.plan[3].foods[1].quantity).toBe(250);expect(eaten.nutrition.plan[3].foods[1].quantity).toBe(200);
  expect(activateMealPlan(data,'2026-12-05')).toBe(false);
 });
 it('rotina de 26/11 (até 05/12): Refeição 2 às 11:30 todos os dias, inclusive domingo; água das 11:30 vai para 12:15; cardio domingo 09:00, demais 10:00',()=>{
  const data=emptyData(),times=(date:string)=>scheduleDay(data.settings,undefined,date).map(e=>`${e.time} ${e.kind}`);
  expect(cardioTime('2026-11-29')).toBe('09:00');expect(cardioTime('2026-11-30')).toBe('10:00');expect(cardioTime('2026-11-28')).toBe('10:00');
  for(const d of ['2026-11-29','2026-11-30','2026-12-02','2026-11-28']){const t=times(d);expect(t).toContain('11:30 meal');expect(t).toContain('12:15 water');expect(t).not.toContain('10:30 meal');expect(t).not.toContain('11:30 water');expect(t.filter(x=>x.endsWith('meal'))).toHaveLength(4);}
  for(const d of ['2026-11-29','2026-11-30']){const l=scheduleDay(data.settings,undefined,d);expect(l.find(e=>e.time==='11:30')!.label).toBe('Refeição 2 – Sólida');}
 });
 it('ajustes antigos recebem a rotina padrão (campo aditivo)',()=>{
  const data=emptyData() as unknown as {settings:Record<string,unknown>};delete data.settings.dailySchedule;
  const parsed=appDataSchema.parse(data);expect(parsed.settings.dailySchedule).toHaveLength(12);
 });
});
