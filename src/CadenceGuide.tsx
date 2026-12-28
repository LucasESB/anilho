import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { colors, fonts, radius, space, type } from './theme';
import { Button, Copy } from './ui';
import { TEMPO_PHASES, type Tempo } from './workout';

const phaseLabels = { descent: 'Descer', bottomPause: 'Pausa embaixo', ascent: 'Subir', topPause: 'Pausa no topo' };

export function CadenceGuide({ tempo, enabled }: { tempo: Tempo; enabled: boolean }) {
  const [startedAt, setStartedAt] = useState<number>();
  const [elapsed, setElapsed] = useState(0);
  const running = enabled && startedAt !== undefined;
  const cycle = TEMPO_PHASES.reduce((seconds, [phase]) => seconds + tempo[phase], 0);
  const offset = cycle > 0 ? (elapsed / 1000) % cycle : 0;
  let end = 0;
  const active = running ? TEMPO_PHASES.find(([phase]) => {
    end += tempo[phase];
    return offset < end;
  })?.[0] : undefined;

  useEffect(() => {
    if (enabled) return;
    setStartedAt(undefined);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || startedAt === undefined) return;
    const tick = () => setElapsed(performance.now() - startedAt);
    const interval = setInterval(tick, 100);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setStartedAt(undefined);
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [enabled, startedAt]);

  return <View style={styles.guide}>
    <Copy style={styles.title}>Super slow · Cadência</Copy>
    <View style={styles.phases}>
      {TEMPO_PHASES.map(([phase]) => (
        <View key={phase} accessible
          accessibilityLabel={`${phaseLabels[phase]}, ${tempo[phase]} ${tempo[phase] === 1 ? 'segundo' : 'segundos'}`}
          accessibilityState={{ selected: phase === active }} style={[styles.phase, phase === active && styles.activePhase]}>
          <Copy style={phase === active && styles.title}>{phaseLabels[phase]}</Copy>
          <Copy style={styles.seconds}>{tempo[phase]} s</Copy>
        </View>
      ))}
    </View>
    {active && <Copy style={styles.current}>{phaseLabels[active]} · {Math.ceil(end - offset)} s</Copy>}
    {enabled && <Button compact label={running ? 'Parar guia de cadência' : 'Iniciar guia de cadência'}
      onPress={() => {
        setElapsed(0);
        setStartedAt(running ? undefined : performance.now());
      }} />}
  </View>;
}

const styles = StyleSheet.create({
  guide: { gap: space.sm },
  title: { color: colors.blueLight, fontFamily: fonts.label },
  phases: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  phase: { flexBasis: '45%', flexGrow: 1, minWidth: 112, gap: space.xs, padding: space.sm,
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.small },
  activePhase: { backgroundColor: colors.blueSubtle, borderColor: colors.blueLight },
  seconds: { ...type.metric, color: colors.text, fontVariant: ['tabular-nums'] },
  current: { color: colors.blueLight, fontFamily: fonts.label, fontVariant: ['tabular-nums'] },
});
