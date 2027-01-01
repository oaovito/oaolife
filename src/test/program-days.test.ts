import { describe, expect, it } from 'vitest';
import { programDay } from '../domain/programDay';
import { cardioTarget, reconcileCardioPlan, weeklyCardioTarget } from '../domain/cardio';
import { routineItems } from '../domain/routines';
import { programWeekdays } from '../domain/exceptionWeek';
import { emptyData, makeDay, summaries } from '../domain/daily';
import { addDays, anchorTrainingCycle, cycleEnd, cycleForDate, makeWorkout, now, schedule, suggestedLoad, trainingAnchorPending, weeklyTemplate } from '../domain/training';
import { ORIGINAL_PLAN } from '../domain/plan';
import { visibleHormonalLogs } from '../domain/hormonal';
import { perfectDay } from '../domain/weeklyReport';
import { assertIntegrity } from '../storage/db';

// Contagem de dias (proprietário, 31/12/2026): Dia 1 = 01/01/2027; atividades iguais às do dia da semana.
describe('contagem de dias desde 01/01/2027',()=>{
 it('numera de forma contínua, sem número antes do Dia 1',()=>{
  expect(programDay('2026-12-31')).toBeNull();expect(programDay('2027-01-01')).toBe(1);expect(programDay('2027-01-02')).toBe(2);
  expect(programDay('2027-02-01')).toBe(32);expect(programDay('2028-01-01')).toBe(366);
 });
 it('Dia 1 tem as atividades da sexta, Dia 2 as do sábado e assim por diante',()=>{
  const plan=(d:string)=>({treino:weeklyTemplate(d),cardio:cardioTarget(d),dia:programWeekdays(d),rotinas:(['despertar','mancare','casa'] as const).map(b=>routineItems(b,d).map(i=>i.id))});
  // Exceção pontual: academia fechada no Dia 1, sem musculação nem cardio. Nada é transferido para outro dia.
  expect(weeklyTemplate('2027-01-01')).toBeNull();expect(weeklyTemplate('2027-01-02')).toBe('C2');expect(weeklyTemplate('2027-01-08')).toBe('B2');
  for(let i=0;i<28;i++)expect(plan(addDays('2027-01-01',i)),`Dia ${i+1}`).toEqual({...plan(addDays('2026-12-18',i%7)),...(i===0?{treino:null,cardio:null}:{})});
 });
 it('Dia 1 abre um ciclo novo na semana 1 com séries integrais; cargas ficam; idempotente',()=>{
  const d=emptyData();anchorTrainingCycle(d,'2026-12-30');
  const old=makeWorkout(d,'2026-12-25')!,ex=old.exercises[0];ex.sets.forEach(v=>Object.assign(v,{done:true,load:42,reps:10}));old.status='partial';old.reason='x';
  // Sessão do Dia 2 aberta pela versão antiga: ainda na semana 4 (55%).
  const older={...d,cycles:d.cycles.map(c=>({...c,start:addDays(c.start,-7),end:undefined}))};
  const open={...makeWorkout(older,'2026-12-26')!,id:'velha',date:'2027-01-02'};expect(open).toMatchObject({template:'C2',week:4,volume:.55});open.exercises[0].sets[0].load=43;
  d.sessions.push(old,open);d.days.push(makeDay(d,'2027-01-02'));const before=structuredClone(old);
  expect(trainingAnchorPending(d,'2026-12-30')).toBe(false);expect(trainingAnchorPending(d,'2026-12-31')).toBe(true);
  expect(anchorTrainingCycle(d,'2026-12-31')).toBe(true);assertIntegrity(d);
  expect(d.sessions[0]).toEqual(before);expect(open).toMatchObject({week:1,volume:1});expect(open.exercises.every(e=>e.rir.join()==='1,2')).toBe(true);expect(open.exercises[0].sets[0].load).toBe(43);
  expect(open.exercises.map(e=>e.sets.length)).toEqual(ORIGINAL_PLAN.find(t=>t.id==='C2')!.exercises.map(e=>e.sets));
  expect(makeWorkout(d,'2027-01-01')).toBeNull();
  // Volume completo e o mesmo RIR nos 84 dias, qualquer que seja o ajuste de séries salvo.
  for(const policy of ['full','full-deload','periodized'] as const){d.settings.setPolicy=policy;for(let i=0;i<84;i++){const s=makeWorkout(d,addDays('2027-01-01',i));if(!s)continue;expect(s.volume).toBe(1);const t=ORIGINAL_PLAN.find(t=>t.id===s.template)!;expect(s.exercises.map(e=>[e.sets.length,...e.rir])).toEqual(t.exercises.map(e=>[e.sets,1,2]));}}
  expect(makeWorkout(d,'2026-12-31')!.exercises[0].rir).not.toEqual([1,2]);d.settings.setPolicy='full-deload';
  const c=cycleForDate(d,'2027-01-01')!;expect(c.start).toBe('2027-01-01');expect(cycleEnd(c)).toBe('2027-03-25');expect(cycleForDate(d,'2026-12-31')!.end).toBe('2026-12-31');
  expect([['2026-12-31',4],['2027-01-01',1],['2027-01-07',1],['2027-01-08',2],['2027-01-22',4],['2027-02-19',8]].map(([x])=>schedule(cycleForDate(d,x as string),x as string).week)).toEqual([4,1,1,2,4,8]);
  d.sessions.pop();expect(suggestedLoad(d,ORIGINAL_PLAN.find(t=>t.id==='B2')!.exercises.find(e=>e.id===ex.id)!,'2027-01-08')).toBe(42);
  const saved=structuredClone(d);expect(anchorTrainingCycle(d,'2027-01-01')).toBe(false);expect(d).toEqual(saved);
 });
 it('Dia 1 sem musculação nem cardio: blocos não programados, demais seguem, e o dia pode ser cumprido',()=>{
  const d=emptyData();anchorTrainingCycle(d,'2027-01-01');const b=summaries(d,'2027-01-01');
  expect(b.workout.status).toBe('Não programado');expect(b.cardio.status).toBe('Não programado');for(const k of ['meals','water','mobility','despertar','casa'] as const)expect(b[k].status,k).not.toBe('Não programado');
  const day=makeDay(d,'2027-01-01');d.days.push(day);expect(perfectDay(d,'2027-01-01')).toBe(false);
  for(const k of Object.keys(b) as (keyof typeof b)[])if(b[k].status!=='Não programado')day.declarations[k]={at:now(),note:''} as never;
  for(const e of day.mobility.protocol!.exercises)for(let i=0;i<e.sets;i++)day.mobility.sets[`${e.id}:${i}`]={done:true} as never;
  expect(perfectDay(d,'2027-01-01')).toBe(true);
  expect(Object.keys(summaries(d,'2027-01-02'))).toContain('workout');expect(summaries(d,'2027-01-02').workout.status).toBe('Não iniciado');
 });
 it('Dia 1 já aberto com cardio de 60 min passa a ficar sem cardio, preservando o registrado; semana 240 min',()=>{
  const d=emptyData(),day=makeDay(d,'2027-01-01'),next=makeDay(d,'2027-01-03');Object.assign(day.cardio,{planned:60,elapsed:600,status:'partial'});d.days.push(day,next);
  expect(reconcileCardioPlan(d,'2027-01-01')).toBe(true);expect(day.cardio).toMatchObject({planned:null,elapsed:600});expect(next.cardio.planned).toBe(60);
  expect(summaries(d,'2027-01-01').cardio.status).toBe('Não programado');expect(reconcileCardioPlan(d,'2027-01-01')).toBe(false);
  expect(weeklyCardioTarget('2027-01-01')).toBe(240);expect(weeklyCardioTarget('2027-01-04')).toBe(300);expect(cardioTarget('2027-01-08')).toBe(60);
 });
 it('registro hormonal começa sem histórico no Dia 1, sem apagar os anteriores',()=>{
  const d=emptyData(),log=(date:string)=>({id:date,date,week:4,entryId:'x',substance:'x',doseMg:1,notes:'',at:date+'T12:00:00.000Z'});
  d.hormonalLogs.push(log('2026-12-28'),log('2027-01-04'));
  expect(visibleHormonalLogs(d,'2027-01-04').map(l=>l.date)).toEqual(['2027-01-04']);expect(visibleHormonalLogs(d,'2026-12-31')).toHaveLength(2);expect(d.hormonalLogs).toHaveLength(2);
 });
});
