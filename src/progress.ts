import type { WorkoutListReport } from './storage';

export function dayStart(time: number, offset = 0) {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset).getTime();
}

export function weekStart(time: number) {
  return dayStart(time, -((new Date(time).getDay() + 6) % 7));
}

export function historyGroup(time: number, now: number) {
  const day = dayStart(time);
  if (day === dayStart(now)) return 'Hoje';
  if (day === dayStart(now, -1)) return 'Ontem';
  if (day >= weekStart(now) && day <= now) return 'Esta semana';
  return new Date(time).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

export function volumeText(grams: number) {
  if (!Number.isSafeInteger(grams)) {
    return (grams / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 3 }) + ' kg';
  }

  const magnitude = Math.abs(grams);
  const remainder = magnitude % 1000;
  const whole = Math.sign(grams) * ((magnitude - remainder) / 1000);
  const fraction = String(remainder).padStart(3, '0').replace(/0+$/, '');
  return whole.toLocaleString('pt-BR') + (fraction ? ',' + fraction : '') + ' kg';
}

export function durationText(milliseconds: number) {
  const seconds = Math.floor(Math.abs(milliseconds) / 1000);
  const minutes = Math.floor(seconds / 60);
  if (minutes >= 60) return Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min';
  return minutes ? minutes + ' min ' + seconds % 60 + ' s' : seconds + ' s';
}

export function calendarFrequency(entries: Pick<WorkoutListReport, 'endedAt' | 'registered'>[], first: number, next: number) {
  const counts = new Map<number, number>();
  for (const entry of entries) {
    if (entry.endedAt < first || entry.endedAt >= next) continue;
    const day = dayStart(entry.endedAt);
    // Zero mantém o dia consultável mesmo quando só há exercícios pulados.
    counts.set(day, (counts.get(day) ?? 0) + Number(entry.registered > 0));
  }
  const trainingDays = [...counts.values()].filter(count => count > 0).length;
  return { counts, trainingDays };
}

export function periodTotals(entries: WorkoutListReport[]) {
  const days = new Set(entries.map(entry => dayStart(entry.endedAt)));
  const volume = entries.reduce<number | null>((sum, entry) =>
    entry.volume === null ? sum : (sum ?? 0) + entry.volume, null);
  return { days: days.size, volume, records: entries.reduce((sum, entry) => sum + entry.records.length, 0) };
}

export function weeklyTotals(entries: WorkoutListReport[], start: number, end: number) {
  const weeks = new Map<number, WorkoutListReport[]>();
  for (const entry of entries) {
    const week = weekStart(entry.endedAt);
    if (!weeks.has(week)) weeks.set(week, []);
    weeks.get(week)!.push(entry);
  }
  const result = [];
  for (let week = weekStart(start); week < end; week = dayStart(week, 7)) {
    const workouts = weeks.get(week) ?? [];
    result.push({
      start: Math.max(week, start), end: Math.min(dayStart(week, 7), end) - 1,
      sessions: workouts.length, ...periodTotals(workouts),
    });
  }
  return result;
}
