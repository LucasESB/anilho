import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, AccessibilityInfo, Animated, ScrollView, StyleSheet, Text, Vibration, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ArrowUp from 'lucide-react-native/icons/arrow-up';
import ArrowDown from 'lucide-react-native/icons/arrow-down';
import GripVertical from 'lucide-react-native/icons/grip-vertical';
import Check from 'lucide-react-native/icons/check';
import { Panel, Button, Copy, Heading, Touch } from './ui';
import { colors, space, size, type } from './theme';
import { reorderWindow } from './reorderWindow';

type Drag = {
  from: number; to: number; startY: number; pageY: number; initialOffset: number;
};

export function ReorderList({ items, title, onMove, onClose, onSave }: {
  items: { key: number | string; name: string; status?: string; details?: string }[]; title: string; onSave?: () => void;
  onMove: (from: number, to: number) => void; onClose: () => void;
}) {
  const { fontScale } = useWindowDimensions();
  const height = Math.max(72, Math.ceil((onSave ? 78 : 48) * fontScale + 24));
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const heading = useRef<ComponentRef<typeof Text>>(null);
  const offset = useRef(0);
  const viewport = useRef(0);
  const drag = useRef<Drag | null>(null);
  const translation = useRef(new Animated.Value(0)).current;
  const [moving, setMoving] = useState<{ from: number; to: number }>();
  const [window, setWindow] = useState(() => reorderWindow(items.length, height, 0, 0));
  const limit = items.length - 1;

  function updateWindow() {
    const next = reorderWindow(items.length, height, offset.current, viewport.current);
    setWindow(current => current.start === next.start && current.end === next.end ? current : next);
  }

  useEffect(() => {
    const next = reorderWindow(items.length, height, offset.current, viewport.current);
    setWindow(next);
  }, [items.length, height]);

  function move(from: number, to: number) {
    if (from === to || to < 0 || to > limit) return;
    onMove(from, to);
    AccessibilityInfo.announceForAccessibility(items[from].name + ', posição ' + (to + 1) + ' de ' + items.length);
    if (to * height < offset.current || (to + 1) * height > offset.current + viewport.current) {
      scroll.current?.scrollTo({ y: Math.max(0, to * height - height), animated: false });
    }
  }

  function track(pageY: number) {
    const d = drag.current;
    if (!d) return;
    d.pageY = pageY;
    const y = d.from * height + pageY - d.startY + offset.current - d.initialOffset;
    const top = Math.max(0, Math.min(y, limit * height));
    translation.setValue(top - d.from * height);
    const to = Math.round(top / height);
    if (to !== d.to) {
      d.to = to;
      setMoving({ from: d.from, to });
    }
  }

  // Keep the dragged row under the finger while the list scrolls at either edge.
  const active = moving?.from;
  useEffect(() => {
    if (active === undefined) return;
    const interval = setInterval(() => {
      const d = drag.current;
      if (!d) return;
      const center = (d.from + 0.5) * height - d.initialOffset + d.pageY - d.startY;
      const step = center < 44 ? -10 : center > viewport.current - 44 ? 10 : 0;
      const max = Math.max(0, items.length * height - viewport.current);
      const y = Math.max(0, Math.min(max, offset.current + step));
      if (y === offset.current) return;
      offset.current = y;
      scroll.current?.scrollTo({ y, animated: false });
      updateWindow();
      track(d.pageY);
    }, 24);
    return () => clearInterval(interval);
  }, [active, height, items.length]);

  function finish(commit: boolean) {
    const d = drag.current;
    drag.current = null;
    setMoving(undefined);
    translation.setValue(0);
    if (commit && d && d.from !== d.to) {
      move(d.from, d.to);
      Vibration.vibrate(30);
    }
  }

  const indices = Array.from({ length: Math.max(0, Math.min(window.end, items.length) - window.start) },
    (_, index) => window.start + index);
  if (active !== undefined && !indices.includes(active) && active < items.length) {
    // Keep the native responder mounted while automatic scrolling passes its original cell.
    indices.push(active);
    indices.sort((a, b) => a - b);
  }

  return <Panel animationType="slide" onRequestClose={onClose} initialFocus={heading}>
    <SafeAreaView accessibilityViewIsModal style={styles.screen}>
      <Heading ref={heading} style={styles.heading}>{title}</Heading>
      <Copy>Arraste pela alça ou use as setas.{!onSave && ' A ordem é salva no rascunho.'}</Copy>
      <ScrollView ref={scroll} scrollEnabled={!moving} removeClippedSubviews={false}
        onLayout={event => { viewport.current = event.nativeEvent.layout.height; updateWindow(); }}
        scrollEventThrottle={16} onScroll={event => {
          if (!drag.current) {
            offset.current = event.nativeEvent.contentOffset.y;
            updateWindow();
          }
        }}>
        <View style={{ height: items.length * height }}>
        {indices.map(index => {
          const { key, name, status, details } = items[index];
          const held = moving?.from === index;
          const shift = !moving ? 0 : index > moving.from && index <= moving.to ? -height
            : index < moving.from && index >= moving.to ? height : 0;
          return <Animated.View key={key} style={{ position: 'absolute', top: index * height, left: 0, right: 0,
            height, paddingVertical: 3, zIndex: held ? 1 : 0,
            transform: [{ translateY: held ? translation : shift }] }}>
            <View style={[styles.row, held && styles.active]}>
              <View style={styles.grip} onStartShouldSetResponder={() => !drag.current}
                onResponderGrant={event => {
                  const pageY = event.nativeEvent.pageY;
                  drag.current = { from: index, to: index, pageY, startY: pageY, initialOffset: offset.current };
                  setMoving({ from: index, to: index });
                }}
                onResponderMove={event => track(event.nativeEvent.pageY)}
                onResponderTerminationRequest={() => false}
                onResponderTerminate={() => finish(false)} onResponderRelease={() => finish(true)}>
                <GripVertical size={22} color={colors.blueLight} accessible={false} />
              </View>
              {details ? <Touch accessibilityRole="button" accessibilityLabel={`Detalhes: ${name}, posição ${index + 1}`}
                accessibilityState={{ disabled: !!moving }} disabled={!!moving}
                onPress={() => Alert.alert(name, details)} style={styles.details}>
                <Copy style={[type.table, styles.detailsLabel]} numberOfLines={2}>{(held ? moving.to : index) + 1}. {name}</Copy>
                {status && <Copy style={styles.status}>{status}</Copy>}
              </Touch> : <View style={styles.item}>
                <Copy style={type.table} numberOfLines={2}>{(held ? moving.to : index) + 1}. {name}</Copy>
                {status && <Copy style={styles.status}>{status}</Copy>}
              </View>}
              <Button compact iconOnly label={'Subir ' + name} icon={ArrowUp} disabled={!!moving || index === 0}
                onPress={() => move(index, index - 1)} />
              <Button compact iconOnly label={'Descer ' + name} icon={ArrowDown} disabled={!!moving || index === limit}
                onPress={() => move(index, index + 1)} />
            </View>
          </Animated.View>;
        })}
        </View>
      </ScrollView>
      {onSave ? <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Button compact label="Cancelar" disabled={!!moving} onPress={onClose} />
        <Button compact primary label="Salvar" icon={Check} disabled={!!moving} onPress={onSave} />
      </View> : <Button primary label="Concluir organização" icon={Check} disabled={!!moving} onPress={onClose} />}
    </SafeAreaView>
  </Panel>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: size.content, alignSelf: 'center', backgroundColor: colors.canvas,
    padding: space.lg, gap: space.md },
  heading: type.h3,
  row: { flex: 1, flexDirection: 'row', gap: 4, alignItems: 'center', backgroundColor: colors.surface,
    paddingRight: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  active: { backgroundColor: colors.blueSubtle, borderColor: colors.blueLight },
  grip: { alignSelf: 'stretch', width: 48, alignItems: 'center', justifyContent: 'center' },
  item: { flex: 1 },
  details: { flex: 1, minHeight: size.touch, minWidth: size.touch, justifyContent: 'center' },
  detailsLabel: { color: colors.blueLight, textDecorationLine: 'underline' },
  status: { color: colors.blueLight },
});
