import type { AppData, DailyLog } from './model';
import type { MealSnapshot, Nutrients, NutritionDay, NutritionReference, Protein, CurrentNutritionDay, PreviousNutritionDay, Serving, FruitKey, Chocolate } from './nutritionSchema';
import { LEGACY_MEALS, MEALS, FIVE_MEALS } from './plan';
import references from './nutritionReferences.json' with { type: 'json' };
export const NUTRIENT_KEYS=['kcal','protein','carbs','fat'] as const;
export const DEFAULT_REFERENCES=references as Record<keyof AppData['nutritionOverrides'],NutritionReference>;
export const PROTEINS:Record<Protein,string>={chicken:'Frango',beef:'Carne',fish:'Peixe'};
type NutritionData=Pick<AppData,'nutritionOverrides'>&Partial<Pick<AppData,'foods'|'settings'>>;
export function nutritionReference(data:NutritionData,key:keyof typeof DEFAULT_REFERENCES):NutritionReference {
 if(data.nutritionOverrides[key])return structuredClone(data.nutritionOverrides[key]!);
 const patterns:Record<typeof key,RegExp[]>={milk:[/leite/,/integral/],bread:[/pao/,/frances/],yogurt:[/iogurte/,/grego/],rice:[/arroz/,/branco|polido/,/cozid/],chicken:[/frango/,/peito/,/cozid|grelhad|assad/],beef:[/patinho/,/grelhad|cozid/],fish:[/tilapia/,/grelhad/],nescau:[/nescau/],toddy:[/toddy/],banana:[/banana/,/prata/],apple:[/maca/,/fuji/],orange:[/laranja/,/pera/],greekNatural:[/iogurte/,/grego/,/natural/],skimMilk:[/leite/,/desnatado/],skimPowder:[/leite/,/po/,/desnatado/],oats:[/aveia/],plainRice:[/arroz/,/cozid/,/sem oleo/],vegetables:[/legumes/],oliveOil:[/azeite/,/oliva/]};
 const base=DEFAULT_REFERENCES[key];
 const registered=[...(data.foods??[])].reverse().find(f=>{
  const name=(f.name+' '+f.brand).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  return f.certainty==='confirmado'&&!!f.source.trim()&&f.unit===base.unit&&patterns[key].every(p=>p.test(name))&&NUTRIENT_KEYS.every(k=>f[k]!==null);
 });
 if(registered)return {...structuredClone(base),name:registered.name,quantity:registered.quantity,nutrients:{kcal:registered.kcal,protein:registered.protein,carbs:registered.carbs,fat:registered.fat},source:registered.source,certainty:'confirmado',note:'Referência confirmada do cadastro nutricional deste dispositivo. '+(key==='bread'?'Peso unitário de referência: 50 g; ajuste se necessário.':'')};
 return structuredClone(base);
}

export function addNutrients(values:Nutrients[]):Nutrients {
 return Object.fromEntries(NUTRIENT_KEYS.map(key=>[key,values.some(v=>v[key]===null)?null:values.reduce((sum,v)=>sum+(v[key]??0),0)])) as Nutrients;
}
export function mealNutrients(meal:MealSnapshot):Nutrients {
 return addNutrients(meal.foods.map(f=>Object.fromEntries(NUTRIENT_KEYS.map(key=>[key,f.reference.nutrients[key]===null||f.quantity===null?null:f.reference.nutrients[key]!*f.quantity/f.reference.quantity])) as Nutrients));
}
export function createPreviousNutrition(data:NutritionData,protein:Protein='chicken'):PreviousNutritionDay {
 const ref=(key:keyof typeof DEFAULT_REFERENCES)=>nutritionReference(data,key);
 const food=(key:keyof typeof DEFAULT_REFERENCES,quantity:number,label:string)=>({key,quantity,label,unit:ref(key).unit,reference:ref(key)});
 const bread=ref('bread');
 const breakfast=[food('milk',500,'500 ml de leite integral'),food('bread',2*(bread.gramsPerUnit??50),'2 pães franceses')];
 const yogurt=[food('yogurt',200,'200 g de iogurte Itambé Grego Flocos')];
 const foods=[breakfast,yogurt,breakfast,yogurt,[food('rice',200,'200 g de arroz branco cozido'),food(protein,200,`200 g de ${protein==='chicken'?'peito de frango':protein==='beef'?'carne bovina':'peixe'}`)]];
 return {version:'five-meals-1',protein,plan:foods.map((f,i)=>({title:FIVE_MEALS[i].title,foods:structuredClone(f)})),consumed:Array(5).fill(null)};
}

export function serving(data:NutritionData,key:keyof typeof DEFAULT_REFERENCES,quantity:number|null,label?:string):Serving {
 const reference=nutritionReference(data,key);
 return {key,quantity,unit:reference.unit,reference,label:label??`${quantity??'Quantidade a informar'} ${reference.unit} de ${reference.name}`};
}
export function createFiveMealNutrition(data:NutritionData,protein:Protein='chicken'):CurrentNutritionDay {
 const chocolateGrams=nutritionReference(data,'nescau').gramsPerUnit;
 return {version:'five-meals-2',protein,lunchProtein:'chicken',chocolate:'nescau',chocolateGrams,fruitPlan:null,fruitEntries:[],plan:[
  {title:'Refeição 1',foods:[serving(data,'yogurt',200),serving(data,'bread',2*(nutritionReference(data,'bread').gramsPerUnit??50),'2 pães franceses')]},
  {title:'Refeição 2',foods:[serving(data,'chicken',200),serving(data,'rice',200)]},
  {title:'Refeição 3',foods:[serving(data,'milk',500,'500 ml de leite integral'),serving(data,'nescau',chocolateGrams,'1 colher de sopa de Nescau')]},
  {title:'Refeição 4',foods:[]},
  {title:'Refeição 5',foods:[serving(data,protein,200),serving(data,'rice',200)]},
 ],consumed:Array(5).fill(null)};
}
export function mealsForDay(day:DailyLog) {
 return day.nutrition?day.nutrition.plan.map((m,i)=>({id:`m${i+1}`,title:m.title,foods:(day.nutrition!.consumed[i]?.meal??m).foods.map(f=>f.label)})):LEGACY_MEALS;
}
function current(day:DailyLog):CurrentNutritionDay {
 if(day.nutrition?.version!=='five-meals-2')throw Error('Esta operação pertence ao plano atual. O histórico foi preservado.');
 return day.nutrition;
}
export function setMealConsumed(day:DailyLog,index:number,consumed:boolean,at=new Date().toISOString()) {
 if(index<0||index>=day.meals.length)throw Error('Refeição inválida.');
 if(day.meals[index].every(Boolean)===consumed)return;
 const n=day.nutrition;
 if(n?.version==='five-meals-2'&&index===3){
  if(consumed&&!n.fruitEntries.length)throw Error('Registre as frutas consumidas antes de concluir.');
  n.fruitEntries.forEach(f=>{f.counted=consumed;});
 }
 day.meals[index]=day.meals[index].map(()=>consumed);day.mealTimes[index]=consumed?at:null;
 syncMealRecord(day,index,at);
}
export function syncMealRecord(day:DailyLog,index:number,at=new Date().toISOString()) {
 const n=day.nutrition;if(!n)return;
 if(day.meals[index].every(Boolean)) {
  const meal=n.version==='five-meals-2'&&index===3?{title:'Refeição 4',foods:n.fruitEntries.filter(f=>f.counted).map(f=>f.serving)}:n.plan[index];
  n.consumed[index]??={at,meal:structuredClone(meal)};
 }else n.consumed[index]=null;
}
export function chooseProtein(day:DailyLog,protein:Protein,data:NutritionData,index:1|4=4) {
 const n=day.nutrition;if(!n||n.version==='four-meals-1')throw Error('O plano oficial mantém as quantidades e proteínas definidas.');
 if(n.version==='five-meals-1'){
  if(index!==4)throw Error('Este plano histórico não possui seletor na refeição 2.');
  n.protein=protein;n.plan[4]=createPreviousNutrition(data,protein).plan[4];
 }else{
  if(index===1)n.lunchProtein=protein;else n.protein=protein;
  n.plan[index]={title:`Refeição ${index+1}`,foods:[serving(data,protein,200),serving(data,'rice',200)]};
 }
 if(!n.consumed[index]){day.meals[index]=[false,false];day.mealTimes[index]=null;}
}
export function chooseChocolate(day:DailyLog,chocolate:Chocolate,data:NutritionData,grams=nutritionReference(data,chocolate).gramsPerUnit) {
 const n=current(day);if(grams!==null&&(!Number.isFinite(grams)||grams<=0))throw Error('Informe um peso positivo para a colher.');
 n.chocolate=chocolate;n.chocolateGrams=grams;n.plan[2]={title:'Refeição 3',foods:[serving(data,'milk',500,'500 ml de leite integral'),serving(data,chocolate,grams,`1 colher de sopa de ${chocolate==='nescau'?'Nescau':'Toddy'}${grams===null?'':` (${grams} g)`}`)]};
 if(!n.consumed[2]){day.meals[2]=[false,false];day.mealTimes[2]=null;}
}
export function addFruit(day:DailyLog,data:NutritionData,key:FruitKey,quantity:number,unit:'g'|'unidade',planned=false,id:string=crypto.randomUUID(),at=new Date().toISOString()) {
 const n=current(day);if(!Number.isFinite(quantity)||quantity<=0)throw Error('Informe uma quantidade positiva.');
 if(!planned&&n.consumed[3])throw Error('Desfaça a conclusão para corrigir as frutas.');
 const ref=nutritionReference(data,key);if(unit==='unidade'&&!ref.gramsPerUnit)throw Error('Informe o peso em gramas ou cadastre o peso unitário.');
 const grams=unit==='g'?quantity:quantity*ref.gramsPerUnit!;
 const food=serving(data,key,grams,`${quantity} ${unit==='g'?'g':quantity===1?'unidade':'unidades'} de ${ref.name}${unit==='unidade'?` (${grams} g de referência)`:''}`);
 if(planned){n.fruitPlan??=[];n.fruitPlan.push(food);n.plan[3].foods=structuredClone(n.fruitPlan);}
 else if(!n.fruitEntries.some(f=>f.id===id)){n.fruitEntries.push({id,at,serving:food,counted:true});}
}
export function removeFruit(day:DailyLog,id:string) {
 const n=current(day);if(n.consumed[3])throw Error('Desfaça a conclusão para corrigir as frutas.');
 n.fruitEntries=n.fruitEntries.filter(f=>f.id!==id);
}
export function clearFruitPlan(day:DailyLog) {const n=current(day);n.fruitPlan=null;n.plan[3].foods=[];}
export function refreshNutritionPlan(day:DailyLog,data:NutritionData) {
 const n=day.nutrition;if(!n)return;if(n.version==='four-meals-1'){const base=createNutrition(data,day.id,OFFICIAL_MEAL_PLANS.find(p=>isPlanLayout(n.plan,p))??mealPlanFor(day.id));n.plan=base.plan;return;}if(n.version!=='five-meals-2')return;
 const checks=structuredClone(day.meals),times=[...day.mealTimes];
 const base=createFiveMealNutrition(data,n.protein);n.plan[0]=base.plan[0];
 chooseProtein(day,n.lunchProtein,data,1);chooseProtein(day,n.protein,data,4);chooseChocolate(day,n.chocolate,data,n.chocolateGrams);
 day.meals=checks;day.mealTimes=times;
 // Fruit quantities and their references stay explicit; they are never inferred.
}
function consumedMeals(n:NutritionDay):MealSnapshot[] {
 const result=n.consumed.flatMap((r,i)=>r&&!(n.version==='five-meals-2'&&i===3)?[r.meal]:[]);
 if(n.version==='five-meals-2')result.push({title:'Frutas registradas',foods:n.fruitEntries.filter(f=>f.counted).map(f=>f.serving)});
 return result;
}
export function nutritionTotals(day:DailyLog) {
 const n=day.nutrition;if(!n)return null;
 const fruitUnplanned=n.version==='five-meals-2'&&n.fruitPlan===null;
 const subtotal=addNutrients(n.plan.map(mealNutrients));
 const unknown={kcal:null,protein:null,carbs:null,fat:null};
 const planned=fruitUnplanned?{...unknown}:subtotal;
 const archivedUnknown=!!day.previousNutrition&&(day.previousNutrition.meals.some(m=>m.some(Boolean))||!!day.previousNutrition.declaration);
 const allConsumed=[...consumedMeals(n),...day.archivedNutrition.flatMap(a=>consumedMeals(a.nutrition))];
 const consumed=archivedUnknown?{...unknown}:addNutrients(allConsumed.map(mealNutrients));
 const knownPlanned=n.plan.flatMap(m=>m.foods).reduce((sum,f)=>sum+(mealNutrients({title:'',foods:[f]}).kcal??0),0);
 const knownConsumed=allConsumed.flatMap(m=>m.foods).reduce((sum,f)=>sum+(mealNutrients({title:'',foods:[f]}).kcal??0),0);
 const complete=planned.kcal!==null&&consumed.kcal!==null;
 return {planned,subtotal,consumed,knownPlanned,knownConsumed,archivedUnknown,fruitUnplanned,remaining:complete?Math.max(0,planned.kcal!-consumed.kcal!):null,excess:complete?Math.max(0,consumed.kcal!-planned.kcal!):null,progress:complete?(planned.kcal!>0?consumed.kcal!/planned.kcal!*100:0):null,done:n.consumed.filter(Boolean).length};
}
export function activateNutrition(data:AppData,date:string) {
 const day=data.days.find(d=>d.id===date);if(!day||day.nutrition?.version==='four-meals-1')return;
 if(day.nutrition)day.archivedNutrition.push({nutrition:structuredClone(day.nutrition),meals:structuredClone(day.meals),mealTimes:[...day.mealTimes],declaration:day.declarations.meals??null});
 else day.previousNutrition??={meals:structuredClone(day.meals),mealTimes:[...day.mealTimes],declaration:day.declarations.meals??null};
 day.nutrition=createNutrition(data,day.id);day.meals=MEALS.map(m=>m.foods.map(()=>false));day.mealTimes=Array(4).fill(null);delete day.declarations.meals;
}

// Plano alimentar (26/11/2026): sem azeite e legumes no almoço e no jantar; aveia 30 g
// nas duas refeições líquidas. O plano de 21/11/2026 fica nos registros dos dias em que valeu.
// DADO PESSOAL: plano alimentar individual. Migrar para repositório privado (docs/PERSONAL_DATA_INVENTORY.md).
// Vigente desde 06/12/2026 (proprietário, 05/12/2026): a última refeição antes de dormir (Refeição 4) tem o
// maior volume de arroz. O arroz das sólidas foi trocado (250 g ↔ 200 g); alimentos e totais diários iguais.
export const FOUR_MEAL_PLAN:[keyof typeof DEFAULT_REFERENCES,number][][]=[
 [['greekNatural',200],['skimMilk',300],['skimPowder',40],['oats',30]],
 [['chicken',200],['plainRice',200]],
 [['greekNatural',200],['skimMilk',300],['skimPowder',40],['oats',30]],
 [['beef',180],['plainRice',250]],
];
export const MEAL_PLAN_SINCE='2026-12-06';
// DADO PESSOAL: plano alimentar individual (26/11 a 05/12/2026). Migrar para repositório privado (docs/PERSONAL_DATA_INVENTORY.md).
export const FOUR_MEAL_PLAN_2611:[keyof typeof DEFAULT_REFERENCES,number][][]=[
 [['greekNatural',200],['skimMilk',300],['skimPowder',40],['oats',30]],
 [['chicken',200],['plainRice',250]],
 [['greekNatural',200],['skimMilk',300],['skimPowder',40],['oats',30]],
 [['beef',180],['plainRice',200]],
];
// Plano oficial de uma data (sem data: o vigente).
export const mealPlanFor=(date?:string)=>date!==undefined&&date<MEAL_PLAN_SINCE?FOUR_MEAL_PLAN_2611:FOUR_MEAL_PLAN;
// DADO PESSOAL: plano alimentar individual (21/11). Migrar para repositório privado (docs/PERSONAL_DATA_INVENTORY.md).
export const FOUR_MEAL_PLAN_2111:[keyof typeof DEFAULT_REFERENCES,number][][]=[
 [['greekNatural',200],['skimMilk',300],['skimPowder',40],['oats',50]],
 [['chicken',200],['plainRice',250],['vegetables',150],['oliveOil',10]],
 [['greekNatural',200],['skimMilk',300],['skimPowder',40],['oats',30]],
 [['beef',180],['plainRice',200],['vegetables',150],['oliveOil',5]],
];
export const OFFICIAL_MEAL_PLANS=[FOUR_MEAL_PLAN,FOUR_MEAL_PLAN_2611,FOUR_MEAL_PLAN_2111];
const layout=(plan:{foods:{key:string;quantity:number|null}[]}[])=>JSON.stringify(plan.map(m=>m.foods.map(f=>[f.key,f.quantity])));
export const isPlanLayout=(plan:{foods:{key:string;quantity:number|null}[]}[],ref:typeof FOUR_MEAL_PLAN)=>layout(plan)===JSON.stringify(ref);
// Troca o plano de 21/11 pelo vigente nos dias de hoje em diante. Refeições já consumidas
// mantêm o registro (snapshot) do que foi comido; as demais passam ao plano novo. Idempotente.
// Plano de 06/12/2026: dias de 06/12 em diante ainda no plano de 26/11 passam ao vigente se nenhuma
// refeição foi registrada (evita somar 250 g de arroz duas vezes no mesmo dia).
export function activateMealPlan(data:AppData,date:string):boolean {
 let changed=false;
 for(const day of data.days){
  const n=day.nutrition;if(day.id<date||n?.version!=='four-meals-1')continue;
  const target=mealPlanFor(day.id);
  if(isPlanLayout(n.plan,FOUR_MEAL_PLAN_2111)){
   const next=createNutrition(data,day.id).plan;
   n.plan=next;
   next.forEach((m,i)=>{if(!n.consumed[i])day.meals[i]=m.foods.map(()=>false);});
   changed=true;
  }else if(target===FOUR_MEAL_PLAN&&isPlanLayout(n.plan,FOUR_MEAL_PLAN_2611)&&!n.consumed.some(Boolean)&&!day.meals.some(m=>m.some(Boolean))){
   n.plan=createNutrition(data,day.id).plan;changed=true;
  }
 }
 return changed;
}
export function createNutrition(data:NutritionData,date?:string,keys=mealPlanFor(date)):import('./nutritionSchema').FourMealNutritionDay {
 return {version:'four-meals-1',calorieGoal:data.settings?.calorieGoal??2000,proteinGoal:data.settings?.proteinGoal??190,protein:'beef',plan:keys.map((foods,i)=>({title:MEALS[i].title,foods:foods.map(([key,quantity],j)=>serving(data,key,quantity,MEALS[i].foods[j]))})),consumed:Array(4).fill(null)};
}
export function knownNutrients(meals:MealSnapshot[]):Nutrients {
 return Object.fromEntries(NUTRIENT_KEYS.map(k=>[k,meals.flatMap(m=>m.foods).reduce((sum,f)=>sum+(mealNutrients({title:'',foods:[f]})[k]??0),0)])) as Nutrients;
}
