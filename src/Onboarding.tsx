import { createContext, useContext, useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import { Keyboard, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import X from 'lucide-react-native/icons/x';
import { Button, Copy, Touch, TutorialLocked } from './ui';
import { colors, radius, size, space, type } from './theme';

export const Tutorial = createContext<(() => void) | undefined>(undefined);

type ScrollHost = RefObject<ComponentRef<typeof ScrollView> | null>;

export function useGuideAnchor(host?: ScrollHost, step?: string) {
  const anchor = useRef<ComponentRef<typeof View>>(null);
  const { width, height, fontScale } = useWindowDimensions();
  useEffect(() => {
    if (!host) return;
    let current = true;
    let frame: number | undefined;
    function reveal() {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const scroll = host?.current;
        const content = scroll?.getInnerViewRef?.();
        if (!scroll || !content) return;
        anchor.current?.measureLayout(content, (_x, y) => {
          if (current && host?.current === scroll) {
            scroll.scrollTo({ y: Math.max(0, y - space.sm), animated: false });
          }
        }, () => {});
      });
    }
    reveal();
    const hidden = Keyboard.addListener('keyboardDidHide', reveal);
    return () => {
      current = false;
      if (frame !== undefined) cancelAnimationFrame(frame);
      hidden.remove();
    };
  }, [host, step, width, height, fontScale]);
  return anchor;
}

export function Hint({ children, detail, end = false, right = false, scroll }: {
  children: string; detail?: string; end?: boolean; right?: boolean; scroll?: ScrollHost;
}) {
  const dismiss = useContext(Tutorial);
  const anchor = useGuideAnchor(dismiss ? scroll : undefined, children);
  if (!dismiss) return null;
  return <TutorialLocked.Provider value={false}>
    <View ref={anchor} collapsable={false} style={[styles.box, end && styles.last]}>
      <View style={[styles.row, end && styles.lastRow]}>
        <View accessible accessibilityLiveRegion="polite" style={styles.message}>
          <Copy style={styles.title}>{children}</Copy>
          {detail && <Copy>{detail}</Copy>}
        </View>
        {!end && <Touch accessibilityRole="button" accessibilityLabel="Pular tutorial" onPress={dismiss}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
          <X size={18} color={colors.muted} accessible={false} />
        </Touch>}
      </View>
      {end ? <Button compact primary label="Concluir tutorial" onPress={dismiss} />
        : <View pointerEvents="none" style={[styles.pointer, right && styles.tabPointer]} />}
    </View>
  </TutorialLocked.Provider>;
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.raised, borderRadius: radius.card, marginBottom: space.xs },
  last: { paddingHorizontal: space.lg, paddingBottom: space.lg, margin: space.lg },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: space.lg },
  lastRow: { paddingLeft: 0 },
  message: { flex: 1, gap: space.xs, paddingVertical: space.lg },
  title: { ...type.table, color: colors.text },
  close: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.card },
  pressed: { backgroundColor: colors.pressed },
  pointer: {
    position: 'absolute', bottom: -space.sm, alignSelf: 'center',
    borderTopWidth: space.sm, borderTopColor: colors.raised,
    borderLeftWidth: space.sm, borderRightWidth: space.sm, borderLeftColor: 'transparent', borderRightColor: 'transparent',
  },
  tabPointer: { right: '14%' },
});
