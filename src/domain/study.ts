import { programDay } from './programDay';

// Estudar (31/12/2026, proprietário): de segunda a sábado desde o Dia 1 (01/01/2027), com a duração definida por
// faixas de 10 dias da contagem "Dia N". Objetivo final: 8 h por dia.
// Só entram faixas decididas pelo proprietário. Para subir a carga, acrescente uma linha com o primeiro dia
// da faixa (11, 21, 31…) e os minutos; os dias anteriores não mudam. Enquanto não houver faixa nova, vale a última.
export const STUDY_PLAN:readonly {fromDay:number;minutes:number}[]=[{fromDay:1,minutes:120}];
export const STUDY_GOAL_MINUTES=480;
export function studyMinutes(date:string,plan=STUDY_PLAN):number|null {
 const day=programDay(date);if(day===null)return null;
 return plan.filter(p=>p.fromDay<=day).at(-1)?.minutes??null;
}
export function formatStudy(minutes:number){const h=Math.floor(minutes/60),m=minutes%60;return !h?`${m} min`:m?`${h} h ${m} min`:`${h} h`;}
