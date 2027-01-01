import { expect, test } from 'vitest';
import { dayProgress, type summaries } from '../domain/daily';
import type { BlockSummary } from '../domain/model';
const b=(done:number,total:number,status:BlockSummary['status']):BlockSummary=>({done,total,status,subtitle:''});
const blocks=(o:Record<string,BlockSummary>)=>o as unknown as ReturnType<typeof summaries>;
test('progresso do dia: módulos valem o mesmo, não programados ficam fora e só o dia completo chega a 1',()=>{
 const off=b(0,0,'Não programado'),done=b(1,1,'Concluído');
 expect(dayProgress(blocks({a:done,b:b(2000,4000,'Em andamento'),c:b(0,0,'Não iniciado'),d:b(0,1,'Não iniciado'),off}))).toBe(.375);
 expect(dayProgress(blocks({a:done,b:done,off}))).toBe(1);
 expect(dayProgress(blocks({a:b(1,1,'Em andamento')}))).toBeLessThan(1);
});
