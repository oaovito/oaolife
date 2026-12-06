import { describe, expect, it, vi } from 'vitest';
import { emptyData, makeDay } from '../domain/daily';
import { anchorTrainingCycle, cycleEnd, cycleForDate, makeWorkout, schedule, setFactor, TRAINING_ANCHOR_DEC } from '../domain/training';
import { weekStart } from '../domain/weeklyReport';
import { assertIntegrity, initialize, OaoDatabase } from '../storage/db';

// Dia 1 em 07/12/2026 (proprietário, 06/12/2026): semanas de segunda a domingo, sempre abrindo com o A1.
const fixture=()=>{const data=emptyData();anchorTrainingCycle(data,'2026-11-22');data.settings.setPolicy='full-deload';return data;};
const sets=(s:ReturnType<typeof makeWorkout>)=>s!.exercises.reduce((n,e)=>n+e.sets.length,0);
// Estado deixado pela ordem de 05/12: ciclo iniciado no domingo 06/12, ciclo de 23/11 encerrado em 05/12.
const legacyDec06=()=>{
 const data=fixture();anchorTrainingCycle(data,'2026-11-24');
 data.adjustments=data.adjustments.filter(a=>a.id!=='training-anchor-2026-12-07');data.cycles=data.cycles.filter(c=>c.start!=='2026-12-07');
 const nov=data.cycles.find(c=>c.start==='2026-11-23')!;nov.end='2026-12-05';
 data.cycles.push({id:'dec06',start:'2026-12-06',end:'2027-02-27',originalVersion:'original-1',createdAt:'2026-12-05T12:00:00.000Z',overrides:{}});
 data.adjustments.push({id:'training-anchor-2026-12-06',at:'2026-12-05T12:00:00.000Z',kind:'Semana 1 em 06/12/2026',detail:''});
 return data;
};
describe('dia 1 em 07/12/2026',()=>{
 it('semanas de segunda a domingo desde 07/12, cada uma aberta pelo A1, recuperação nas semanas 4 e 8',()=>{
  const data=fixture();expect(anchorTrainingCycle(data,'2026-12-05')).toBe(true);
  expect(TRAINING_ANCHOR_DEC).toBe('2026-12-07');
  for(const [date,week] of [['2026-11-23',1],['2026-12-05',2],['2026-12-06',2],['2026-12-07',1],['2026-12-13',1],['2026-12-14',2],['2026-12-27',3],['2026-12-28',4],['2027-01-03',4],['2027-01-04',5],['2027-01-25',8],['2027-01-31',8],['2027-02-01',9],['2027-02-22',12],['2027-02-28',12]] as const)
   expect(schedule(cycleForDate(data,date),date).week,date).toBe(week);
  expect(cycleForDate(data,'2026-12-06')?.end).toBe('2026-12-06');
  const c=cycleForDate(data,'2026-12-07')!;expect(c.start).toBe('2026-12-07');expect(cycleEnd(c)).toBe('2027-02-28');expect(cycleForDate(data,'2027-03-01')).toBeUndefined();
  // Primeiro dia de cada semana do programa: segunda com A1; a semana do programa coincide com a do relatório.
  for(let w=0;w<12;w++){const monday=new Date(Date.UTC(2026,11,7+7*w)).toISOString().slice(0,10);
   expect(schedule(c,monday).template,monday).toBe('A1');expect(weekStart(monday)).toBe(monday);
   const sunday=new Date(Date.UTC(2026,11,13+7*w)).toISOString().slice(0,10);expect(schedule(c,sunday).week).toBe(w+1);expect(schedule(c,sunday).template).toBeNull();}
  // 06/12 mantém o C2 da semana de exceção, no ciclo de 23/11.
  expect(schedule(cycleForDate(data,'2026-12-06'),'2026-12-06').template).toBe('C2');
  const w1=makeWorkout(data,'2026-12-07')!,w4=makeWorkout(data,'2026-12-28')!;
  expect(w1.template).toBe('A1');expect(w1.week).toBe(1);expect(w1.volume).toBe(1);expect(w4.week).toBe(4);expect(w4.volume).toBe(setFactor('full-deload',4));expect(sets(w4)).toBeLessThan(sets(w1));
  expect(makeWorkout(data,'2027-01-25')!.volume).toBe(.55);expect(makeWorkout(data,'2026-12-27')).toBeNull();expect(makeWorkout(data,'2026-12-26')!.volume).toBe(1);
  assertIntegrity(data);
 });
 it('aparelho com o ciclo de 06/12: o mesmo ciclo passa a 07/12; 06/12 volta à semana 2 sem perder registros; idempotente',()=>{
  const data=legacyDec06();
  const sat=makeWorkout(data,'2026-12-05')!;sat.exercises[0].sets[0]={...sat.exercises[0].sets[0],done:true,load:40,reps:10};sat.status='partial';sat.reason='Registro encerrado';sat.closedAt=new Date().toISOString();
  const sun=makeWorkout(data,'2026-12-06')!;sun.exercises[0].sets[0]={...sun.exercises[0].sets[0],done:true,load:20,reps:12,notes:'Registro real'};
  const mon=makeWorkout(data,'2026-12-07')!;
  expect(sun.cycleId).toBe('dec06');expect(sun.week).toBe(1);expect(mon.week).toBe(1);
  data.sessions.push(sat,sun,mon);data.days.push(makeDay(data,'2026-12-06'),makeDay(data,'2026-12-07'));data.days[0].water[0]=500;
  const before=structuredClone(data);
  expect(anchorTrainingCycle(data,'2026-12-06')).toBe(true);
  const nov=data.cycles.find(c=>c.start==='2026-11-23')!,dec=data.cycles.find(c=>c.id==='dec06')!;
  expect(nov.end).toBe('2026-12-06');expect(dec.start).toBe('2026-12-07');expect(dec.end).toBe('2027-02-28');expect(data.cycles).toHaveLength(before.cycles.length);
  expect(data.sessions[0]).toEqual(before.sessions[0]);
  expect(sun.cycleId).toBe(nov.id);expect(sun.week).toBe(2);expect(sun.template).toBe('C2');expect(sun.exercises[0].sets[0]).toEqual(before.sessions[1].exercises[0].sets[0]);
  expect(mon.cycleId).toBe('dec06');expect(mon.week).toBe(1);expect(mon.template).toBe('A1');
  expect(data.days[0].cycleId).toBe(nov.id);expect(data.days[1].cycleId).toBe('dec06');expect(data.days[0].water).toEqual(before.days[0].water);
  expect(data.adjustments.filter(a=>a.id==='training-anchor-2026-12-07')).toHaveLength(1);expect(data.adjustments.some(a=>a.id==='training-anchor-2026-12-06')).toBe(true);
  assertIntegrity(data);
  const saved=structuredClone(data);expect(anchorTrainingCycle(data,'2026-12-07')).toBe(false);expect(data).toEqual(saved);
 });
 it('aparelho ainda no ciclo de 23/11 recebe o ciclo de 07/12 direto',()=>{
  const data=fixture();anchorTrainingCycle(data,'2026-11-24');data.cycles=data.cycles.filter(c=>c.start!=='2026-12-07');data.cycles.find(c=>c.start==='2026-11-23')!.end='2027-02-14';data.adjustments=data.adjustments.filter(a=>a.id!=='training-anchor-2026-12-07');
  const sun=makeWorkout(data,'2026-12-06')!;data.sessions.push(sun);
  expect(anchorTrainingCycle(data,'2026-12-06')).toBe(true);
  expect(cycleForDate(data,'2026-12-06')!.end).toBe('2026-12-06');expect(sun.week).toBe(2);expect(cycleForDate(data,'2026-12-07')!.start).toBe('2026-12-07');assertIntegrity(data);
 });
 it('banco existente recebe o novo ciclo uma única vez',async()=>{
  vi.setSystemTime(new Date('2026-11-24T12:00:00-03:00'));const db=new OaoDatabase('dec07-'+crypto.randomUUID());
  try{await initialize(db);let saved=(await db.state.get('main'))!;expect(saved.data.adjustments.some(a=>a.id==='training-anchor-2026-12-07')).toBe(true);
   expect(schedule(cycleForDate(saved.data,'2026-12-07'),'2026-12-07').week).toBe(1);
   vi.setSystemTime(new Date('2026-12-06T12:00:00-03:00'));await initialize(db);const again=(await db.state.get('main'))!;
   expect(again.data.cycles).toEqual(saved.data.cycles);saved=again;assertIntegrity(saved.data);}finally{await db.delete();vi.useRealTimers();}
 });
});
