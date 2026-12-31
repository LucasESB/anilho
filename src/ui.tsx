import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type DependencyList, type ReactNode, type ComponentProps, type ComponentRef, type Ref, type RefObject } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, Animated, AppState, Easing, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors, motion, radius, size, space, type } from './theme';

const ReducedMotion = createContext(true);
export const TutorialLocked = createContext(false);
const shaded = { opacity: 0.24 };

// Give users who need extra reading time a longer opportunity to undo.
export function useActionTimeout(base: number) {
  const [delay, setDelay] = useState(base);
  useEffect(() => {
    let mounted = true;
    const update = (reader: boolean) => {
      if (!mounted) return;
      const minimum = reader ? Math.max(base, 15000) : base;
      setDelay(minimum);
      if (Platform.OS === 'android') {
        void AccessibilityInfo.getRecommendedTimeoutMillis(minimum).then(value => {
          if (mounted) setDelay(Math.max(minimum, value));
        }).catch(() => {});
      }
    };
    void AccessibilityInfo.isScreenReaderEnabled().then(update).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', update);
    return () => { mounted = false; subscription.remove(); };
  }, [base]);
  return delay;
}

export function MotionSettings({ children }: { children: ReactNode }) {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (mounted) setReduced(value);
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { mounted = false; subscription.remove(); };
  }, []);
  return <ReducedMotion.Provider value={reduced}>{children}</ReducedMotion.Provider>;
}

export function focusForScreenReader(target: () => ComponentRef<typeof Text> | ComponentRef<typeof View> | null) {
  void AccessibilityInfo.isScreenReaderEnabled().then(enabled => {
    const node = enabled ? target() : null;
    if (node) AccessibilityInfo.sendAccessibilityEvent(node, 'focus');
  }).catch(() => {});
}

export function scheduleTransitionFocus(target: Parameters<typeof focusForScreenReader>[0], settled?: () => void) {
  let current = true;
  const frame = requestAnimationFrame(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(enabled => {
      if (!current) return;
      const node = enabled && AppState.currentState !== 'background' && AppState.currentState !== 'inactive'
        ? target() : null;
      settled?.();
      if (node) AccessibilityInfo.sendAccessibilityEvent(node, 'focus');
    }).catch(() => { if (current) settled?.(); });
  });
  return () => {
    current = false;
    cancelAnimationFrame(frame);
  };
}

export function useTransitionFocus(target: Parameters<typeof focusForScreenReader>[0] | null, transition: DependencyList) {
  useLayoutEffect(() => target ? scheduleTransitionFocus(target) : undefined, transition);
}

// Keeps the existing native modal alive on iOS until dismissal is acknowledged.
export const ClosingWorkoutPanel = createContext<(() => void) | null>(null);

export function announceWorkoutFeedback(message: string) {
  if (Platform.OS === 'ios') {
    AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
  } else {
    AccessibilityInfo.announceForAccessibility(message);
  }
}

export function Panel({ animationType, initialFocus, onShow, onDismiss, ...props }: ComponentProps<typeof Modal> & {
  initialFocus?: RefObject<ComponentRef<typeof Text> | null>;
}) {
  const reduced = useContext(ReducedMotion);
  const closing = useContext(ClosingWorkoutPanel);
  return <Modal {...props} visible={closing ? false : props.visible} onDismiss={closing ?? onDismiss}
    animationType={reduced ? 'none' : animationType} onShow={event => {
    if (closing) return;
    onShow?.(event);
    if (initialFocus) focusForScreenReader(() => initialFocus.current);
  }} />;
}

export function Reveal({ children, style, duration = motion.expand }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; duration?: number;
}) {
  const reduced = useContext(ReducedMotion);
  const opacity = useRef(new Animated.Value(reduced ? 1 : 0.55)).current;
  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      return;
    }
    const animation = Animated.timing(opacity, {
      toValue: 1, duration, easing: Easing.out(Easing.ease), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [reduced, duration, opacity]);
  return <Animated.View style={[style, { opacity }]}>{children}</Animated.View>;
}

export function Copy({ children, style, tutorialTarget, ...props }: TextProps & { tutorialTarget?: boolean; ref?: Ref<ComponentRef<typeof Text>> }) {
  const guiding = useContext(TutorialLocked);
  return <Text {...props} style={[styles.copy, style, guiding && !tutorialTarget && props.accessibilityRole !== 'alert' && shaded]}>{children}</Text>;
}

export function Heading({ children, style, ref }: {
  children: ReactNode; style?: StyleProp<TextStyle>; ref?: Ref<ComponentRef<typeof Text>>;
}) {
  return <Text ref={ref} accessibilityRole="header" style={[styles.heading, style, useContext(TutorialLocked) && shaded]}>{children}</Text>;
}

export function Field({ style, onFocus, onBlur, tutorialTarget, ...props }: ComponentProps<typeof TextInput> & { tutorialTarget?: boolean }) {
  const guiding = useContext(TutorialLocked);
  const blocked = guiding && !tutorialTarget;
  const [focused, setFocused] = useState(false);
  return <TextInput selectionColor={colors.blueLight} {...props} editable={blocked ? false : props.editable}
    onFocus={event => { setFocused(true); onFocus?.(event); }}
    onBlur={event => { setFocused(false); onBlur?.(event); }}
    style={[style, guiding && !blocked && styles.guideField, focused && styles.focus, blocked && shaded]} />;
}

export function Touch({ style, onBlur, onFocus, tutorialTarget, ...props }: PressableProps & { tutorialTarget?: boolean; ref?: Ref<ComponentRef<typeof View>> }) {
  const [focused, setFocused] = useState(false);
  const guiding = useContext(TutorialLocked);
  const blocked = guiding && !tutorialTarget;
  return <Pressable {...props}
    disabled={blocked || props.disabled}
    accessibilityState={blocked ? { ...props.accessibilityState, disabled: true } : props.accessibilityState}
    onFocus={event => { setFocused(true); onFocus?.(event); }}
    onBlur={event => { setFocused(false); onBlur?.(event); }}
    style={state => [typeof style === 'function' ? style(state) : style,
      state.pressed && props.accessibilityRole && typeof style !== 'function' && styles.pressed, focused && styles.focus,
      blocked && shaded]}>
    {guiding && typeof props.children !== 'function'
      ? <TutorialLocked.Provider value={false}>{props.children}</TutorialLocked.Provider>
      : props.children}
  </Pressable>;
}

type ButtonProps = {
  tutorialTarget?: boolean;
  label: string; accessibilityLabel?: string; onPress: () => void; icon?: LucideIcon;
  primary?: boolean; compact?: boolean; iconOnly?: boolean; disabled?: boolean; busy?: boolean;
  variant?: 'secondary' | 'outline' | 'ghost' | 'danger' | 'destructive';
  selected?: boolean; expanded?: boolean; style?: StyleProp<ViewStyle>; ref?: Ref<ComponentRef<typeof View>>;
};

export function Button({ tutorialTarget, label, accessibilityLabel = label, onPress, icon: Icon, primary = false, compact = false,
  iconOnly = false, disabled = false, busy = false, selected, expanded, variant = 'secondary', style, ref }: ButtonProps) {
  const inactive = disabled || busy;
  const destructive = variant === 'destructive';
  const tone = disabled && !busy ? colors.muted : primary || destructive ? colors.canvas
    : variant === 'danger' ? colors.error : variant === 'outline' || variant === 'ghost' ? colors.blueLight : colors.text;
  return <Touch tutorialTarget={tutorialTarget} ref={ref} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
    accessibilityState={{ disabled: inactive, busy, selected, expanded }} disabled={inactive} onPress={onPress}
    style={({ pressed }) => [
      styles.button, compact && styles.compact, iconOnly && styles.icon,
      (variant === 'ghost' || variant === 'danger') && styles.ghost,
      variant === 'outline' && styles.outline,
      primary && styles.primary, destructive && styles.destructive,
      disabled && !busy && styles.disabled,
      pressed && { backgroundColor: primary ? colors.bluePressed : destructive ? colors.errorPressed : colors.pressed },
      style,
    ]}>
    {busy ? <ActivityIndicator size="small" color={tone} accessible={false} />
      : Icon && <Icon size={20} color={tone} accessible={false} />}
    {!iconOnly && <Text style={[styles.buttonLabel, compact && type.label, selected && styles.selected, { color: tone }]}>{label}</Text>}
  </Touch>;
}

export function Progress({ done, total, label = 'Progresso do treino', valueText }: {
  done: number; total: number; label?: string; valueText?: string;
}) {
  const reduced = useContext(ReducedMotion);
  const ratio = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
  const value = useRef(new Animated.Value(ratio)).current;
  useEffect(() => {
    if (reduced) {
      value.setValue(ratio);
      return;
    }
    const animation = Animated.timing(value, {
      toValue: ratio, duration: motion.feedback, easing: Easing.out(Easing.ease), useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [reduced, value, ratio]);
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityValue={{ min: 0, max: total, now: done, text: valueText ?? done + ' de ' + total }}
    style={[styles.track, useContext(TutorialLocked) && shaded]}>
    <Animated.View style={[styles.fill, { width: value.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
  </View>;
}

const styles = StyleSheet.create({
  copy: { ...type.small, color: colors.muted },
  heading: { ...type.h2, color: colors.text, flexShrink: 1 },
  pressed: { backgroundColor: colors.pressed },
  focus: { outlineWidth: 2, outlineColor: colors.blueLight, outlineOffset: 2 },
  guideField: { backgroundColor: colors.surface },
  button: {
    minHeight: size.control, minWidth: size.touch, paddingHorizontal: space.lg, paddingVertical: space.md,
    backgroundColor: colors.raised, borderRadius: radius.button, flexDirection: 'row',
    gap: space.sm, alignItems: 'center', justifyContent: 'center', flexShrink: 1,
  },
  compact: { minHeight: size.touch, paddingHorizontal: space.md, paddingVertical: space.sm },
  icon: { width: size.touch, paddingHorizontal: 0, flexShrink: 0 },
  ghost: { backgroundColor: 'transparent' },
  outline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.blue },
  primary: { backgroundColor: colors.blue },
  destructive: { backgroundColor: colors.error },
  disabled: { backgroundColor: colors.raised, borderColor: colors.border },
  selected: { textDecorationLine: 'underline' },
  buttonLabel: { ...type.button, textAlign: 'center', flexShrink: 1 },
  track: { height: space.sm, backgroundColor: colors.raised, borderRadius: radius.small, overflow: 'hidden' },
  fill: { flex: 1, backgroundColor: colors.blue, borderRadius: radius.small },
});
