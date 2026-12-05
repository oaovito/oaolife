import { describe, expect, it, vi } from 'vitest';
import { emptyData, makeDay } from '../domain/daily';
import { anchorTrainingCycle, cycleEnd, cycleForDate, makeWorkout, schedule, setFactor, TRAINING_ANCHOR_DEC } from '../domain/training';
import { assertIntegrity, initialize, OaoDatabase } from '../storage/db';

// Semana 1 em 06/12/2026 (proprietário, 05/12/2026).
const fixture=()=>{const data=emptyData();anchorTrainingCycle(data,'2026-11-22');data.settings.setPolicy='full-deload';return data;};
const sets=(s:ReturnType<typeof makeWorkout>)=>s!.exercises.reduce((n,e)=>n+e.sets.length,0);
describe('semana 1 a partir de 06/12/2026',()=>{
 it('numera as 12 semanas desde o domingo 06/12, com recuperação nas semanas 4 e 8',()=>{
  const data=fixture();expect(anchorTrainingCycle(data,'2026-12-05')).toBe(true);
  expect(TRAINING_ANCHOR_DEC).toBe('2026-12-06');
  for(const [date,week] of [['2026-11-23',1],['2026-12-05',2],['2026-12-06',1],['2026-12-12',1],['2026-12-13',2],['2026-12-26',3],['2026-12-27',4],['2027-01-02',4],['2027-01-03',5],['2027-01-24',8],['2027-01-30',8],['2027-01-31',9],['2027-02-27',12]] as const)
   expect(schedule(cycleForDate(data,date),date).week,date).toBe(week);
  expect(cycleForDate(data,'2026-12-05')?.end).toBe('2026-12-05');
  const c=cycleForDate(data,'2026-12-06')!;expect(c.start).toBe('2026-12-06');expect(cycleEnd(c)).toBe('2027-02-27');expect(cycleForDate(data,'2027-02-28')).toBeUndefined();
  // 06/12 mantém o C2 da semana de exceção; 07/12 volta o calendário fixo.
  expect(schedule(c,'2026-12-06').template).toBe('C2');expect(schedule(c,'2026-12-07').template).toBe('A1');expect(schedule(c,'2026-12-13').template).toBeNull();
  const w1=makeWorkout(data,'2026-12-07')!,w4=makeWorkout(data,'2026-12-28')!;
  expect(w1.week).toBe(1);expect(w1.volume).toBe(1);expect(w4.week).toBe(4);expect(w4.volume).toBe(setFactor('full-deload',4));expect(sets(w4)).toBeLessThan(sets(w1));
  expect(makeWorkout(data,'2027-01-25')!.volume).toBe(.55);expect(makeWorkout(data,'2026-12-21')!.volume).toBe(1);
  assertIntegrity(data);
 });
 it('preserva o executado até 05/12 e ajusta só sessão aberta de 06/12; idempotente',()=>{
  // Estado real antes da atualização: ciclo de 23/11 vigente, sem o marco de 06/12.
  const data=fixture();anchorTrainingCycle(data,'2026-11-24');data.cycles=data.cycles.filter(c=>c.start!=='2026-12-06');data.cycles.find(c=>c.start==='2026-11-23')!.end='2027-02-14';data.adjustments=data.adjustments.filter(a=>a.id!=='training-anchor-2026-12-06');
  const sat=makeWorkout(data,'2026-12-05')!;sat.exercises[0].sets[0]={...sat.exercises[0].sets[0],done:true,load:40,reps:10};sat.status='partial';sat.reason='Registro encerrado';sat.closedAt=new Date().toISOString();
  const sun=makeWorkout(data,'2026-12-06')!;sun.exercises[0].sets[0]={...sun.exercises[0].sets[0],done:true,load:20,reps:12,notes:'Registro real'};
  data.sessions.push(sat,sun);data.days.push(makeDay(data,'2026-12-06'));data.days[0].water[0]=500;
  expect(sat.week).toBe(2);expect(sun.week).toBe(2);const before=structuredClone(data);
  expect(anchorTrainingCycle(data,'2026-12-05')).toBe(true);
  expect(data.sessions[0]).toEqual(before.sessions[0]);
  expect(sun.week).toBe(1);expect(sun.exercises[0].sets[0]).toEqual(before.sessions[1].exercises[0].sets[0]);
  expect(sun.cycleId).toBe(cycleForDate(data,'2026-12-06')!.id);expect(data.days[0].cycleId).toBe(sun.cycleId);expect(data.days[0].water).toEqual(before.days[0].water);
  expect(data.adjustments.filter(a=>a.id==='training-anchor-2026-12-06')).toHaveLength(1);
  const saved=structuredClone(data);expect(anchorTrainingCycle(data,'2026-12-06')).toBe(false);expect(data).toEqual(saved);assertIntegrity(data);
 });
 it('banco existente recebe o novo ciclo uma única vez ao abrir em 05/12',async()=>{
  vi.setSystemTime(new Date('2026-11-24T12:00:00-03:00'));const db=new OaoDatabase('dec06-'+crypto.randomUUID());
  try{await initialize(db);let saved=(await db.state.get('main'))!;expect(saved.data.adjustments.some(a=>a.id==='training-anchor-2026-12-06')).toBe(true);
   expect(schedule(cycleForDate(saved.data,'2026-12-06'),'2026-12-06').week).toBe(1);
   vi.setSystemTime(new Date('2026-12-05T12:00:00-03:00'));await initialize(db);const again=(await db.state.get('main'))!;
   expect(again.data.cycles).toEqual(saved.data.cycles);saved=again;assertIntegrity(saved.data);}finally{await db.delete();vi.useRealTimers();}
 });
});
