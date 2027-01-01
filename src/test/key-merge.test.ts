import { describe, expect, it } from 'vitest';
import { emptyData, makeDay, summaries } from '../domain/daily';
import { anchorTrainingCycle, cycleForDate, makeWorkout } from '../domain/training';
import { migrateV9 } from '../domain/migrations';
import { assertIntegrity } from '../storage/db';
import { appDataSchema } from '../domain/model';
import { mergeRecords } from '../storage/mergeRecords';
import { generateCode, joinChunks, splitChunks } from '../storage/sync';
import { decodeHandle, encodeHandle } from '../storage/passkey';
import { toggleRoutine } from '../domain/routines';
import { setMealConsumedAll } from '../../e2e/seed';

const at='2027-01-02T12:00:00.000Z';
function install(){const data=emptyData();anchorTrainingCycle(data,'2027-01-02');migrateV9(data,'2027-01-02');return data;}
const water=(id:string)=>({id,ml:500,at});
const valid=(d:ReturnType<typeof install>)=>{const p=appDataSchema.parse(d);expect(()=>assertIntegrity(p)).not.toThrow();return p;};

describe('junção de registros entre instalações',()=>{
 it('soma dias, mantém o bloco mais adiantado de cada lado no mesmo dia e as configurações do histórico maior',()=>{
  const old=install(),fresh=install();old.settings.bottleVolume=750;
  for(const d of ['2026-12-30','2026-12-31','2027-01-01'])old.days.push(makeDay(old,d));
  const a=old.days[2],b=makeDay(fresh,'2027-01-01');fresh.days.push(b,makeDay(fresh,'2027-01-02'));
  setMealConsumedAll(a);a.hydration!.entries.push(water('w1'));toggleRoutine(a,'casa','louca',at);
  b.hydration!.entries.push(water('w1'),water('w2'));toggleRoutine(b,'casa','lixo',at);
  for(const merged of [mergeRecords(old,fresh),mergeRecords(fresh,old)]){
   valid(merged);expect(merged.days.map(d=>d.id)).toEqual(['2026-12-30','2026-12-31','2027-01-01','2027-01-02']);
   const day=merged.days[2];expect(day.hydration!.entries.map(e=>e.id)).toEqual(['w1','w2']);expect(day.meals.flat().every(Boolean)).toBe(true);
   expect(summaries(merged,'2027-01-01').casa.done).toBe(2);expect(merged.settings.bottleVolume).toBe(750);
   expect(merged.days.every(d=>d.cycleId===(cycleForDate(merged,d.id)?.id??null))).toBe(true);
  }
  expect(a.hydration!.entries).toHaveLength(1);
 });
 it('treino, peso e registro hormonal: sem duplicar, com a sessão mais completa religada ao ciclo certo',()=>{
  const old=install(),fresh=install();for(const d of ['2027-01-02','2026-12-31'])old.days.push(makeDay(old,d));
  const s1=makeWorkout(old,'2027-01-02')!,s2=makeWorkout(fresh,'2027-01-02')!;expect(s1.cycleId).not.toBe(s2.cycleId);
  s1.exercises[0].sets[0].done=true;for(const v of s2.exercises[0].sets)v.done=true;s2.exercises[0].sets[0].load=40;old.sessions.push(s1);fresh.sessions.push(s2);
  const m=(id:string,weight:number|null,waist:number|null)=>({id,date:'2026-12-27',weight,waist,systolic:null,diastolic:null,restingHR:null,body:'',notes:''});
  old.measurements.push(m('a',84,null));fresh.measurements.push(m('b',null,90));
  const log=(id:string)=>({id,date:'2026-12-31',week:1,entryId:'e1',substance:'Teste',doseMg:1,notes:'',at});old.hormonalLogs.push(log('x'));fresh.hormonalLogs.push(log('y'));
  const merged=valid(mergeRecords(old,fresh));
  expect(merged.sessions).toHaveLength(1);expect(merged.sessions[0]).toMatchObject({id:s1.id,cycleId:s1.cycleId});expect(merged.sessions[0].exercises[0].sets[0].load).toBe(40);
  expect(merged.measurements).toMatchObject([{weight:84,waist:90}]);expect(merged.hormonalLogs).toHaveLength(1);
 });
 it('juntar duas vezes não muda o resultado',()=>{const a=install(),b=install();a.days.push(makeDay(a,'2027-01-01'));b.days.push(makeDay(b,'2027-01-02'));const once=mergeRecords(a,b);expect(mergeRecords(once,b)).toEqual(once);});
});

describe('chave e fotos grandes',()=>{
 it('o identificador da passkey carrega o código e recusa chaves de outro app',()=>{
  const code=generateCode(),h=encodeHandle(code);expect(h.length).toBeLessThanOrEqual(64);expect(decodeHandle(h.buffer)).toBe(code);
  expect(()=>decodeHandle(new TextEncoder().encode('outro').buffer)).toThrow(/não é do oaolife/);expect(()=>decodeHandle(null)).toThrow();
 });
 it('divide e remonta em qualquer ordem; envio pela metade não impede os demais',()=>{
  const big=crypto.getRandomValues(new Uint8Array(1000)),small=new Uint8Array([1,2,3]);expect(splitChunks(small,300)).toEqual([small]);
  const chunks=splitChunks(big,300) as Uint8Array<ArrayBuffer>[];expect(chunks).toHaveLength(4);
  expect(joinChunks([chunks[2],small,chunks[0],chunks[3],chunks[1]])).toEqual({files:[small,big],incomplete:0});
  expect(joinChunks([small,chunks[0]])).toEqual({files:[small],incomplete:1});
 });
});
