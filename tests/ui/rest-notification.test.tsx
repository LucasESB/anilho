import { expect, jest, test } from '@jest/globals';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AppState, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { action, commitSet, enter, navigationStorage, openWorkout, pressAlert, saveSet, seedActiveSession } from './workout-fixture';
import * as Notifications from 'expo-notifications';

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success' },
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
}));

test('concluir agenda o fim do descanso, ajustar substitui o aviso e pausar cancela', async () => {
  const endsAt = Date.now() + 60000;
  const schedule = jest.mocked(Notifications.scheduleNotificationAsync);
  const cancel = jest.mocked(Notifications.cancelScheduledNotificationAsync);
  saveSet.mockImplementation(async (...args) => {
    const result = commitSet(...args);
    if (args[3]) result.session = seedActiveSession(s => { s.rest = { source: args[1], endsAt }; });
    return result;
  });
  navigationStorage.changeRest.mockImplementation(async (_, source, command) =>
    seedActiveSession(s => {
      s.rest = command === 'extend' ? { source, endsAt: endsAt + 15000 } : { source, pausedMs: 75000 };
    }));
  await openWorkout();
  await enter('20', '10');
  expect(schedule).not.toHaveBeenCalled();
  await fireEvent.press(action());
  expect(schedule).toHaveBeenCalledWith(expect.objectContaining({
    identifier: 'anilho-rest', trigger: expect.objectContaining({ date: new Date(endsAt) }),
  }));
  await fireEvent.press(screen.getByRole('button', { name: 'Acrescentar 15 segundos ao descanso' }));
  expect(schedule).toHaveBeenLastCalledWith(expect.objectContaining({
    identifier: 'anilho-rest', trigger: expect.objectContaining({ date: new Date(endsAt + 15000) }),
  }));
  cancel.mockClear();
  await fireEvent.press(screen.getByRole('button', { name: 'Pausar descanso' }));
  expect(cancel).toHaveBeenCalledWith('anilho-rest');
  expect(schedule).toHaveBeenCalledTimes(2);
});

test('Android mantém o prazo original ao liberar alarmes exatos durante o descanso', async () => {
  await openWorkout();
  await enter('20', '10');
  const state = AppState.currentState;
  const schedule = jest.mocked(Notifications.scheduleNotificationAsync).mockClear();
  const endsAt = Date.now() + 60000;
  saveSet.mockImplementation(async (...args) => {
    const result = commitSet(...args);
    if (args[3]) result.session = seedActiveSession(s => { s.rest = { source: args[1], endsAt }; });
    return result;
  });
  jest.replaceProperty(Platform, 'OS', 'android');
  AppState.currentState = 'active';
  try {
    await fireEvent.press(action());
    expect(schedule).toHaveBeenCalledTimes(1);
    await pressAlert('Avisar na hora certa', 'Abrir ajustes');
    expect(Notifications.requestExactAlarmPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(schedule).toHaveBeenCalledTimes(2);
    for (const [request] of schedule.mock.calls) {
      expect(request.trigger).toMatchObject({ delivery: 'alarmClock', date: new Date(endsAt) });
    }
  } finally {
    AppState.currentState = state;
  }
});

test('as opções acionam pulsos distintos ao confirmar e ao terminar o descanso', async () => {
  await openWorkout();
  const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  await press('Exercícios');
  for (const label of ['Vibrar ao registrar série ou etapa', 'Vibrar ao terminar o descanso']) {
    await fireEvent(screen.getByLabelText(label), 'valueChange', true);
    expect(screen.getByLabelText(label).props.value).toBe(true);
  }
  await press('Voltar à série');
  jest.mocked(Haptics.impactAsync).mockClear();
  await enter('20', '10');
  expect(Haptics.impactAsync).not.toHaveBeenCalled();
  const state = AppState.currentState;
  AppState.currentState = 'active';
  jest.useFakeTimers();
  try {
    saveSet.mockImplementation(async (...args) => {
      const result = commitSet(...args);
      if (args[3]) result.session = seedActiveSession(s => { s.rest = { source: args[1], endsAt: Date.now() + 3000 }; });
      return result;
    });
    await fireEvent.press(action());
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenLastCalledWith(expect.objectContaining({
      trigger: expect.objectContaining({ channelId: 'rest-vibrate' }),
    }));
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(3000); });
    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
    AppState.currentState = state;
  }
});
