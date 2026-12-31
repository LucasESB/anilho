import { afterEach, beforeEach, expect, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Alert } from 'react-native';
import App from '../../App';
import * as storage from '../../src/storage';
import { parseSet, type Session, type TrainingSet } from '../../src/workout';

jest.mock('expo-font', () => ({ useFonts: () => [true] }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: true })),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'anilho-rest'),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: () => { throw new Error('SQLite nativo fora do piloto.'); },
}));
jest.mock('../../src/storage', () => ({
  ...jest.requireActual<typeof storage>('../../src/storage'),
  loadWorkoutStart: jest.fn(),
  loadStatistics: jest.fn(async () => ({ groups: [], exercises: [], reports: [] })),
  saveObjective: jest.fn(),
  loadPlanDraft: jest.fn(),
  savePlanDraft: jest.fn(async () => undefined),
  loadWorkout: jest.fn(),
  startWorkout: jest.fn(),
  loadPrevious: jest.fn(),
  saveSet: jest.fn(),
  changeRest: jest.fn(),
  listLibraryExercises: jest.fn(),
  listRecentLibraryExerciseIds: jest.fn(),
  listExerciseHistory: jest.fn(),
  listHistoryIndex: jest.fn(),
  loadHistoryPage: jest.fn(),
  loadHistoryDetail: jest.fn(),
  loadHistoryEntry: jest.fn(),
  finishWorkout: jest.fn(),
  reviewPlan: jest.fn(),
}));

export const { loadWorkoutStart, loadWorkout, startWorkout, loadPrevious, saveSet } = jest.mocked(storage);
export const navigationStorage = jest.mocked({
  saveObjective: storage.saveObjective,
  loadPlanDraft: storage.loadPlanDraft,
  changeRest: storage.changeRest,
  listLibraryExercises: storage.listLibraryExercises,
  listRecentLibraryExerciseIds: storage.listRecentLibraryExerciseIds,
  listExerciseHistory: storage.listExerciseHistory,
  listHistoryIndex: storage.listHistoryIndex,
  loadHistoryPage: storage.loadHistoryPage,
  loadHistoryDetail: storage.loadHistoryDetail,
  loadHistoryEntry: storage.loadHistoryEntry,
  finishWorkout: storage.finishWorkout,
  reviewPlan: storage.reviewPlan,
});
export const completionCalls = () => saveSet.mock.calls.filter(([, , , complete]) => complete);

const timestamp = 1_800_000_000_000;

function activeSession(): Session {
  const firstSet: TrainingSet = {
    id: 21, number: 1, exercise: 0, grams: 20000, reps: 10,
    targetGrams: 20000, targetReps: 10, completedAt: null, stoppedAt: null,
    drops: [], tempo: null, restPauseSeconds: null,
  };
  return {
    id: 7, planId: 3, name: 'Treino A', division: '', objective: '',
    startedAt: timestamp, rest: null, circuits: [],
    exercises: [{
      id: 'agachamento', libraryId: 1, name: 'Agachamento', position: 0,
      rest: 0, detail: '', guidance: null, note: null, skipped: 0,
      originalLibraryId: null, originalName: null,
    }],
    sets: [firstSet, { ...firstSet, drops: [], id: 22, number: 2, grams: 22000, targetGrams: 22000 }],
  };
}

export type SaveResult = Awaited<ReturnType<typeof storage.saveSet>>;
let persisted: Session;
let app: Awaited<ReturnType<typeof render>>;

// The first render can transform lazy React Native imports with a cold cache.
// Give setup its own budget without extending the deadline for user interactions.
beforeEach(async () => {
  persisted = activeSession();
  const read = () => ({
    session: structuredClone(persisted), plans: [], objectives: [], activity: [], last: null,
    blockedPlans: [], blockedSession: undefined, blockedPlanId: undefined, legacyWarning: undefined,
  });
  loadWorkoutStart.mockImplementation(async () => ({ ...read(), hasSavedWorkoutData: true }));
  navigationStorage.loadPlanDraft.mockResolvedValue(undefined);
  loadWorkout.mockImplementation(async () => read());
  startWorkout.mockImplementation(async () => structuredClone(persisted));
  loadPrevious.mockImplementation(async () => new Map());
  saveSet.mockImplementation(async (...args) => commitSet(...args));
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  app = await render(<App />);
}, 15_000);

afterEach(() => {
  jest.restoreAllMocks();
  for (const mock of Object.values(navigationStorage)) mock.mockReset();
  for (const mock of [loadWorkoutStart, loadWorkout, startWorkout, loadPrevious, saveSet]) mock.mockReset();
});

export function seedActiveSession(update: (session: Session) => void) {
  update(persisted);
  return structuredClone(persisted);
}

// Store just the response fields needed by the UI. Conversion uses the same
// production parser as saveSet in SQLite.
export function commitSet(...[, setId, input, complete]: Parameters<typeof storage.saveSet>): SaveResult {
  persisted.sets = persisted.sets.map(set => set.id === setId
    ? { ...set, ...parseSet(input), completedAt: complete ? timestamp + 1 : null }
    : set);
  return { session: structuredClone(persisted), personalRecord: false };
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(accept => { resolve = accept; });
  return { promise, resolve };
}

export async function launchWorkout() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Retomar treino' }));
}

export async function openWorkout() {
  await launchWorkout();
  await screen.findByRole('header', { name: 'Agachamento' });
}

export async function remountApp() {
  await unmountApp();
  app = await render(<App />);
}

export async function unmountApp() {
  await app.unmount();
}

export function action(series = 1) {
  return screen.getByRole('button', { name: 'Concluir série, Agachamento, Série ' + series });
}
export function loadField(series = 1) {
  return screen.getByLabelText('Carga em quilogramas, Série ' + series);
}
export function repsField(series = 1) {
  return screen.getByLabelText('Repetições, Série ' + series);
}
export async function enter(kg: string, reps: string) {
  await fireEvent.changeText(loadField(), kg);
  await fireEvent.changeText(repsField(), reps);
}
export function expectProgress(completed: number) {
  expect(screen.getByText(completed + ' de 2 séries concluídas')).toBeOnTheScreen();
}

export function alertButtons(title: string) {
  const calls = jest.mocked(Alert.alert).mock.calls.filter(([message]) => message === title);
  expect(calls).toHaveLength(1);
  return calls[0][2] ?? [];
}

export async function pressAlert(title: string, label: string) {
  const button = alertButtons(title).find(item => item.text === label);
  expect(button?.onPress).toEqual(expect.any(Function));
  await act(async () => { button?.onPress?.(); });
}
