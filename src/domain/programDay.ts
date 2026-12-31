// Contagem de dias (proprietário, 31/12/2026): Dia 1 = 01/01/2027, contínua e sem reinício. É só a numeração:
// as atividades de cada data continuam as do seu dia da semana (Dia 1 = sexta, Dia 2 = sábado…).
export const DAY_ONE='2027-01-01';
export function programDay(date:string):number|null {
 return date<DAY_ONE?null:Math.round((+new Date(date+'T12:00:00Z')-+new Date(DAY_ONE+'T12:00:00Z'))/86400000)+1;
}
