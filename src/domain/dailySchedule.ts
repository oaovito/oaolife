import { DEFAULT_SCHEDULE, SCHEDULE_2611, scheduleItemSchema, type AppData, type AppSettings, type DailyLog, type ScheduleItem } from './model';
export { DEFAULT_SCHEDULE, SCHEDULE_2611, scheduleItemSchema, type ScheduleItem };
import { addWater, editWater, waterConsumed } from './hydration';
import { setMealConsumed } from './nutrition';

// Rotina diária de alimentação e hidratação (26/11/2026, proprietário). Horário local
// (America/Sao_Paulo). Cada item tem horário, tipo (água/refeição), subtipo (líquida/sólida) e volume.
// O status do dia vem dos próprios registros (água em `hydration.entries`, refeição em `meals`):
// à meia-noite o novo dia começa pendente e os dias anteriores permanecem no histórico.
// Treino (26/11/2026): às 08:00 nos dias com sessão de musculação programada.
export const TRAINING_TIME='08:00';
// Cardio (26/11/2026): domingo às 09:00; nos demais dias às 10:00.
export const CARDIO_TIMES=['09:00','10:00','10:00','10:00','10:00','10:00','10:00'] as const; // domingo..sábado
// Refeição 2 (27/11/2026, proprietário): 11:30 todos os dias, inclusive domingo; a água das 11:30 vai para 12:15.
// Regra da rotina de 26/11 (dias até 05/12/2026); a rotina de 06/12 já traz a Refeição 2 às 11:30.
export const MEAL2_TIME='11:30';
// Rotina reorganizada (05/12/2026, proprietário): vale de 06/12/2026 em diante; dias anteriores mantêm a de 26/11.
export const SCHEDULE_SINCE='2026-12-06';
export const SCHEDULE_UPDATE='rotina-2026-12-06';
const weekday=(date:string)=>new Date(date+'T12:00:00Z').getUTCDay();
export const cardioTime=(date:string)=>CARDIO_TIMES[weekday(date)];
export const hhmm=(min:number)=>`${String(Math.floor(min/60)%24).padStart(2,'0')}:${String(min%60).padStart(2,'0')}`;
export const SCHEDULE_MEALS=4;
export const SCHEDULE_WATER_ML=4000;
// Refeições 1 e 3 são líquidas; 2 e 4, sólidas (plano alimentar de 26/11/2026, FOUR_MEAL_PLAN).
export const mealSubtype=(index:number)=>index%2===0?'Líquida':'Sólida';

export interface ScheduledEntry extends ScheduleItem {meal:number|null;subtype:'Líquida'|'Sólida'|null;label:string;done:boolean;at:string|null}
export const waterEntryId=(item:{id:string})=>`rotina:${item.id}`;

// Ordem cronológica; a n-ésima refeição do dia é a Refeição n do plano.
export function normalizeSchedule(items:ScheduleItem[]):ScheduleItem[]{
 const list=items.map(i=>scheduleItemSchema.parse({...i,ml:i.kind==='water'?i.ml:null})).sort((a,b)=>a.time.localeCompare(b.time)||a.id.localeCompare(b.id));
 if(list.filter(i=>i.kind==='meal').length!==SCHEDULE_MEALS)throw Error(`A rotina precisa de exatamente ${SCHEDULE_MEALS} refeições (plano alimentar fixo).`);
 if(list.some(i=>i.kind==='water'&&i.ml===null))throw Error('Informe o volume de cada horário de água.');
 if(new Set(list.map(i=>i.time)).size!==list.length)throw Error('Dois itens não podem ter o mesmo horário.');
 return list;
}
export const scheduleFor=(settings:Pick<AppSettings,'dailySchedule'>)=>normalizeSchedule(settings.dailySchedule??DEFAULT_SCHEDULE);
// Rotina de uma data. Até 05/12/2026: rotina de 26/11 com a Refeição 2 às 11:30 (MEAL2_TIME); a água
// no mesmo horário passa para o meio do intervalo até o item seguinte (11:30 → 12:15).
// De 06/12/2026 em diante: a rotina configurada (padrão DEFAULT_SCHEDULE), sem deslocamentos.
export function scheduleForDate(settings:Pick<AppSettings,'dailySchedule'>,date:string):ScheduleItem[]{
 if(date>=SCHEDULE_SINCE)return scheduleFor(settings);
 const list=normalizeSchedule(SCHEDULE_2611),meal2=list.filter(i=>i.kind==='meal')[1];
 meal2.time=MEAL2_TIME;
 const sorted=()=>list.sort((a,b)=>a.time.localeCompare(b.time)||(a.kind==='meal'?-1:1));sorted();
 for(let i=0;i<list.length;i++){const it=list[i];if(it!==meal2&&it.time===meal2.time&&it.kind==='water'){const after=list.slice(i+1).find(x=>x.time>meal2.time),limit=after?minutesOf(after.time):minutesOf(meal2.time)+90;it.time=hhmm(Math.floor((minutesOf(meal2.time)+limit)/2/5)*5);sorted();}}
 return list;
}
// Aplica a rotina de 06/12/2026 a quem ainda tem a rotina padrão de 26/11 (com ou sem a Refeição 2
// já às 11:30). Idempotente; marcado em `adjustments`. Registros não mudam: o status vem dos registros
// por id, e os dias anteriores a 06/12 continuam exibidos com a rotina de 26/11.
const sameSchedule=(a:ScheduleItem[],b:ScheduleItem[])=>{const key=(l:ScheduleItem[])=>JSON.stringify([...l].sort((x,y)=>x.id.localeCompare(y.id)).map(i=>[i.id,i.time,i.kind,i.ml]));return key(a)===key(b);};
const LEGACY_DEFAULTS=[SCHEDULE_2611,SCHEDULE_2611.map(i=>i.id==='refeicao-2'?{...i,time:MEAL2_TIME}:i.id==='agua-1130'?{...i,time:'12:15'}:i)];
export function activateDailySchedule(data:Pick<AppData,'settings'|'adjustments'>,at=new Date().toISOString()):boolean{
 const current=data.settings.dailySchedule??SCHEDULE_2611;
 if(!LEGACY_DEFAULTS.some(l=>sameSchedule(current,l)))return false;
 data.settings.dailySchedule=structuredClone(DEFAULT_SCHEDULE);
 if(!data.adjustments.some(a=>a.id===SCHEDULE_UPDATE))data.adjustments.push({id:SCHEDULE_UPDATE,at,kind:'Rotina do dia de 06/12/2026',detail:'Refeições 06:30, 11:30, 15:00 e 19:00; água 06:00, 08:30, 09:30, 11:00, 13:00, 14:30, 16:30 e 18:00. Dias anteriores mantêm a rotina de 26/11.'});
 return true;
}
export function scheduleDay(settings:Pick<AppSettings,'dailySchedule'>,day:DailyLog|undefined,date=day?.id):ScheduledEntry[]{
 let n=0;
 return (date?scheduleForDate(settings,date):scheduleFor(settings)).map((item,i)=>{
  if(item.kind==='meal'){const index=n++,subtype=mealSubtype(index),done=!!day?.meals[index]?.every(Boolean);
   return {...item,meal:index,subtype,label:`Refeição ${index+1} – ${subtype}`,done,at:day?.mealTimes[index]??null};}
  const entry=day?.hydration?.entries.find(e=>e.id===waterEntryId(item));
  return {...item,meal:null,subtype:null,label:`Água · ${item.ml} ml${i===0?' (ao acordar)':''}`,done:!!entry,at:entry?.at??null};
 });
}
// Próximo item pendente, em ordem cronológica.
export const nextPending=(entries:ScheduledEntry[])=>entries.find(e=>!e.done)??null;
export function scheduleProgress(entries:ScheduledEntry[],day:DailyLog|undefined){
 const meals=entries.filter(e=>e.kind==='meal');
 return {waterMl:day?waterConsumed(day):0,waterGoal:SCHEDULE_WATER_ML,mealsDone:meals.filter(e=>e.done).length,mealsTotal:meals.length};
}
// Marca ou desmarca um item no dia. A água entra no registro de líquidos do dia; a refeição, no plano alimentar.
export function toggleScheduleItem(settings:Pick<AppSettings,'dailySchedule'>,day:DailyLog,itemId:string,at=new Date().toISOString()){
 const entry=scheduleDay(settings,day).find(e=>e.id===itemId);if(!entry)throw Error('Item fora da rotina.');
 if(entry.kind==='meal'){setMealConsumed(day,entry.meal!,!entry.done,at);return;}
 if(entry.done)editWater(day,waterEntryId(entry),0);else addWater(day,entry.ml!,waterEntryId(entry),at);
}
// Edição: horário, volume e tipo. Mantém 4 refeições; ids preservados para o histórico dos itens.
export function updateSchedule(settings:AppSettings,items:ScheduleItem[]){settings.dailySchedule=normalizeSchedule(items);}
export function minutesOf(t:string){const [h,m]=t.split(':').map(Number);return h*60+m;}
