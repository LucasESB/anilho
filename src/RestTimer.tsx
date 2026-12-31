import { useEffect, useState } from 'react';
import { AppState, StyleSheet, useWindowDimensions, View } from 'react-native';
import Pause from 'lucide-react-native/icons/pause';
import Play from 'lucide-react-native/icons/play';
import SkipForward from 'lucide-react-native/icons/skip-forward';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { Touch, Button, Copy } from './ui';
import { colors, fonts, radius, size, space, type } from './theme';
import { formatTime, type Rest } from './workout';
import { restClockValue, spokenDuration, watchRestDeadline } from './restClock';
import type { RestAction } from './storage';

function useRestClock(rest: Rest | null, seconds: boolean) {
  const deadline = rest && 'endsAt' in rest ? rest.endsAt : undefined;
  const [reading, setReading] = useState<{ deadline: number; value: number }>();

  useEffect(() => {
    if (deadline === undefined) return;
    const clock = watchRestDeadline(deadline, seconds, value => {
      setReading(previous => previous?.deadline === deadline && previous.value === value ? previous : { deadline, value });
    });
    clock.sync(AppState.currentState === 'active' || AppState.currentState == null);
    const subscription = AppState.addEventListener('change', state => clock.sync(state === 'active'));
    return () => {
      clock.stop();
      subscription.remove();
    };
  }, [deadline, seconds]);

  if (!rest) return 0;
  if ('pausedMs' in rest) return seconds ? Math.ceil(rest.pausedMs / 1000) : Number(rest.pausedMs > 0);
  return reading?.deadline === rest.endsAt ? reading.value : restClockValue(rest.endsAt, seconds);
}

export function useRestRunning(rest: Rest | null) {
  return useRestClock(rest, false) > 0;
}

export function RestCountdown({ rest }: { rest: Rest }) {
  const seconds = useRestClock(rest, true);
  if (!seconds) return null;
  return <Copy accessibilityLabel={`${rest.short ? 'Pausa curta' : 'Descanso'}, ${spokenDuration(seconds)}`}
    accessibilityLiveRegion="none" style={styles.countdown}>
    {rest.short ? 'Pausa curta' : 'Descanso'} · {formatTime(seconds)}
  </Copy>;
}

export function RestTimer({ rest, preview, busy, guiding = false, onAction }: {
  rest: Rest; preview: string; busy: boolean; guiding?: boolean; onAction: (action: RestAction) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < 305;
  const paused = 'pausedMs' in rest;
  const seconds = useRestClock(rest, true);
  const finished = seconds === 0;
  const [expanded, setExpanded] = useState(false);
  const status = finished ? (rest.short ? 'Pausa curta concluída' : 'Descanso concluído')
    : rest.short ? 'Pausa curta' : paused ? 'Descanso pausado' : 'Descanso';
  return <View style={[styles.timer, guiding && styles.guideTimer]}>
    <View style={styles.line}>
      <Touch tutorialTarget={!finished} accessibilityHint={expanded ? 'Oculta os detalhes do descanso' : 'Mostra os detalhes do descanso'}
        accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLiveRegion="none"
        accessibilityLabel={status} accessibilityValue={{ text: spokenDuration(seconds) }}
        onPress={() => setExpanded(!expanded)} style={styles.label}>
        <View style={[styles.clock, narrow && styles.inline]}>
          <Copy style={[type.label, finished ? styles.complete : styles.status]}>{status}</Copy>
          <Copy style={[styles.time, narrow && styles.compactTime, expanded && !narrow && type.largeMetric, finished && styles.complete]}>
            {formatTime(seconds)}
          </Copy>
        </View>
        <ChevronDown size={16} color={colors.blueLight} style={expanded && styles.up} />
      </Touch>
      {!finished && <View style={[styles.actions, guiding && styles.guideActions]}>
        {!rest.short && <>
          {!guiding && <Button compact label="−15" accessibilityLabel="Diminuir descanso em 15 segundos"
            disabled={busy} onPress={() => onAction('shorten')} />}
          {(!guiding || paused) && <Button tutorialTarget={paused} compact iconOnly label={paused ? 'Continuar descanso' : 'Pausar descanso'}
            icon={paused ? Play : Pause} disabled={busy} onPress={() => onAction('toggle')} />}
          <Button tutorialTarget compact label="+15" accessibilityLabel="Acrescentar 15 segundos ao descanso"
            disabled={busy} onPress={() => onAction('extend')} />
        </>}
        <Button tutorialTarget compact iconOnly={narrow && !guiding} icon={narrow && !guiding ? SkipForward : undefined} label="Pular" accessibilityLabel={rest.short ? 'Pular pausa curta' : 'Pular descanso'}
          disabled={busy} onPress={() => onAction('skip')} />
      </View>}
    </View>
    {(expanded || (rest.short && !finished)) && <Copy>{preview}</Copy>}
  </View>;
}

const styles = StyleSheet.create({
  timer: { backgroundColor: colors.blueSubtle, borderRadius: radius.button, padding: space.sm, gap: space.sm },
  guideTimer: { backgroundColor: colors.surface, paddingHorizontal: space.md },
  guideActions: { gap: space.sm },
  line: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center', justifyContent: 'space-between' },
  label: { minHeight: size.touch, minWidth: size.touch, flexShrink: 1, alignItems: 'center', flexDirection: 'row', gap: space.xs },
  clock: { flexShrink: 1 },
  countdown: { color: colors.blueLight, fontFamily: fonts.label },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  status: { color: colors.blueLight },
  complete: { color: colors.success },
  up: { transform: [{ rotate: '180deg' }] },
  time: { fontSize: 32, lineHeight: 36, fontFamily: fonts.metric, fontVariant: ['tabular-nums'], color: colors.text },
  compactTime: { fontSize: 28, lineHeight: 32 },
  actions: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
});
