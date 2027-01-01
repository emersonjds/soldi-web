type Month = [year: number, month: number];

const pad = (value: number) => String(value).padStart(2, "0");
const lastDay = ([year, month]: Month) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const clamped = (month: Month, day: number) => `${month[0]}-${pad(month[1])}-${pad(Math.min(day, lastDay(month)))}`;
const next = ([year, month]: Month): Month => (month === 12 ? [year + 1, 1] : [year, month + 1]);
const monthOf = (date: string): Month => [Number(date.slice(0, 4)), Number(date.slice(5, 7))];

const closesIn = (date: string, closingDay: number) => {
  const own = monthOf(date);
  return date < clamped(own, closingDay) ? own : next(own);
};

/** D28: the day the fatura a spend on `date` joins closes; a spend on that day joins the next one. */
export const faturaCloses = (date: string, closingDay: number) => clamped(closesIn(date, closingDay), closingDay);

/** `month` is `YYYY-MM`. */
export const dueIn = (month: string, dueDay: number) => clamped(monthOf(month), dueDay);

/** D28, mirror of `bills::domain::fatura_due`: the due date of the fatura a spend on `date` joins. */
export const faturaDue = (date: string, closingDay: number, dueDay: number) => {
  const closes = closesIn(date, closingDay);
  return clamped(dueDay > closingDay ? closes : next(closes), dueDay);
};
