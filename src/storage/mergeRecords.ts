import { blockKeys, type AppData, type DailyLog, type WorkoutSession } from '../domain/model';
import { summaries } from '../domain/daily';
import { cycleForDate, cycleEnd } from '../domain/training';

// Junta os registros de duas instalações sem descartar nenhum dia. A base é a que tem mais dias
// registrados (dela vêm configurações e ciclos); da outra entram os dias ausentes e, no mesmo dia,
// cada bloco que estiver mais adiantado. As duas versões originais ficam em db.snapshots e na nuvem.

const FIELDS={
 water:['hydration','water','waterTargets'],
 meals:['nutrition','meals','mealTimes','archivedNutrition','previousNutrition'],
 cardio:['cardio'],
 mobility:['mobility'],
} as const satisfies Record<string,readonly (keyof DailyLog)[]>;

function mergeDay(base:AppData,a:DailyLog,other:AppData,b:DailyLog):DailyLog{
 const out=structuredClone(a),from=summaries(base,a.id),to=summaries(other,b.id);
 for(const key of Object.keys(FIELDS) as (keyof typeof FIELDS)[])if(to[key].done>from[key].done)for(const f of FIELDS[key])Object.assign(out,{[f]:structuredClone(b[f])});
 for(const [id,r] of Object.entries(b.routines))if(r.done&&!out.routines[id]?.done)out.routines[id]={...r};
 for(const k of blockKeys)if(b.declarations[k]&&!out.declarations[k])out.declarations[k]={...b.declarations[k]!};
 out.recorded=[...new Set([...out.recorded,...b.recorded])];
 const r=out.recovery,s=b.recovery;
 out.recovery={sleep:r.sleep??s.sleep,fatigue:r.fatigue??s.fatigue,soreness:r.soreness??s.soreness,pain:r.pain??s.pain,jointPain:r.jointPain||s.jointPain,symptoms:r.symptoms||s.symptoms,notes:r.notes||s.notes};
 return out;
}
const doneSets=(s:WorkoutSession)=>s.exercises.reduce((n,e)=>n+e.sets.filter(v=>v.done).length,0);
const addMissing=<T extends {id:string}>(into:T[],items:T[])=>{for(const i of items)if(!into.some(x=>x.id===i.id))into.push(structuredClone(i));};

export function mergeRecords(x:AppData,y:AppData):AppData{
 const [base,other]=y.days.length>x.days.length?[y,x]:[x,y],out=structuredClone(base);
 for(const c of other.cycles)if(!out.cycles.some(k=>k.id===c.id||(c.start<=cycleEnd(k)&&cycleEnd(c)>=k.start)))out.cycles.push(structuredClone(c));
 for(const day of other.days){
  const i=out.days.findIndex(d=>d.id===day.id);
  if(i>=0)out.days[i]=mergeDay(base,base.days.find(d=>d.id===day.id)!,other,day);
  else out.days.push({...structuredClone(day),cycleId:cycleForDate(out,day.id)?.id??null});
 }
 for(const s of other.sessions){
  const cycle=cycleForDate(out,s.date),i=out.sessions.findIndex(k=>k.date===s.date);
  if(i>=0&&doneSets(s)<=doneSets(out.sessions[i]))continue;
  const place=i>=0?{id:out.sessions[i].id,cycleId:out.sessions[i].cycleId}:cycle?{id:`${cycle.id}:${s.date}`,cycleId:cycle.id}:null;
  if(!place)throw Error(`O treino de ${s.date} não tem ciclo correspondente. Nenhum dado foi alterado.`);
  if(i>=0){out.sessions[i]={...structuredClone(s),...place};out.decisions=out.decisions.filter(d=>d.sessionId!==place.id);}
  else out.sessions.push({...structuredClone(s),...place});
  for(const d of other.decisions)if(d.sessionId===s.id&&!out.decisions.some(k=>k.id===d.id))out.decisions.push({...d,sessionId:place.id,cycleId:place.cycleId});
 }
 for(const m of other.measurements){
  const same=out.measurements.find(k=>k.id===m.id||k.date===m.date);
  if(!same){out.measurements.push({...m});continue;}
  for(const k of ['weight','waist','systolic','diastolic','restingHR'] as const)same[k]??=m[k];
  same.body||=m.body;same.notes||=m.notes;
 }
 for(const h of other.hormonalLogs)if(!out.hormonalLogs.some(k=>k.id===h.id||(k.date===h.date&&k.entryId===h.entryId)))out.hormonalLogs.push({...h});
 addMissing(out.photos,other.photos);addMissing(out.foods,other.foods);addMissing(out.recipes,other.recipes);addMissing(out.adjustments,other.adjustments);
 out.mobility??=structuredClone(other.mobility);
 out.days.sort((a,b)=>a.id.localeCompare(b.id));out.sessions.sort((a,b)=>a.date.localeCompare(b.date));
 return out;
}
