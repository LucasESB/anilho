import { afterEach, expect, jest, test } from '@jest/globals';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { action, deferred, loadWorkoutStart, navigationStorage, openWorkout, pressAlert, remountApp, seedActiveSession } from './workout-fixture';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Objective, Plan } from '../../src/workout';

// Leave the unrelated background activity refresh queued during the test.
globalThis.requestIdleCallback = jest.fn(() => 1);
globalThis.cancelIdleCallback = jest.fn();

const strength: Objective = { id: 23, name: 'Ganhar força', autoSequence: 0, lastPlanId: null };
const saved = { plans: [], blockedPlans: [], objectives: [strength], last: null };

function home(objectives: Objective[] = [], plans: Plan[] = []) {
  loadWorkoutStart.mockResolvedValue({
    session: null, plans, objectives, activity: [], last: null,
    blockedPlans: [], blockedSession: undefined, blockedPlanId: undefined, legacyWarning: undefined,
    hasSavedWorkoutData: objectives.length > 0 || plans.length > 0,
  });
}

afterEach(async () => {
  await AsyncStorage.clear();
});

test('explica o objetivo e só abre a ficha vinculada depois de confirmar o cadastro', async () => {
  home();
  const pending = deferred<typeof saved>();
  navigationStorage.saveObjective.mockReturnValue(pending.promise);
  await remountApp();
  await screen.findByText(/Toque em Criar objetivo/);
  expect(screen.getByText(/Um objetivo reúne fichas/)).toBeOnTheScreen();
  const history = screen.getByRole('tab', { name: 'Histórico' });
  expect(history).toBeDisabled();
  await fireEvent.press(history);
  expect(navigationStorage.listHistoryIndex).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Criar ficha' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Próximo' })).not.toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Criar objetivo' }));
  await screen.findByText('Dê um nome ao objetivo');
  const field = screen.getByLabelText('Nome do objetivo');
  expect(field).toBeEnabled();
  await fireEvent(field, 'focus');
  expect(screen.getByRole('button', { name: 'Voltar' })).toBeDisabled();
  const save = screen.getByRole('button', { name: 'Salvar objetivo' });
  await fireEvent.changeText(field, '  ');
  expect(save).toBeDisabled();
  await fireEvent(field, 'submitEditing');
  expect(navigationStorage.saveObjective).not.toHaveBeenCalled();
  await fireEvent.changeText(field, ' Ganhar força ');
  await fireEvent(field, 'blur');
  await screen.findByText('Toque em Salvar objetivo');
  await fireEvent.press(save);
  expect(navigationStorage.saveObjective).toHaveBeenCalledWith(undefined, ' Ganhar força ');
  expect(save).toBeDisabled();
  await fireEvent.press(save);
  expect(navigationStorage.saveObjective).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/Toque em Criar ficha/)).not.toBeOnTheScreen();
  await act(async () => pending.resolve(saved));
  await screen.findByText(/A ficha ficará em “Ganhar força”/);
  expect(screen.getByRole('button', { name: 'Opções do objetivo' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Criar ficha' }));
  await screen.findByText(/Digite um nome para a ficha/);
  expect(navigationStorage.loadPlanDraft).toHaveBeenCalledWith('new:23');
  expect(screen.getByRole('button', { name: 'Objetivo da ficha, Ganhar força' })).toBeDisabled();
});

test('ao rever o guia, evita duplicatas e preserva o nome digitado se o usuário pular', async () => {
  home([strength]);
  navigationStorage.saveObjective.mockRejectedValueOnce(new Error('falha na gravação'));
  await remountApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Como usar o Anilhô' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Criar objetivo' }));
  const field = screen.getByLabelText('Nome do objetivo');
  await fireEvent.changeText(field, ' GANHAR FORÇA ');
  expect(screen.getByText('Já existe um objetivo com esse nome.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Salvar objetivo' })).toBeDisabled();
  await fireEvent(field, 'submitEditing');
  expect(navigationStorage.saveObjective).not.toHaveBeenCalled();
  await fireEvent.changeText(field, 'Resistência');
  await fireEvent.press(screen.getByRole('button', { name: 'Salvar objetivo' }));
  expect(navigationStorage.saveObjective).toHaveBeenCalledTimes(1);
  expect(field).toHaveDisplayValue('Resistência');
  await fireEvent.press(screen.getByRole('button', { name: 'Pular tutorial' }));
  expect(screen.getByLabelText('Nome do objetivo')).toHaveDisplayValue('Resistência');
  expect(screen.getByRole('button', { name: 'Voltar' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Salvar objetivo' })).toBeEnabled();
});

test('com uma ficha disponível, oferece um objetivo vazio e preserva rascunho com outro destino', async () => {
  home([strength], [{
    id: 3, name: 'Treino A', objective: '', objectiveId: null, division: '', archivedAt: null, circuits: [],
    exercises: [{
      id: 'agachamento', name: 'Agachamento', libraryId: 1, position: 0, detail: '', guidance: null, rest: 60,
      drops: [], restPause: null, tempo: null, sets: [{ number: 1, grams: null, reps: 10 }],
    }],
  }]);
  navigationStorage.loadPlanDraft.mockResolvedValue({ name: 'Treino B', objective: '', blocks: [] });
  await remountApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Como usar o Anilhô' }));
  expect(screen.getByRole('button', { name: 'Iniciar Treino A, sem objetivo' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Criar objetivo' })).toBeEnabled();
  await fireEvent.press(screen.getByRole('button', { name: /^Ganhar força/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Criar ficha' }));
  await pressAlert('Rascunho com outro objetivo', 'Escolher outro objetivo');
  jest.mocked(Alert.alert).mockClear();
  await screen.findByText('Por onde quer começar?');
  await fireEvent.press(screen.getByRole('button', { name: /^Ganhar força/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Criar ficha' }));
  await pressAlert('Rascunho com outro objetivo', 'Sair e editar');
  expect(screen.getByLabelText('Nome da ficha')).toHaveDisplayValue('Treino B');
  expect(screen.getByRole('button', { name: 'Objetivo da ficha, Sem objetivo' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Pular tutorial' })).not.toBeOnTheScreen();
});

test('ao rever o guia, aceita um objetivo vazio e aguarda os controles reais do editor e da biblioteca', async () => {
  home([strength]);
  navigationStorage.listLibraryExercises.mockResolvedValue([
    { id: 1, name: 'Agachamento', muscleGroup: 'quadriceps' },
  ]);
  navigationStorage.listRecentLibraryExerciseIds.mockResolvedValue([]);
  await remountApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Como usar o Anilhô' }));
  await fireEvent.press(screen.getByRole('button', { name: /^Ganhar força/ }));
  await screen.findByText(/Toque em Criar ficha/);
  expect(navigationStorage.saveObjective).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Criar ficha' }));
  await screen.findByText(/Digite um nome para a ficha/);
  const name = screen.getByLabelText('Nome da ficha');
  expect(name).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Adicionar exercício' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Salvar ficha' })).toBeDisabled();
  await fireEvent.changeText(name, '   ');
  expect(screen.queryByText(/Toque em Adicionar exercício/)).not.toBeOnTheScreen();
  await fireEvent.changeText(name, 'Treino A');
  await screen.findByText(/Toque em Adicionar exercício/);
  await fireEvent.press(screen.getByRole('button', { name: 'Adicionar exercício' }));
  await screen.findByText(/Busque pelo nome/);
  expect(screen.getByRole('button', { name: 'Cadastrar novo exercício' })).toBeDisabled();
  const exercise = await screen.findByRole('checkbox', { name: 'Agachamento' });
  await fireEvent.press(exercise);
  await screen.findByText(/Confirme a seleção/);
  await fireEvent.press(exercise);
  await screen.findByText(/Busque pelo nome/);
  await fireEvent.press(exercise);
  await fireEvent.press(screen.getByRole('button', { name: 'Adicionar 1 exercício' }));
  await screen.findByText(/Quantas séries/);
  expect(screen.getByRole('button', { name: 'Salvar ficha' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Repetições, 12' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Séries, 3' }));
  await screen.findByText(/Quantas repetições/);
  expect(screen.getByLabelText('Quantidade de séries do exercício 1')).toHaveDisplayValue('3');
  const reps = screen.getByLabelText('Repetições de todas as séries do exercício 1');
  await fireEvent.changeText(reps, '0');
  expect(screen.getByRole('button', { name: 'Confirmar repetições' })).toBeDisabled();
  await fireEvent.changeText(reps, '13');
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmar repetições' }));
  await screen.findByText(/Confira as séries/);
  expect(reps).toHaveDisplayValue('13');
  expect(screen.getByRole('button', { name: 'Adicionar exercício' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Salvar ficha' })).toBeEnabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Pular tutorial' }));
  expect(screen.getByRole('button', { name: 'Adicionar exercício' })).toBeEnabled();
  expect(screen.getByLabelText('Nome da ficha')).toHaveDisplayValue('Treino A');
  expect(screen.queryByText(/Confira as séries/)).not.toBeOnTheScreen();
});

test('pular libera o app e impede a exibição automática na próxima abertura', async () => {
  home();
  await remountApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Pular tutorial' }));
  await screen.findByRole('header', { name: 'Minhas fichas' });
  await remountApp();
  await screen.findByRole('button', { name: 'Criar ficha' });
  expect(screen.queryByRole('button', { name: 'Pular tutorial' })).not.toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Como usar o Anilhô' }));
  await screen.findByText(/Toque em Criar objetivo/);
  await fireEvent.press(screen.getByRole('button', { name: 'Pular tutorial' }));
  expect(screen.queryByText(/Toque em Criar objetivo/)).not.toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Criar ficha' })).toBeEnabled();
  navigationStorage.saveObjective.mockResolvedValue(saved);
  await fireEvent.press(screen.getByRole('button', { name: 'Criar objetivo' }));
  await fireEvent.changeText(screen.getByLabelText('Nome do objetivo'), strength.name);
  await fireEvent.press(screen.getByRole('button', { name: 'Salvar objetivo' }));
  await screen.findByRole('header', { name: 'Minhas fichas' });
  expect(screen.getByRole('button', { name: 'Criar primeira ficha em Ganhar força' })).toBeEnabled();
});

test('o guia acompanha o treino real até a consulta de evolução', async () => {
  navigationStorage.finishWorkout.mockResolvedValue({
    id: 7, planId: 3, name: 'Treino A', objective: '', division: '',
    startedAt: 1800000000000, endedAt: 1800000001000,
    done: 2, registered: 2, total: 2, exercises: 1, volume: null, repetitions: 20,
    records: [], increases: [], objectives: [], last: null,
  });
  navigationStorage.listHistoryIndex.mockResolvedValue([]);
  navigationStorage.reviewPlan.mockResolvedValue(null);
  await fireEvent.press(await screen.findByRole('button', { name: 'Como usar o Anilhô' }));
  await screen.findByText(/Retome o treino para continuar/);
  await openWorkout();
  await screen.findByText(/Ajuste a carga/);
  expect(screen.getByRole('button', { name: 'Opções do treino' })).toBeDisabled();
  await fireEvent.press(action());
  expect(screen.queryByText(/Toque em Finalizar treino/)).not.toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Finalizar treino' })).toBeDisabled();
  await fireEvent.press(action(2));
  await screen.findByText(/Toque em Finalizar treino/);
  await fireEvent.press(screen.getByRole('button', { name: 'Finalizar treino' }));
  await screen.findByText(/Treino salvo!/);
  await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }));
  await screen.findByText(/Para continuar, toque em Evolução/);
  expect(screen.getByRole('tab', { name: 'Fichas' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('tab', { name: 'Evolução' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Concluir tutorial' }));
  expect(screen.queryByText(/Aqui você acompanha/)).not.toBeOnTheScreen();
});

test('destaca o descanso real e permite acrescentar tempo e pular antes da próxima série', async () => {
  const deadline = Date.now() + 60000;
  seedActiveSession(session => {
    session.sets[0].completedAt = Date.now();
    session.rest = { source: 21, endsAt: deadline };
  });
  navigationStorage.changeRest.mockImplementation(async (_id, source, command) =>
    seedActiveSession(session => {
      session.rest = command === 'skip' ? null : { source, endsAt: deadline + 15000 };
    }));
  await remountApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Como usar o Anilhô' }));
  await openWorkout();
  await screen.findByText(/O descanso começou/);
  await fireEvent.press(screen.getByRole('button', { name: 'Acrescentar 15 segundos ao descanso' }));
  expect(navigationStorage.changeRest).toHaveBeenCalledWith(7, 21, 'extend');
  await fireEvent.press(screen.getByRole('button', { name: 'Pular descanso' }));
  expect(navigationStorage.changeRest).toHaveBeenCalledWith(7, 21, 'skip');
  expect(screen.queryByText(/O descanso começou/)).not.toBeOnTheScreen();
  expect(action(2)).toBeEnabled();
});
