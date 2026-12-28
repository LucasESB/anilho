import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Line, Polyline } from 'react-native-svg';
import type { ExerciseHistoryEntry } from './storage';
import { colors, fonts, size, space, type } from './theme';
import { Touch, Button, Copy, Heading } from './ui';
import { volumeText } from './progress';
import { formatSet } from './workout';

type Metric = 'load' | 'reps' | 'volume';
const metrics = [
  { key: 'load', label: 'Carga' }, { key: 'reps', label: 'Reps' }, { key: 'volume', label: 'Volume' },
] as const;

export function historyPoints(entries: ExerciseHistoryEntry[], metric: Metric) {
  return entries.flatMap(({ id, endedAt, sets }) => {
    const loaded = sets.filter(set => set.grams !== null);
    if (!sets.length || (metric !== 'reps' && !loaded.length)) return [];
    const best = (loaded.length ? loaded : sets).reduce((a, b) =>
      (b.grams ?? 0) > (a.grams ?? 0) || (b.grams === a.grams && b.reps > a.reps) ? b : a);
    const volume = loaded.reduce((sum, set) => sum + set.grams! * set.reps, 0);
    const value = metric === 'load' ? best.grams! : metric === 'reps' ? best.reps : volume;
    return [{ id, endedAt, value, detail: metric === 'volume' ? volumeText(volume) : formatSet(best) }];
  }).sort((a, b) => a.endedAt - b.endedAt || a.id - b.id);
}



export function ExerciseHistoryChart({ entries, formatDate }: {
  entries: ExerciseHistoryEntry[];
  formatDate: (time: number) => string;
}) {
  const { fontScale } = useWindowDimensions();
  const touchSize = Math.max(size.touch, Math.ceil(fontScale * 42));
  const plotHeight = Math.max(144, 104 * fontScale);
  const inset = touchSize / 2;
  const [metric, setMetric] = useState<Metric>(() =>
    entries.some(entry => entry.sets.some(set => set.grams !== null)) ? 'load' : 'reps');
  const points = useMemo(() => historyPoints(entries, metric), [entries, metric]);
  const [selectedId, setSelectedId] = useState<number>();
  const [viewportWidth, setViewportWidth] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const selected = points.find(point => point.id === selectedId) ?? points.at(-1);
  const width = Math.max(viewportWidth, touchSize * points.length);
  const min = points.reduce((n, point) => Math.min(n, point.value), Infinity);
  const max = points.reduce((n, point) => Math.max(n, point.value), -Infinity);
  const format = (value: number) => metric === 'reps' ? value + ' rep.' : volumeText(value);
  const samples = points.map((point, i) => ({
    ...point, x: inset + i * (width - touchSize) / Math.max(1, points.length - 1),
    y: max === min ? plotHeight / 2 : inset + (max - point.value) / (max - min) * (plotHeight - touchSize),
  }));
  return <View style={styles.card}>
    <Heading style={styles.title}>Evolução por treino</Heading>
    <View style={styles.controls}>
      {metrics.map(({ key, label }) => <Button compact key={key} label={label} selected={metric === key} primary={metric === key}
        onPress={() => { setMetric(key); setSelectedId(undefined); }} />)}
    </View>
    <Copy>{metric === 'volume' ? 'Soma de carga × repetições nas séries tradicionais com peso.'
      : 'Série de maior carga por treino. Em caso de empate ou sem carga, vale a maior quantidade de repetições.'}</Copy>
    {points.length < 2 ? <Copy>São necessários dois treinos com dados para este gráfico.</Copy> : <>
      <Copy>Toque em um ponto para conferir os valores daquele treino.</Copy>
      <View style={styles.plotRow}>
        <View style={[styles.axis, { height: plotHeight }]}>
          <Copy>{format(max)}</Copy>
          {min !== max && <Copy>{format(min)}</Copy>}
        </View>
        <ScrollView key={metric} ref={scroll} horizontal style={styles.plot}
          onLayout={event => setViewportWidth(event.nativeEvent.layout.width)}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
          <View style={{ width, height: plotHeight + 24 * fontScale }}>
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Svg width={width} height={plotHeight} accessible={false}>
                {(min === max ? [plotHeight / 2] : [inset, plotHeight - inset]).map(y =>
                  <Line key={y} x1={0} y1={y} x2={width} y2={y} stroke={colors.border} />)}
                <Polyline points={samples.map(({ x, y }) => x + ',' + y).join(' ')}
                  fill="none" stroke={colors.blue} strokeWidth={2} strokeLinejoin="round" />
              </Svg>
            </View>
            {samples.map(point => <Touch key={point.id} accessibilityRole="button"
              accessibilityState={{ selected: point.id === selected?.id }}
              accessibilityLabel={formatDate(point.endedAt) + ', ' + point.detail}
              onPress={() => setSelectedId(point.id)} style={[styles.point, { left: point.x - inset, width: touchSize }]}>
              <View style={[styles.dot, { top: point.y - 5 }, point.id === selected?.id && [styles.selectedDot, { top: point.y - 8 }]]} />
              <Copy style={type.caption}>{new Date(point.endedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</Copy>
            </Touch>)}
          </View>
        </ScrollView>
      </View>
      {selected && <Copy accessibilityLiveRegion="polite" style={styles.detail}>
        {formatDate(selected.endedAt)} · {selected.detail}
      </Copy>}
    </>}
  </View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: 16, padding: 16, gap: 8,
  },
  title: type.h3,
  plotRow: { flexDirection: 'row', gap: 8 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  axis: { maxWidth: '38%', justifyContent: 'space-between', paddingVertical: space.md },
  plot: { flex: 1 },
  point: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'flex-end' },
  dot: { position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: colors.blue },
  selectedDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: colors.text },
  detail: { color: colors.text, fontFamily: fonts.label },
});
