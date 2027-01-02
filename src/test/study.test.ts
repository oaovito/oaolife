import { describe, expect, it } from 'vitest';
import { emptyData, makeDay, summaries } from '../domain/daily';
import { appDataSchema } from '../domain/model';
import { routineItems, toggleRoutine } from '../domain/routines';
import { STUDY_PLAN, formatStudy, studyMinutes } from '../domain/study';
import { addDays } from '../domain/training';
import { weekReport } from '../domain/weeklyReport';

// Estudar (31/12/2026, proprietário): segunda a sábado, 2 h por dia do Dia 1 ao Dia 10; próximas faixas a decidir.
describe('Estudar',()=>{
 it('2 h de segunda a sábado nos 10 primeiros dias; domingo e antes do Dia 1 sem estudo',()=>{
  expect(studyMinutes('2026-12-31')).toBeNull();expect(routineItems('estudo','2026-12-31')).toEqual([]);
  expect(summaries(emptyData(),'2026-12-31').estudo.status).toBe('Não programado');
  for(let i=0;i<10;i++)expect(routineItems('estudo',addDays('2027-01-01',i)).map(x=>x.name),`Dia ${i+1}`).toEqual(i===2||i===9?[]:['Estudar 2 h']); // 03/01 e 10/01 são domingos
  expect(summaries(emptyData(),'2027-01-03').estudo.status).toBe('Não programado');
 });
 it('sem faixa nova vale a última; uma faixa nova só muda dali em diante',()=>{
  expect(studyMinutes('2027-01-11')).toBe(STUDY_PLAN.at(-1)!.minutes);
  const next=[...STUDY_PLAN,{fromDay:11,minutes:150}];
  expect(studyMinutes('2027-01-10',next)).toBe(120);expect(studyMinutes('2027-01-11',next)).toBe(150);
  expect([120,150,45].map(formatStudy)).toEqual(['2 h','2 h 30 min','45 min']);
 });
 it('um toque conclui, persiste e conta no relatório; outro toque corrige',()=>{
  const data=emptyData(),day=makeDay(data,'2027-01-01');data.days.push(day);
  expect(summaries(data,day.id).estudo).toMatchObject({status:'Não iniciado',total:1});
  toggleRoutine(day,'estudo','estudo','2027-01-01T20:00:00.000Z');
  expect(summaries(appDataSchema.parse(data),day.id).estudo.status).toBe('Concluído');
  expect(weekReport(data,'2026-12-28','2027-01-01').adherence.estudo).toEqual({done:1,scheduled:1});
  toggleRoutine(day,'estudo','estudo','2027-01-01T20:01:00.000Z');expect(summaries(data,day.id).estudo.status).toBe('Não iniciado');
  expect(()=>toggleRoutine(makeDay(data,'2026-12-31'),'estudo','estudo','2026-12-31T20:00:00.000Z')).toThrow('fora da rotina');
 });
});
