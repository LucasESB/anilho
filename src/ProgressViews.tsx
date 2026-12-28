import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Trophy from 'lucide-react-native/icons/trophy';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Touch, Button, Copy, Heading } from './ui';
import { colors, fonts, radius, size, space, type } from './theme';
import type { WorkoutListReport, WorkoutReport } from './storage';
import { formatKg, formatSet, type WorkoutPeriod } from './workout';
import { calendarFrequency, dayStart, durationText, periodTotals, volumeText, weeklyTotals } from './progress';

function Metric({ label, children }: { label: string; children: ReactNode }) {
  const { width, fontScale } = useWindowDimensions();
  return <View style={[styles.metric, width / fontScale < 350 && styles.full]}>
    <Copy>{label}</Copy>
    <Copy style={styles.value}>{children}</Copy>
  </View>;
}

export function RecordLabel({ count }: { count: number }) {
  return <View style={styles.row}>
    <Trophy size={18} color={colors.success} accessible={false} />
    <Copy style={styles.success}>{count} {count === 1 ? 'recorde pessoal' : 'recordes pessoais'}</Copy>
  </View>;
}

const shortDate = (time: number) => new Date(time).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const fullDate = (time: number) => new Date(time).toLocaleDateString('pt-BR');
const delta = (n: number, format: (value: number) => string = String) =>
  (n > 0 ? '+' : n < 0 ? '−' : '') + format(Math.abs(n));

export function SessionSummary({ entry }: { entry: WorkoutReport }) {
  const { previous, records, volume } = entry;
  const partial = entry.registered - entry.done;
  const elapsed = entry.endedAt - entry.startedAt;
  return <>
    <View style={styles.group}>
      <Heading style={styles.title}>{[entry.name, entry.division, entry.objective].filter(Boolean).join(' · ')}</Heading>
      <Copy>{new Date(entry.endedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</Copy>
      <View style={styles.grid}>
        <Metric label="Duração">{durationText(elapsed)}</Metric>
        <Metric label="Séries concluídas">{entry.done} de {entry.total}</Metric>
        <Metric label="Exercícios feitos">{entry.exercises}</Metric>
        <Metric label="Volume">{volume === null ? '—' : volumeText(volume)}</Metric>
      </View>
      {!!partial && <Copy>{partial} {partial === 1 ? 'série parcial' : 'séries parciais'}</Copy>}
      <Copy>{entry.repetitions} {entry.repetitions === 1 ? 'repetição' : 'repetições'} · {volume === null ? 'Sem carga registrada.' : 'Volume calculado apenas com as cargas registradas.'}</Copy>
    </View>
    {records.length > 0 && <View style={[styles.card, styles.record]}>
      <RecordLabel count={records.length} />
      {records.map(mark => <View key={mark.libraryId} style={styles.row}>
        <Copy style={[styles.text, styles.flex]}>{mark.exerciseName}</Copy>
        <Copy style={styles.text}>{formatSet(mark)}</Copy>
      </View>)}
    </View>}
    {previous && <View style={styles.card}>
      <Heading style={styles.title}>Comparação com a mesma ficha</Heading>
      <Copy>Em relação a {fullDate(previous.endedAt)} · {previous.done}/{previous.total} séries concluídas</Copy>
      {volume !== null && previous.volume !== null &&
        <Copy style={styles.text}>Volume · {delta(volume - previous.volume, volumeText)}</Copy>}
      <Copy style={styles.text}>Repetições · {delta(entry.repetitions - previous.repetitions)}</Copy>
      <Copy style={styles.text}>Duração · {delta(elapsed - (previous.endedAt - previous.startedAt), durationText)}</Copy>
      {entry.increases.map((item, index) => <Copy key={index} style={styles.text}>
        {item.name} · +{formatKg(item.grams)} kg na maior carga
      </Copy>)}
      {(entry.done < entry.total || previous.done < previous.total) &&
        <Copy>A comparação inclui um treino parcial.</Copy>}
    </View>}
  </>;
}

export function FrequencyCalendar({ entries, month, selected, onMonth, onSelect }: {
  entries: Pick<WorkoutListReport, 'endedAt' | 'registered'>[]; month: number; selected?: number;
  onMonth: (month: number) => void; onSelect: (day?: number) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const date = new Date(month);
  const monthStart = (offset: number) => new Date(date.getFullYear(), date.getMonth() + offset, 1).getTime();
  const first = monthStart(0);
  const next = monthStart(1);
  const today = dayStart(Date.now());
  const { counts, trainingDays } = calendarFrequency(entries, first, next);
  const offset = new Date(first).getDay();
  const length = new Date(next - 1).getDate();
  return <View style={styles.group}>
    <View style={styles.row}>
      <Button compact iconOnly icon={ChevronLeft} label="Mês anterior" onPress={() => onMonth(monthStart(-1))} />
      <Copy style={[styles.text, styles.flex, styles.center]}>{date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</Copy>
      <Button compact iconOnly icon={ChevronRight} label="Próximo mês" disabled={next > today} onPress={() => onMonth(next)} />
    </View>
    <ScrollView horizontal contentContainerStyle={styles.calendar}>
    <View style={{ flexGrow: 1, minWidth: Math.max(7 * size.touch, Math.min(width, size.content) - 32, fontScale * 7 * 22) }}>
    <View style={styles.week}>
      {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((name, index) =>
        <Copy key={index} style={[styles.flex, styles.center]}>{name}</Copy>)}
    </View>
    {Array.from({ length: Math.ceil((offset + length) / 7) }, (_, week) => <View key={week} style={styles.week}>
      {Array.from({ length: 7 }, (_, col) => {
        const number = week * 7 + col - offset + 1;
        if (number < 1 || number > length) return <View key={col} style={styles.flex} />;
        const day = dayStart(first, number - 1);
        const count = counts.get(day);
        const hasHistory = count !== undefined;
        const label = count === 0 ? 'Registro sem execução' : (count ?? 0) + (count === 1 ? ' treino' : ' treinos');
        return <Touch key={col} disabled={!hasHistory} accessibilityRole="button"
          accessibilityLabel={fullDate(day) + ', ' + label}
          accessibilityState={{ selected: day === selected, disabled: !hasHistory }}
          style={[styles.day, day === today && styles.today, day === selected && styles.selected]}
          onPress={() => onSelect(day === selected ? undefined : day)}>
          <Copy style={hasHistory ? styles.text : undefined}>{number}</Copy>
          <View style={styles.dots}>
            {count === 0 ? <View style={styles.historyDash} /> :
              Array.from({ length: Math.min(3, count ?? 0) }, (_, i) => <View key={i} style={styles.dot} />)}
          </View>
        </Touch>;
      })}
    </View>)}
    </View>
    </ScrollView>
    <Copy style={styles.center}>{trainingDays} {trainingDays === 1 ? 'dia de treino' : 'dias de treino'} · Toque em uma data marcada</Copy>
    {counts.size > trainingDays && <Copy style={styles.center}>O traço indica registros sem execução.</Copy>}
    {selected !== undefined && <Button compact label="Mostrar o mês inteiro" onPress={() => onSelect()} />}
  </View>;
}

export function PeriodOverview({ entries, bounds, onOpen }: {
  entries: WorkoutListReport[]; bounds?: WorkoutPeriod; onOpen: (entry: WorkoutListReport) => void;
}) {
  const [metric, setMetric] = useState<'days' | 'volume'>('days');
  const [selected, setSelected] = useState<number>();
  const [showAll, setShowAll] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const totals = useMemo(() => periodTotals(entries), [entries]);
  const weeks = useMemo(() => {
    if (!entries.length) return [];
    const tomorrow = dayStart(Date.now(), 1);
    const start = bounds?.start ?? dayStart(entries[entries.length - 1].endedAt);
    const end = Math.min(bounds?.end ?? tomorrow, tomorrow);
    return weeklyTotals(entries, start, end);
  }, [entries, bounds?.start, bounds?.end]);
  if (!weeks.length) return <Copy>Nenhum treino finalizado no período.</Copy>;
  const current = weeks.find(item => item.start === selected) ?? weeks[weeks.length - 1];
  const peak = weeks.reduce((max, week) => Math.max(max, week[metric] ?? 0), 1);
  const summary = (week: typeof current) => metric === 'days'
    ? week.days + (week.days === 1 ? ' dia' : ' dias') + ' · ' + week.sessions + (week.sessions === 1 ? ' treino' : ' treinos')
    : week.volume === null ? 'Sem carga registrada' : volumeText(week.volume);
  const records = entries.filter(item => item.records.length);
  return <>
    <View style={styles.grid}>
      <Metric label="Treinos">{entries.length}</Metric>
      <Metric label="Dias de treino">{totals.days}</Metric>
      <Metric label="Volume">{totals.volume === null ? '—' : volumeText(totals.volume)}</Metric>
      <Metric label="Recordes">{totals.records}</Metric>
    </View>
    <View style={styles.card}>
      <Heading style={styles.title}>Por semana</Heading>
      <View style={styles.row}>
        <Button compact style={styles.flex} selected={metric === 'days'} primary={metric === 'days'} label="Frequência" onPress={() => setMetric('days')} />
        <Button compact style={styles.flex} selected={metric === 'volume'} primary={metric === 'volume'} label="Volume" onPress={() => setMetric('volume')} />
      </View>
      {weeks.length > 1 ? <ScrollView horizontal ref={scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        {weeks.map(week => <Touch key={week.start} accessibilityRole="button" accessibilityState={{ selected: week === current }}
          accessibilityLabel={fullDate(week.start) + ' a ' + fullDate(week.end) + ', ' + summary(week)}
          onPress={() => setSelected(week.start)} style={[styles.barCell, week === current && styles.selected]}>
          <View style={styles.barTrack}>
            {!!week[metric] && <View style={[styles.bar, { height: Math.max(3, 88 * week[metric]! / peak) }]} />}
          </View>
          <Copy>{shortDate(week.start)}</Copy>
        </Touch>)}
      </ScrollView> : <Copy>O gráfico aparece quando o período abrange mais de uma semana.</Copy>}
      <Copy accessibilityLiveRegion="polite" style={styles.text}>{shortDate(current.start)} a {fullDate(current.end)} · {summary(current)}</Copy>
      <Copy>{metric === 'days' ? 'Cada dia conta uma vez, mesmo com vários treinos.' : 'Carga × repetições das etapas com peso registrado.'}</Copy>
    </View>
    {records.length > 0 && <View style={[styles.card, styles.record]}>
      <RecordLabel count={totals.records} />
      <Copy>Por exercício, vale a maior carga em série tradicional. As repetições desempatam. A primeira marca é a referência.</Copy>
      {(showAll ? records : records.slice(0, 3)).map(item => <Touch key={item.id} accessibilityRole="button" onPress={() => onOpen(item)}
        style={styles.recordLink}>
        <Copy>{fullDate(item.endedAt)} · {item.name}</Copy>
        {item.records.map(mark => <Copy key={mark.libraryId} style={styles.text}>{mark.exerciseName} · {formatSet(mark)}</Copy>)}
      </Touch>)}
      {records.length > 3 && <Button compact label={showAll ? 'Mostrar menos' : 'Ver todos os recordes'}
        onPress={() => setShowAll(!showAll)} />}
    </View>}
  </>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  group: { gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  calendar: { flexGrow: 1 },
  full: { flexBasis: '100%' },
  metric: { flexGrow: 1, flexBasis: '46%', padding: space.lg, backgroundColor: colors.surface, borderRadius: radius.card, gap: space.sm },
  value: { ...type.metric, fontFamily: fonts.metric, color: colors.text, fontVariant: ['tabular-nums'] },
  text: { ...type.table, color: colors.text, flexShrink: 1 },
  title: type.h3,
  card: { gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16 },
  record: { borderColor: colors.successBg },
  recordLink: { minHeight: size.touch, justifyContent: 'center', gap: space.xs, paddingVertical: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  success: { color: colors.success, fontFamily: fonts.label, flexShrink: 1 },
  center: { textAlign: 'center' },
  week: { flexDirection: 'row' },
  day: { flex: 1, minWidth: size.touch, minHeight: size.touch, paddingVertical: 4, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 12 },
  today: { borderWidth: 1, borderColor: colors.control },
  selected: { backgroundColor: colors.blueSubtle, borderColor: colors.blueLight, borderWidth: 1, borderRadius: 12 },
  dots: { height: 6, gap: 2, flexDirection: 'row' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.blueLight },
  historyDash: { width: 12, height: 2, alignSelf: 'center', backgroundColor: colors.muted },
  barCell: { minWidth: 58, paddingHorizontal: space.xs, alignItems: 'center', paddingVertical: 8, gap: 4 },
  barTrack: { height: 88, width: 24, backgroundColor: colors.raised, borderRadius: 6, justifyContent: 'flex-end' },
  bar: { borderRadius: 6, backgroundColor: colors.blue },
});
