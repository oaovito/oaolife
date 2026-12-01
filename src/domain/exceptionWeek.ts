// Semana de exceção (proprietário, 30/11 e 01/12/2026): a semana de 01/12 a 06/12 começa na terça.
// Registro hormonal e rotinas (ManCare, Cuidado Casa) andam um dia: cada data cumpre o programa do
// dia da semana indicado. Em 07/12 volta o calendário fixo, e a Barba do domingo passa para essa segunda.
// Treino e cardio têm mapas próprios (TRAINING_EXCEPTIONS, CARDIO_EXCEPTIONS).
export const PROGRAM_WEEKDAY_EXCEPTIONS:Readonly<Record<string,readonly number[]>>={
 '2026-12-01':[1],'2026-12-02':[2],'2026-12-03':[3],'2026-12-04':[4],'2026-12-05':[5],'2026-12-06':[6],'2026-12-07':[1,0]
};
// Dias da semana (0 = domingo) cujo programa vale nesta data.
export function programWeekdays(date:string):readonly number[]{
 return PROGRAM_WEEKDAY_EXCEPTIONS[date]??[new Date(date+'T12:00:00Z').getUTCDay()];
}
