import { describe, expect, it } from 'vitest';
import { emptyData, makeDay, summaries } from '../domain/daily';
import { routineItems } from '../domain/routines';
import { programWeekdays } from '../domain/exceptionWeek';
import { ORIGINAL_PLAN, TRAINING_PLAN_VERSION } from '../domain/plan';
import { addDays, anchorTrainingCycle, cycleForDate, makeWorkout, schedule, reconcileOpenSessions, weeklyVolume } from '../domain/training';
import { cardioTarget, reconcileCardioPlan, weekCardioException, weeklyCardio, weeklyCardioTarget } from '../domain/cardio';
import { reportReleased } from '../domain/weeklyReport';

// Peito (30/11/2026): supino haltere inclinado 4 séries abre A1 e A2, no lugar do supino articulado máquina.
describe('peito: supino haltere inclinado',()=>{
 const fixture=()=>{const data=emptyData();anchorTrainingCycle(data,'2026-11-22');return data;};
 it('abre A1 e A2 com 4 séries; articulado sai do plano; peito 22 por semana e 55% na recuperação',()=>{
  for(const id of ['A1','A2']){const t=ORIGINAL_PLAN.find(x=>x.id===id)!;
   expect(t.exercises[0]).toMatchObject({id:'supino-inclinado-halter',name:'Supino haltere inclinado',muscle:'Peito',sets:4,mode:'halter'});
   expect(t.exercises.some(e=>e.id==='supino-articulado')).toBe(false);
   expect(t.exercises.filter(e=>e.muscle==='Peito').reduce((n,e)=>n+e.sets,0)).toBe(11);}
  expect(weeklyVolume(1,'full-deload')['Peito']).toBe(22);
  expect(weeklyVolume(4,'full-deload')['Peito']).toBeLessThan(22);
 });
 it('sessão nova de A2 (sexta 04/12, semana de exceção) nasce com o inclinado em primeiro, 4 séries',()=>{
  const s=makeWorkout(fixture(),'2026-12-04')!;expect(s.template).toBe('A2');
  expect([s.exercises[0].id,s.exercises[0].sets.length]).toEqual(['supino-inclinado-halter',4]);
 });
 it('sessão aberta: articulado vazio sai, inclinado entra em primeiro; com séries registradas o articulado fica; idempotente',()=>{
  const data=fixture(),s=makeWorkout(data,'2026-12-04')!,blank=s.exercises[1].sets[0];
  const old={...s.exercises[0],id:'supino-articulado',name:'Supino articulado máquina',sets:[0,1,2].map(j=>({...blank,id:`supino-articulado:${j}`}))};
  s.exercises=[old,...s.exercises.slice(1)];data.sessions.push(s);
  expect(reconcileOpenSessions(data,'2026-11-30')).toBe(true);
  expect(data.sessions[0].exercises[0].id).toBe('supino-inclinado-halter');
  expect(data.sessions[0].exercises.some(e=>e.id==='supino-articulado')).toBe(false);
  expect(data.adjustments.filter(a=>a.id===`training-plan-${TRAINING_PLAN_VERSION}`)).toHaveLength(1);
  const snap=JSON.stringify(data);expect(reconcileOpenSessions(data,'2026-11-30')).toBe(false);expect(JSON.stringify(data)).toBe(snap);
  const kept=fixture(),k=makeWorkout(kept,'2026-12-04')!;k.exercises=[{...old,sets:old.sets.map((v,j)=>j?v:{...v,done:true,load:30,reps:10})},...k.exercises.slice(1)];kept.sessions.push(k);
  reconcileOpenSessions(kept,'2026-11-30');
  expect(kept.sessions[0].exercises.find(e=>e.id==='supino-articulado')!.sets[0]).toMatchObject({done:true,load:30});
 });
});

// Semana de exceção (30/11/2026): começa na terça 01/12 e termina no domingo 06/12; segunda 30/11 fica fora.
// Musculação A1 terça … C2 domingo; cardio 300 min em terça, quarta, sexta e sábado (75 min cada). 07/12 volta a regra.
describe('semana de exceção 01/12 a 06/12/2026',()=>{
 const fixture=()=>{const data=emptyData();anchorTrainingCycle(data,'2026-11-22');return data;};
 it('musculação: segunda sem treino, terça A1 … domingo C2; 07/12 volta A1 na segunda',()=>{
  const data=fixture(),plan=(d:string)=>schedule(cycleForDate(data,d),d).template;
  expect(Array.from({length:7},(_,i)=>plan(addDays('2026-11-30',i)))).toEqual([null,'A1','B1','C1','A2','B2','C2']);
  expect(Array.from({length:7},(_,i)=>plan(addDays('2026-12-07',i)))).toEqual(['A1','B1','C1','A2','B2','C2',null]);
  expect(plan('2026-11-29')).toBeNull();expect(plan('2026-11-28')).toBe('C2');
  expect(makeWorkout(data,'2026-12-06')!.template).toBe('C2');expect(makeWorkout(data,'2026-11-30')).toBeNull();
 });
 it('reagendamento do ciclo continua prevalecendo sobre a exceção',()=>{
  const data=fixture(),cycle=cycleForDate(data,'2026-12-01')!;cycle.overrides['2026-12-01']='B1';
  expect(schedule(cycle,'2026-12-01').template).toBe('B1');
 });
 it('cardio: seg e qui e dom sem; ter, qua, sex e sáb 75 min; semana 300',()=>{
  expect(Array.from({length:7},(_,i)=>cardioTarget(addDays('2026-11-30',i)))).toEqual([null,75,75,null,75,75,null]);
  expect(weeklyCardioTarget('2026-12-02')).toBe(300);
  const data=emptyData();expect(makeDay(data,'2026-12-02').cardio.planned).toBe(75);expect(makeDay(data,'2026-12-06').cardio.planned).toBeNull();
  expect(weeklyCardio(data,'2026-12-04')).toMatchObject({planned:300,sessions:{done:0,total:4}});
  expect(weekCardioException('2026-11-30')).toMatchObject({from:'2026-12-01',to:'2026-12-06'});
 });
 it('fora da exceção a regra fixa continua: semana anterior e semana de 07/12',()=>{
  expect(['2026-11-25','2026-11-26','2026-11-28','2026-11-29'].map(cardioTarget)).toEqual([null,60,null,60]);
  expect(['2026-12-07','2026-12-09','2026-12-10','2026-12-12','2026-12-13'].map(cardioTarget)).toEqual([60,null,60,null,60]);
  expect(weekCardioException('2026-12-07')).toBeNull();expect(weeklyCardioTarget('2026-12-10')).toBe(300);
 });
 it('dias já criados de hoje em diante são ajustados uma vez, preservando o registrado; passado e concluídos intactos',()=>{
  const data=emptyData();
  const past=makeDay(data,'2026-11-26'),mon=makeDay(data,'2026-11-30'),done=makeDay(data,'2026-12-01'),wed=makeDay(data,'2026-12-02');
  // Dias criados antes da exceção (regra normal): segunda 60 parcial, terça 60 concluída, quarta sem.
  mon.cardio.planned=60;mon.cardio.elapsed=600;mon.cardio.status='partial';done.cardio.planned=60;done.cardio.elapsed=3600;done.cardio.status='complete';wed.cardio.planned=null;
  data.days.push(past,mon,done,wed);const before=JSON.stringify(past);
  expect(reconcileCardioPlan(data,'2026-11-30')).toBe(true);
  expect(mon.cardio).toMatchObject({planned:null,elapsed:600});expect(wed.cardio.planned).toBe(75);expect(done.cardio).toMatchObject({planned:60,status:'complete'});
  expect(JSON.stringify(past)).toBe(before);
  expect(data.adjustments.filter(a=>a.id==='cardio-exception-cardio-2026-12-01')).toHaveLength(1);
  const snap=JSON.stringify(data);expect(reconcileCardioPlan(data,'2026-11-30')).toBe(false);expect(JSON.stringify(data)).toBe(snap);
 });
 it('relatório da semana sem cardio no domingo é liberado no domingo; semana normal continua aguardando o cardio',()=>{
  const data=emptyData();
  expect(reportReleased(data,'2026-11-30','2026-12-05')).toBe(false);
  expect(reportReleased(data,'2026-11-30','2026-12-06')).toBe(true);
  expect(reportReleased(data,'2026-12-07','2026-12-13')).toBe(false);
 });
});

// Escolha do proprietário (01/12/2026): registro hormonal e rotinas também andam um dia nesta semana.
describe('semana de exceção: registro hormonal e rotinas um dia depois',()=>{
 const ids=(block:'mancare'|'casa',date:string)=>routineItems(block,date).map(i=>i.id);
 it('hormonal terça e sexta; segunda 07/12 volta normal; quinta 03/12 fora',()=>{
  const data=emptyData(),status=(d:string)=>summaries(data,d).hormonal.status;
  expect(['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07','2026-12-10'].map(status))
   .toEqual(['Não iniciado','Não programado','Não programado','Não iniciado','Não programado','Não programado','Não iniciado','Não iniciado']);
  expect(programWeekdays('2026-12-04')).toEqual([4]);expect(programWeekdays('2026-12-10')).toEqual([4]);
 });
 it('Roupa ter/qui/sáb, Aspirador qua/sex, Barba na segunda 07/12; semana seguinte normal',()=>{
  expect(['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06'].map(d=>ids('casa',d).filter(i=>i!=='louca'&&i!=='lixo')))
   .toEqual([['roupa1','roupa2'],['aspirador'],['roupa1','roupa2'],['aspirador'],['roupa1','roupa2'],[]]);
  expect(ids('mancare','2026-12-06')).toEqual([]);expect(ids('mancare','2026-12-07')).toEqual(['barba']);
  expect(ids('casa','2026-12-07')).toContain('roupa1');expect(ids('mancare','2026-12-13')).toEqual(['barba']);
  expect(ids('casa','2026-12-08')).toEqual(['louca','lixo','aspirador']);
 });
});
