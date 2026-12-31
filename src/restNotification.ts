import { useEffect, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { watchRestDeadline } from './restClock';
import { Alert, AppState, Platform, Vibration } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Rest } from './workout';

const identifier = 'anilho-rest';
let pending = Promise.resolve();
let requested = false;
let offeredExactAlarm = false;

async function offerExactAlarm(isCurrent: () => boolean, reschedule: () => void) {
  if (offeredExactAlarm || Platform.OS !== 'android') return;
  const permission = await Notifications.getExactAlarmPermissionsAsync();
  if (permission.granted || !permission.canAskAgain || !isCurrent() || AppState.currentState !== 'active') return;
  offeredExactAlarm = true;
  Alert.alert('Avisar na hora certa', 'Para evitar atrasos com a tela bloqueada, permita “Alarmes e lembretes” para o Anilhô no Android.', [
    { text: 'Agora não', style: 'cancel' },
    { text: 'Abrir ajustes', onPress: () => {
      void Notifications.requestExactAlarmPermissionsAsync().then(result => {
        if (result.granted && isCurrent()) reschedule();
      }).catch(() => Alert.alert('Abra os ajustes do Android', 'Em Acesso especial, permita Alarmes e lembretes para o Anilhô.'));
    } },
  ]);
}

export async function workoutHaptic(event: 'save' | 'rest') {
  try {
    if (event === 'save') await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    else await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    Vibration.vibrate(event === 'save' ? 100 : 300);
  }
}

async function allowed(channelId: string, vibrate: boolean) {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: vibrate ? 'Fim do descanso com vibração' : 'Fim do descanso sem vibração',
      enableVibrate: vibrate,
      ...(vibrate && { vibrationPattern: [0, 300, 120, 300] }),
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }
  const permission = await Notifications.getPermissionsAsync();
  if (permission.granted || !permission.canAskAgain || requested) return permission.granted;
  requested = true;
  return (await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  })).granted;
}

// A sessão persiste ao sair da tela. Só sincronize depois da leitura inicial.
export function useRestNotification(rest: Rest | null | undefined, vibrate: boolean | undefined) {
  const [permissionRevision, refreshPermission] = useState(0);
  const ready = rest !== undefined;
  const deadline = rest && 'endsAt' in rest ? rest.endsAt : undefined;
  const short = rest?.short;
  useEffect(() => {
    if (!vibrate || !deadline || deadline <= Date.now()) return;
    const clock = watchRestDeadline(deadline, false, running => {
      if (!running && AppState.currentState === 'active') void workoutHaptic('rest');
    });
    const sync = () => {
      clock.stop();
      if (AppState.currentState === 'active' && Date.now() < deadline) clock.sync(true);
    };
    sync();
    const subscription = AppState.addEventListener('change', sync);
    return () => { clock.stop(); subscription.remove(); };
  }, [deadline, vibrate]);

  useEffect(() => {
    if (!ready || vibrate === undefined) return;
    // Android não permite mudar o padrão de vibração de um canal existente.
    const channelId = vibrate ? 'rest-vibrate' : 'rest-sound';
    let obsolete = false;
    // Serialize native calls so a late schedule cannot undo a pause or skip.
    pending = pending.then(async () => {
      if (obsolete) return;
      await Notifications.cancelScheduledNotificationAsync(identifier);
      if (!deadline || deadline <= Date.now() || obsolete || !(await allowed(channelId, vibrate))) return;
      if (obsolete || deadline <= Date.now()) return;
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: {
          title: short ? 'Pausa curta concluída' : 'Descanso concluído',
          body: 'Hora de retomar o treino.',
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(deadline), channelId,
          ...(Platform.OS === 'android' && { delivery: 'alarmClock' as const }),
        },
      });
      // O Android mantém um aviso aproximado enquanto o acesso especial está desativado.
      await offerExactAlarm(() => !obsolete && Date.now() < deadline, () => refreshPermission(value => value + 1));
    }).catch(() => {
      if (__DEV__) console.warn('Não foi possível sincronizar o aviso de descanso.');
    });
    return () => { obsolete = true; };
  }, [ready, deadline, short, vibrate, permissionRevision]);
}
