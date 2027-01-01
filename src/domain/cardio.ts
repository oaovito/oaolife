import type { AppData, CardioSession } from './model';
import { addDays, now } from './training';

// Domingo a sábado. Prescrição rígida definida pelo proprietário (26/11/2026):
// segunda, terça, quinta, sexta e domingo, 60 min cada (5 × 60 = 300 min/semana). Quarta e sábado sem cardio.
// Independente do reagendamento da musculação.
export const CARDIO_SESSION_MINUTES = 60;
export const CARDIO_MINUTES = [60,60,60,null,60,60,null] as const;
export const CARDIO_WEEKLY_MINUTES = CARDIO_MINUTES.reduce<number>((n,m)=>n+(m??0),0); // 300
export const CARDIO_DAY_NAMES = 'segunda, terça, quinta, sexta e domingo';
// Exceções pontuais ordenadas pelo proprietário. Valem só nas datas listadas (prescrição fixa por dia);
// fora delas volta a regra semanal. Dias já registrados de hoje em diante são ajustados por reconcileCardioPlan.
export interface CardioException {id:string;from:string;to:string;days:string;minutes:Record<string,number|null>}
export const CARDIO_EXCEPTIONS:readonly CardioException[]=[
 // Semana de exceção (proprietário, 30/11/2026): começa na terça 01/12 e termina no domingo 06/12; segunda 30/11
 // fica fora dela. O volume semanal (300 min) vai para terça, quarta, sexta e sábado: 75 min cada.
 {id:'cardio-2026-12-01',from:'2026-12-01',to:'2026-12-06',days:'terça, quarta, sexta e sábado, 75 min cada',
  minutes:{'2026-11-30':null,'2026-12-01':75,'2026-12-02':75,'2026-12-03':null,'2026-12-04':75,'2026-12-05':75,'2026-12-06':null}},
 // Dia 1 sem cardio (proprietário, 01/01/2027): academia fechada; treino e cardio são feitos lá. Só essa data, sem compensação.
 {id:'cardio-2027-01-01',from:'2027-01-01',to:'2027-01-01',days:'sem cardio, academia fechada',minutes:{'2027-01-01':null}},
];
// from/to: período exibido; minutes: datas afetadas (podem incluir dias vizinhos que ficam sem cardio).
export function cardioException(date:string):CardioException|null { return CARDIO_EXCEPTIONS.find(x=>Object.hasOwn(x.minutes,date))??null; }
export function cardioTarget(date:string):number|null {
 const exception=cardioException(date);if(exception)return exception.minutes[date];
 return CARDIO_MINUTES[new Date(date+'T12:00:00Z').getUTCDay()];
}
const weekStartOf=(date:string)=>addDays(date,-((new Date(date+'T12:00:00Z').getUTCDay()+6)%7));
// Total prescrito da semana (segunda a domingo) já com as exceções.
export function weeklyCardioTarget(date:string):number { const start=weekStartOf(date);return Array.from({length:7},(_,i)=>cardioTarget(addDays(start,i))??0).reduce((a,n)=>a+n,0); }
// Exceção que toca a semana (segunda a domingo) da data, para exibir o aviso.
export function weekCardioException(date:string):CardioException|null { const start=weekStartOf(date);return CARDIO_EXCEPTIONS.find(x=>x.to>=start&&x.from<=addDays(start,6))??null; }
export function reconcileCardioPlan(data:AppData,today:string):boolean {
 const changed:string[]=[];
 for(const day of data.days)if(day.id>=today&&day.cardio.planVersion==='weekly-360'&&day.cardio.status!=='complete'&&day.cardio.planned!==cardioTarget(day.id)){applyCardioPlan(day.cardio,day.id);changed.push(day.id);}
 for(const x of CARDIO_EXCEPTIONS){const marker=`cardio-exception-${x.id}`;
  const hit=changed.filter(d=>Object.hasOwn(x.minutes,d));
  if(hit.length&&!data.adjustments.some(a=>a.id===marker))data.adjustments.push({id:marker,at:now(),kind:'Cardio: exceção da semana',detail:`${x.from} a ${x.to}: ${x.days}. Dias ajustados: ${hit.join(', ')}; tempo registrado preservado.`});}
 return changed.length>0;
}
export function cardioSeconds(c:CardioSession,clock=Date.now()) {
 return Math.max(0,Math.floor(c.elapsed+(c.runningSince===null?0:Math.max(0,clock-c.runningSince)/1000)));
}
// A velocidade mínima só se aplica à esteira; outras modalidades não ficam bloqueadas.
export function speedRuleMet(c:CardioSession) { return c.minimumSpeed===null||c.mode!=='Esteira'||(c.speed!==null&&c.speed>=c.minimumSpeed); }
export function cardioGoalReached(c:CardioSession,clock=Date.now()) {
 return c.planned!==null&&cardioSeconds(c,clock)>=c.planned*60&&speedRuleMet(c);
}
export function applyCardioPlan(c:CardioSession,date:string) {
 c.planned=cardioTarget(date);c.minimumSpeed=5;c.mode='Esteira';c.planVersion='weekly-360';
 if(c.runningSince===null)c.status=cardioGoalReached(c)?'complete':c.elapsed>0&&c.planned!==null?'partial':'idle';
}
export function weeklyCardio(data:AppData,date:string,clock=Date.now()) {
 const start=weekStartOf(date),target=weeklyCardioTarget(date);
 const days=Array.from({length:7},(_,i)=>{
  const id=addDays(start,i),day=data.days.find(d=>d.id===id),planned=cardioTarget(id);
  const actual=day?cardioSeconds(day.cardio,clock)/60:0;
  return {date:id,planned,actual,credited:planned===null?0:Math.min(planned,actual),complete:planned!==null&&!!day&&cardioGoalReached(day.cardio,clock)};
 });
 // Prescrição rígida: só conta o tempo de cada dia programado, até a meta daquele dia.
 // Minutos extras ou em dias sem cardio ficam registrados (actual), mas não compensam outro dia.
 const actual=days.reduce((n,d)=>n+d.actual,0),credited=days.reduce((n,d)=>n+d.credited,0);
 const scheduled=days.filter(d=>d.planned!==null),done=scheduled.filter(d=>d.complete).length;
 return {start,end:addDays(start,6),planned:target,actual,credited,remaining:Math.max(0,target-credited),reached:done===scheduled.length,sessions:{done,total:scheduled.length},days};
}
