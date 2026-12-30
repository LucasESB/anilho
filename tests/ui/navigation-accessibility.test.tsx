import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Alert, AppState, Keyboard, Platform } from 'react-native';
import {
  action, alertButtons, commitSet, deferred, navigationStorage, loadField, openWorkout, pressAlert, remountApp, repsField, saveSet,
  seedActiveSession, unmountApp,
} from './workout-fixture';
import { comparePlan } from '../../src/planChanges';
import { historyPageSize, type WorkoutReport } from '../../src/storage';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(button(name));
const heading = (name: string) => screen.getByRole('header', { name });

beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
  jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockClear().mockImplementation(() => {});
});

async function expectFocus(target: ReturnType<typeof button>) {
  // The RN Jest preset exposes View/Text refs as MockComponent instances.
  // Match their identity to the semantically queried host element's ancestry.
  const matchesTarget = (ref: unknown) => {
    if (!ref) return false;
    if (Object.is(ref, target)) return true;
    let fiber = target.unstable_fiber;
    while (fiber) {
      if (Object.is(ref, fiber.stateNode)) return true;
      fiber = fiber.return;
    }
    return false;
  };
  await waitFor(() => {
    const call = jest.mocked(AccessibilityInfo.sendAccessibilityEvent).mock.lastCall;
    expect(call?.[1] === 'focus' && matchesTarget(call[0])).toBe(true);
  });
}

function modalEvent(event: 'onShow' | 'onRequestClose') {
  // These native lifecycle events do not have a userEvent equivalent.
  const modals = screen.container.queryAll(node => node.type === 'Modal');
  expect(modals).toHaveLength(1);
  return fireEvent(modals[0], event, { nativeEvent: {} });
}

function detachRowRef(row: ReturnType<typeof button>) {
  // Reproduce a missing native handle without replacing the virtualized list.
  // The renderer doesn't evict rows based on a measured viewport.
  let fiber = row.unstable_fiber;
  while (fiber && typeof fiber.ref !== 'function') fiber = fiber.return;
  const ref = fiber?.ref;
  if (typeof ref !== 'function') throw new Error('A linha precisa encaminhar uma ref.');
  ref(null);
}

async function returnWithoutRow(close: () => Promise<unknown>, row: () => ReturnType<typeof button>, title: string) {
  const reader = deferred<boolean>();
  const check = jest.mocked(AccessibilityInfo.isScreenReaderEnabled);
  check.mockImplementation(() => reader.promise);
  try {
    await close();
    detachRowRef(row());
  } finally {
    await act(async () => { reader.resolve(true); });
    check.mockResolvedValue(true);
  }
  await expectFocus(heading(title));
}

describe('Seletor de substituição', () => {
  beforeEach(async () => {
    navigationStorage.listLibraryExercises.mockResolvedValue([
      { id: 1, name: 'Agachamento', muscleGroup: 'quadriceps' },
      { id: 2, name: 'Agachamento frontal', muscleGroup: 'quadriceps' },
      { id: 3, name: 'Agachamento frontal com pausa', muscleGroup: 'quadriceps' },
      { id: 4, name: 'Agachamento frontal sumô', muscleGroup: 'glutes' },
      { id: 5, name: 'Agachamento no banco', muscleGroup: 'quadriceps' },
    ]);
    navigationStorage.listRecentLibraryExerciseIds.mockResolvedValue([]);
    navigationStorage.listExerciseHistory.mockResolvedValue({ entries: [], record: undefined, notes: [] });

    await openWorkout();
    await press('Opções de Agachamento');
    await press('Substituir exercício');
  }, 15_000);

  test.each(['interface', 'Android', 'interface com acionador indisponível'])(
    'F06 volta da consulta do substituto por %s', async route => {
    const search = screen.getByLabelText('Buscar exercício pelo nome');
    await fireEvent.changeText(search, 'frontal');
    await fireEvent.press(await screen.findByRole('button', { name: 'Quadríceps' }));
    await modalEvent('onShow');
    await expectFocus(heading('Substituir exercício'));

    const origin = 'Consultar histórico de Agachamento frontal com pausa';
    await press(origin);
    expect(heading('Agachamento frontal com pausa')).toBeOnTheScreen();
    await expectFocus(heading('Histórico'));
    expect(navigationStorage.listExerciseHistory).toHaveBeenCalledWith(3, undefined, true, expect.anything());
    expect(screen.queryByRole('button', { name: origin })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: origin, includeHiddenElements: true })).not.toBeVisible();

    if (route === 'Android') await modalEvent('onRequestClose');
    else if (route === 'interface com acionador indisponível') {
      await returnWithoutRow(() => press('Voltar à biblioteca'), () => button(origin), 'Substituir exercício');
    } else await press('Voltar à biblioteca');

    expect(screen.getByLabelText('Buscar exercício pelo nome')).toHaveDisplayValue('frontal');
    expect(button('Quadríceps')).toBeSelected();
    expect(button('Consultar histórico de Agachamento frontal')).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Substituir por Agachamento frontal sumô' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Substituir por Agachamento no banco' })).not.toBeOnTheScreen();
    if (route !== 'interface com acionador indisponível') await expectFocus(button(origin));
    await press('Cancelar substituição');
    await expectFocus(button('Opções de Agachamento'));

    await press('Opções de Agachamento');
    await press('Substituir exercício');
    expect(screen.getByLabelText('Buscar exercício pelo nome')).toHaveDisplayValue('');
    await screen.findByRole('button', { name: 'Substituir por Agachamento frontal sumô' });
    expect(screen.queryByRole('button', { name: 'Substituir por Agachamento' })).not.toBeOnTheScreen();
  });

  test('F06 cancela o pedido de foco da consulta ao voltar antes da resposta do leitor', async () => {
    await modalEvent('onShow');
    await expectFocus(heading('Substituir exercício'));
    const origin = 'Consultar histórico de Agachamento frontal';
    await screen.findByRole('button', { name: origin });
    const check = jest.mocked(AccessibilityInfo.isScreenReaderEnabled);
    const bridge = jest.mocked(AccessibilityInfo.sendAccessibilityEvent);
    bridge.mockClear();
    const slowReader = deferred<boolean>();
    const checksBefore = check.mock.calls.length;
    check.mockImplementationOnce(() => slowReader.promise);
    try {
      await press(origin);
      expect(heading('Histórico')).toBeOnTheScreen();
      await waitFor(() => expect(check.mock.calls.length).toBeGreaterThan(checksBefore));
      await press('Voltar à biblioteca');
    } finally {
      await act(async () => { slowReader.resolve(true); });
    }
    await expectFocus(button(origin));
    expect(bridge).toHaveBeenCalledTimes(1);
  });

});

test.each(['entrada disponível', 'entrada indisponível'])(
  'F06 preserva filtro e página do histórico ao voltar do detalhe com %s', async availability => {
  const session = seedActiveSession(() => {});
  const endedAt = Date.now() - 60_000;
  const reports: WorkoutReport[] = Array.from({ length: historyPageSize + 2 }, (_, index) => ({
    id: index + 100, planId: 3, name: `Sessão ${index + 1}`, objective: 'Força', division: '',
    startedAt: endedAt - 60_000, endedAt, done: 1, registered: 1, total: 2,
    exercises: 1, volume: null, repetitions: 10, records: [], increases: [],
  }));
  const other = { ...reports[0], id: 99, planId: 4, name: 'Outro treino', objective: 'Resistência' };
  const all = [other, ...reports];
  navigationStorage.listHistoryIndex.mockResolvedValue(all);
  navigationStorage.loadHistoryPage.mockImplementation(async ids => ids.map(id => all.find(entry => entry.id === id)!));
  const entry = reports[0];
  navigationStorage.loadHistoryDetail.mockResolvedValue({ entry, session: { ...session, id: entry.id } });

  await fireEvent.press(await screen.findByRole('tab', { name: 'Histórico' }));
  await press('30 dias');
  await press('Todos');
  await fireEvent.press(screen.getByRole('radio', { name: 'Força' }));
  await press('Ficha, Todas as fichas');
  await fireEvent.press(screen.getByRole('radio', { name: 'Sessão 1 · Força' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Carregar mais treinos' }));
  await waitFor(() => expect(navigationStorage.loadHistoryPage).toHaveBeenCalledWith(
    reports.slice(historyPageSize).map(report => report.id), expect.anything(),
  ));
  const name = new RegExp(`^\\d.*\\b${entry.name}\\b`);
  await fireEvent.press(await screen.findByRole('button', { name }));
  expect(heading('Registro do treino')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name })).not.toBeOnTheScreen();
  const hidden = screen.getByRole('button', { name, includeHiddenElements: true });
  expect(hidden).not.toBeVisible();
  expect(hidden).toBeDisabled();
  await fireEvent.press(hidden);
  expect(navigationStorage.loadHistoryDetail).toHaveBeenCalledTimes(1);
  expect(navigationStorage.loadHistoryDetail).toHaveBeenCalledWith(entry.id, expect.anything());
  const pageReads = navigationStorage.loadHistoryPage.mock.calls.length;

  if (availability === 'entrada indisponível') {
    await returnWithoutRow(() => press('Voltar'), () => button(name), 'Histórico');
  } else {
    await press('Voltar');
    await expectFocus(button(name));
  }
  expect(button('30 dias')).toBeSelected();
  expect(button('Força')).toBeEnabled();
  expect(button('Ficha, Sessão 1 · Força')).toBeEnabled();
  expect(screen.queryByRole('button', { name: /Outro treino/ })).not.toBeOnTheScreen();
  expect(navigationStorage.loadHistoryPage).toHaveBeenCalledTimes(pageReads);
});

test('F06 devolve o foco ao menu após fechar observações e avança entre séries e exercícios', async () => {
  const longName = 'Agachamento frontal com barra e pausa prolongada na posição inferior';
  seedActiveSession(session => {
    session.exercises.push({ ...session.exercises[0], id: 'frontal', libraryId: 2, position: 1, name: longName });
    session.sets.push({ ...session.sets[0], id: 23, exercise: 1 });
  });
  await remountApp();
  await openWorkout();
  await press('Opções de Agachamento');
  await press('Adicionar observação');
  await modalEvent('onShow');
  expect(screen.getByLabelText('Observação')).toBeEnabled();
  await expectFocus(heading('Adicionar observação'));
  await press('Fechar');
  await expectFocus(button('Opções de Agachamento'));

  expect(loadField()).toHaveDisplayValue('20');
  expect(repsField()).toHaveDisplayValue('10');
  const saving = deferred<void>();
  saveSet.mockImplementationOnce(async (...args) => {
    await saving.promise;
    return commitSet(...args);
  });
  try {
    await fireEvent.press(action());
    expect(button('Salvando…')).toBeBusy();
    expect(button('Salvando…')).toBeDisabled();
  } finally {
    await act(async () => { saving.resolve(); });
  }
  expect(action(2)).toBeEnabled();
  await expectFocus(action(2));
  jest.mocked(AccessibilityInfo.sendAccessibilityEvent).mockClear();
  saveSet.mockRejectedValueOnce(new Error('gravação revertida na fixture'));
  await fireEvent.press(action(2));
  expect(alertButtons('Não foi possível salvar as alterações.').map(item => item.text)).toEqual(['Fechar']);
  expect(action(2)).toBeEnabled();
  expect(loadField(2)).toHaveDisplayValue('22');
  expect(AccessibilityInfo.sendAccessibilityEvent).not.toHaveBeenCalled();
  await fireEvent.press(action(2));
  expect(heading(longName)).toBeOnTheScreen();
  const next = button('Concluir série, ' + longName + ', Série 1');
  await expectFocus(next);
  expect(screen.queryByLabelText(longName + ', Série 1')).not.toBeOnTheScreen();
  expect(button('Desfazer último registro salvo')).toBeEnabled();
  expect(saveSet.mock.calls.map(call => call[1])).toEqual([21, 22, 22]);
});

test('F06 cancela a ordenação e devolve o foco às opções do treino', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear().mockImplementation(() => {});
  seedActiveSession(session => {
    session.exercises.push({ ...session.exercises[0], id: 'frontal', libraryId: 2, position: 1, name: 'Agachamento frontal' });
    session.sets.push({ ...session.sets[0], id: 23, exercise: 1 });
  });
  await remountApp();
  await openWorkout();
  await press('Opções do treino');
  await pressAlert('Opções do treino', 'Reordenar exercícios');
  await modalEvent('onShow');
  await expectFocus(heading('Reordenar exercícios'));
  expect(button('Subir Agachamento')).toBeDisabled();
  await press('Subir Agachamento frontal');
  expect(button('Subir Agachamento frontal')).toBeDisabled();
  expect(announce.mock.calls).toEqual([['Agachamento frontal, posição 1 de 2']]);
  await press('Cancelar');
  await expectFocus(button('Opções do treino'));
  expect(action()).toBeEnabled();
});

test('F06 revisa pendências puladas e conserva seleção e meta da ficha ao voltar dos detalhes', async () => {
  const session = seedActiveSession(current => {
    current.sets[0].completedAt = current.startedAt + 500;
    current.sets[1].targetReps = null;
    current.sets[1].targetGrams = null;
    current.exercises[0].skipped = 1;
  });
  const exercise = session.exercises[0];
  const diff = comparePlan({
    plan: {
      id: session.planId, name: session.name, objective: '', division: '',
      archivedAt: null, objectiveId: null, circuits: [],
      exercises: [{ ...exercise, libraryId: 1, sets: [{ grams: 20000, reps: 10, number: 1 }],
        drops: [], restPause: null, tempo: null }],
    },
    setIds: { [exercise.id]: [21] },
  }, session);
  if (!diff) throw new Error('A referência da fixture precisa ser compatível com a sessão.');
  const entry = {
    id: session.id, planId: session.planId, name: session.name, objective: '', division: '',
    startedAt: session.startedAt, endedAt: session.startedAt + 1000,
    done: 1, registered: 1, total: 2, exercises: 1, volume: null, repetitions: 10,
    records: [], increases: [], objectives: [], last: null,
  };
  navigationStorage.finishWorkout.mockResolvedValue(entry);
  navigationStorage.loadHistoryEntry.mockResolvedValue(session);
  navigationStorage.reviewPlan.mockResolvedValue({ diff, hasDraft: false, conflict: false });
  await remountApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Retomar treino' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Finalizar treino' }));
  await pressAlert('Finalizar treino?', 'Revisar exercícios');
  expect(heading('Exercícios')).toBeOnTheScreen();
  expect(screen.getByText('Pulado · Retomar exercício')).toBeOnTheScreen();
  expect(navigationStorage.finishWorkout).not.toHaveBeenCalled();

  jest.mocked(Alert.alert).mockClear();
  await press('Finalizar treino');
  await pressAlert('Finalizar treino?', 'Finalizar treino');
  expect(navigationStorage.finishWorkout).toHaveBeenCalledWith(session.id, 'partial');
  await expectFocus(heading('Treino finalizado'));
  const label = 'Posição original 1 · adicionar série 2 do treino ao final';
  const checkbox = () => screen.getByRole('checkbox', { name: label });
  await screen.findByRole('checkbox', { name: label });
  expect(button('Atualizar ficha')).toBeDisabled();
  await fireEvent.press(checkbox());
  const field = () => screen.getByLabelText(label + ', meta 1, Repetições');
  await fireEvent.changeText(field(), '13');
  await press('Ver detalhes');
  expect(heading('Registro do treino')).toBeOnTheScreen();
  await press('Voltar');
  await screen.findByRole('checkbox', { name: label });
  expect(checkbox()).toBeChecked();
  expect(field()).toHaveDisplayValue('13');
  expect(screen.getByText('Série 2 · 13 rep. · sem carga planejada')).toBeOnTheScreen();
  await expectFocus(heading('Treino finalizado'));
});

test('F06 anuncia o fim da pausa curta uma vez e expõe a etapa com o teclado aberto', async () => {
  jest.useFakeTimers();
  const previousState = AppState.currentState;
  AppState.currentState = 'active';
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear().mockImplementation(() => {});
  const keyboard = jest.spyOn(Keyboard, 'addListener');
  seedActiveSession(session => {
    const set = session.sets[0];
    set.completedAt = Date.now();
    set.restPauseSeconds = 3;
    set.drops = [{ step: 1, grams: 20000, reps: 4, completedAt: null }];
    session.rest = { source: set.id, short: true, endsAt: Date.now() + 3000 };
  });

  try {
    await remountApp();
    await openWorkout();
    const context = 'Pausa curta. A seguir, Agachamento, Série 1 · Bloco adicional 1 de 1.';
    expect(screen.getByLabelText(context)).toBeOnTheScreen();
    expect(button('Pausa curta')).toHaveAccessibilityValue({ text: '3 segundos' });
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(button('Pausa curta')).toHaveAccessibilityValue({ text: '2 segundos' });
    expect(screen.getByLabelText(context)).toBeOnTheScreen();
    expect(announce).not.toHaveBeenCalled();

    await act(async () => { jest.advanceTimersByTime(2000); });
    expect(announce.mock.calls).toEqual([['Pausa curta concluída.']]);
    expect(screen.getByText('00:00')).toBeOnTheScreen();
    const register = 'Registrar bloco adicional 1 de 1, Agachamento, Série 1 · Bloco adicional 1 de 1';
    expect(button(register)).toBeEnabled();
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(announce).toHaveBeenCalledTimes(1);

    const keyboardEvent = {
      duration: 0, easing: 'keyboard' as const,
      startCoordinates: { screenX: 0, screenY: 568, width: 320, height: 0 },
      endCoordinates: { screenX: 0, screenY: 330, width: 320, height: 238 },
      isEventFromThisApp: true,
    };
    const emitKeyboard = async (event: 'keyboardDidShow' | 'keyboardDidHide') => {
      const listeners = keyboard.mock.calls.filter(([name]) => name === event);
      expect(listeners.length).toBeGreaterThan(0);
      await act(async () => {
        for (const [, listener] of listeners) listener(keyboardEvent);
      });
    };
    await emitKeyboard('keyboardDidShow');
    expect(button('Ir para repetições')).toBeEnabled();
    expect(button(register)).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Pausa curta concluída' })).not.toBeOnTheScreen();
    await emitKeyboard('keyboardDidHide');
    expect(button('Pausa curta concluída')).toHaveAccessibilityValue({ text: '0 segundos' });
  } finally {
    await unmountApp();
    AppState.currentState = previousState;
    jest.useRealTimers();
  }
});
