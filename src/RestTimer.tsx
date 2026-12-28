import { useEffect, useState } from 'react';
import { AppState, StyleSheet, useWindowDimensions, View } from 'react-native';
import Pause from 'lucide-react-native/icons/pause';
import Play from 'lucide-react-native/icons/play';
import SkipForward from 'lucide-react-native/icons/skip-forward';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { Touch, Button, Copy } from './ui';
import { colors, fonts, radius, size, space, type } from './theme';
import { formatTime, type Rest } from './workout';
import { restClockValue, watchRestDeadline } from './restClock';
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
  return <Copy style={styles.countdown}>
    {rest.short ? 'Pausa curta' : 'Descanso'} · {formatTime(seconds)}
  </Copy>;
}

export function RestTimer({ rest, preview, busy, onAction }: {
  rest: Rest; preview: string; busy: boolean; onAction: (action: RestAction) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < 305;
  const paused = 'pausedMs' in rest;
  const seconds = useRestClock(rest, true);
  const finished = seconds === 0;
  const [expanded, setExpanded] = useState(false);
  if (finished) return <Copy style={[type.label, { color: colors.success }]}>
    {rest.short ? 'Pausa curta concluída' : 'Descanso concluído'} · {formatTime(seconds)}
  </Copy>;
  const status = rest.short ? 'Pausa curta' : paused ? 'Pausado' : 'Descanso';
  return <View style={styles.timer}>
    <View style={styles.line}>
      <Touch accessibilityHint="Mostrar ou ocultar detalhes do descanso" accessibilityRole="button" accessibilityState={{ expanded }}
        accessibilityLabel={status + ', ' + formatTime(seconds) + ', detalhes'}
        onPress={() => setExpanded(!expanded)} style={styles.label}>
        <View style={[styles.clock, narrow && styles.inline]}>
          <Copy style={[type.label, { color: colors.blueLight }]}>{status}</Copy>
          <Copy style={[styles.time, expanded && !narrow && styles.large]}>{formatTime(seconds)}</Copy>
        </View>
        <ChevronDown size={16} color={colors.blueLight} style={expanded && styles.up} />
      </Touch>
      <View style={styles.actions}>
        {!rest.short && <>
          <Button compact label="−15" accessibilityLabel="Diminuir descanso em 15 segundos"
            disabled={busy} onPress={() => onAction('shorten')} />
          <Button compact iconOnly label={paused ? 'Continuar descanso' : 'Pausar descanso'}
            icon={paused ? Play : Pause} disabled={busy} onPress={() => onAction('toggle')} />
          <Button compact label="+15" accessibilityLabel="Acrescentar 15 segundos ao descanso"
            disabled={busy} onPress={() => onAction('extend')} />
        </>}
        <Button compact iconOnly={narrow} icon={narrow ? SkipForward : undefined} label="Pular" accessibilityLabel={rest.short ? 'Pular pausa curta' : 'Pular descanso'}
          disabled={busy} onPress={() => onAction('skip')} />
      </View>
    </View>
    {(expanded || rest.short) && <Copy>{preview}</Copy>}
  </View>;
}

const styles = StyleSheet.create({
  timer: { backgroundColor: colors.blueSubtle, borderRadius: radius.button, padding: space.sm, gap: space.sm },
  line: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center', justifyContent: 'space-between' },
  label: { minHeight: size.touch, minWidth: size.touch, flexShrink: 1, alignItems: 'center', flexDirection: 'row', gap: space.xs },
  clock: { flexShrink: 1 },
  countdown: { color: colors.blueLight, fontFamily: fonts.label },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  large: type.largeMetric,
  up: { transform: [{ rotate: '180deg' }] },
  time: { fontSize: 22, lineHeight: 28, fontFamily: fonts.metric, fontVariant: ['tabular-nums'], color: colors.text },
  actions: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
});
