import { expect, jest, test } from '@jest/globals';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';
import {
  action, alertButtons, commitSet, completionCalls, deferred, enter, expectProgress,
  launchWorkout, loadField, loadPrevious, loadWorkout, loadWorkoutStart, openWorkout, pressAlert,
  remountApp, repsField, saveSet, startWorkout,
} from './workout-fixture';
import { UnconfirmedWrite } from '../../src/storage';

const syntheticError = new Error('falha sintética do driver');
const uncertain = 'Não foi possível confirmar a gravação.';

function failNextFeedback() {
  const method = Platform.OS === 'ios' ? 'announceForAccessibilityWithOptions' : 'announceForAccessibility';
  jest.spyOn(AccessibilityInfo, method).mockImplementationOnce(() => { throw syntheticError; });
}

test('falha antes da confirmação mantém exercício, valores e série selecionada', async () => {
  await openWorkout();
  await enter('25,75', '13');
  saveSet.mockRejectedValueOnce(syntheticError);
  await fireEvent.press(action());

  expect(alertButtons('Não foi possível salvar as alterações.').map(button => button.text)).toEqual(['Fechar']);
  expect(screen.getByRole('header', { name: 'Agachamento' })).toBeOnTheScreen();
  expectProgress(0);
  expect(loadField()).toHaveDisplayValue('25,75');
  expect(repsField()).toHaveDisplayValue('13');
  expect(action()).toBeEnabled();
  expect(completionCalls()).toEqual([[7, 21, { kg: '25,75', reps: '13' }, true, 0]]);
  expect(loadWorkout).not.toHaveBeenCalled();
  expect(loadPrevious).toHaveBeenCalledTimes(1);
});

test('Tentar novamente repete a leitura de referências após confirmar a retomada', async () => {
  await openWorkout();
  await fireEvent.press(action());
  await remountApp();

  loadPrevious.mockRejectedValueOnce(syntheticError);
  await launchWorkout();
  expect(startWorkout.mock.calls).toEqual([[3], [3]]);
  expect(loadPrevious.mock.calls).toEqual([[7], [7]]);
  expect(completionCalls()).toHaveLength(1);

  await pressAlert('Não foi possível carregar os dados.', 'Tentar novamente');
  expect(loadPrevious.mock.calls).toEqual([[7], [7], [7]]);
  expect(startWorkout).toHaveBeenCalledTimes(2);
  expect(saveSet).toHaveBeenCalledTimes(1);
  expectProgress(1);
  expect(action(2)).toBeEnabled();
});

test('a falha após confirmar o registro recarrega o estado e bloqueia comandos durante a leitura', async () => {
  await openWorkout();
  failNextFeedback();
  const snapshot = deferred<void>();
  const readPersisted = loadWorkout.getMockImplementation()!;
  loadWorkout.mockImplementationOnce(async () => {
    await snapshot.promise;
    return readPersisted();
  });
  try {
    await fireEvent.press(action());

    expect(alertButtons('Não foi possível atualizar a tela.').map(button => button.text)).toEqual(['Fechar']);
    expect(loadWorkout).toHaveBeenCalledTimes(1);
    expect(loadPrevious).toHaveBeenCalledTimes(1);
    const blocked = action(2);
    expect(blocked).toBeDisabled();
    await fireEvent.press(blocked);
    expect(saveSet).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => { snapshot.resolve(); });
  }

  expect(loadPrevious.mock.calls).toEqual([[7], [7]]);
  await fireEvent.press(screen.getByRole('button', { name: /Agachamento.*1 de 2 séries concluídas/ }));
  expectProgress(1);
  expect(action(2)).toBeEnabled();
  expect(saveSet).toHaveBeenCalledTimes(1);
});

test('recarrega somente por leitura quando a tentativa após o registro falha', async () => {
  await openWorkout();
  failNextFeedback();
  loadWorkout.mockRejectedValueOnce(syntheticError);
  await fireEvent.press(action());

  expect(screen.getByText('Não foi possível atualizar os dados do treino.')).toBeOnTheScreen();
  expect(action(2)).toBeDisabled();
  expect(loadWorkout).toHaveBeenCalledTimes(1);
  expect(loadPrevious).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByRole('button', { name: 'Recarregar dados' }));

  expect(loadWorkout).toHaveBeenCalledTimes(2);
  expect(loadPrevious.mock.calls).toEqual([[7], [7]]);
  expect(saveSet).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByRole('button', { name: /Agachamento.*1 de 2 séries concluídas/ }));
  expectProgress(1);
  expect(action(2)).toBeEnabled();
});

test('confirmação incerta verifica o resultado persistido sem repetir a escrita', async () => {
  await openWorkout();
  const verify = jest.fn(async () => result);
  const verifyLater = jest.fn(async () => { throw new UnconfirmedWrite(verify); });
  let result: ReturnType<typeof commitSet>;
  saveSet.mockImplementationOnce(async (...args) => {
    result = commitSet(...args);
    throw new UnconfirmedWrite(verifyLater);
  });
  await fireEvent.press(action());

  expectProgress(0);
  expect(action()).toBeDisabled();
  expect(screen.getByText(uncertain)).toBeOnTheScreen();
  expect(verifyLater).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Recarregar dados' }));
  expect(verifyLater).toHaveBeenCalledTimes(1);
  expectProgress(0);
  expect(action()).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Recarregar dados' }));

  expect(verify).toHaveBeenCalledTimes(1);
  expect(saveSet).toHaveBeenCalledTimes(1);
  expect(loadWorkout).not.toHaveBeenCalled();
  expect(loadPrevious).toHaveBeenCalledTimes(1);
  expectProgress(1);
  expect(action(2)).toBeEnabled();
});

test('verificação de gravação revertida mantém os valores e permite continuar', async () => {
  await openWorkout();
  await enter('25', '13');
  const verify = jest.fn(async () => { throw syntheticError; });
  saveSet.mockRejectedValueOnce(new UnconfirmedWrite(verify));
  await fireEvent.press(action());
  await pressAlert(uncertain, 'Recarregar dados');

  expect(alertButtons('Não foi possível salvar as alterações.').map(button => button.text)).toEqual(['Fechar']);
  expect(verify).toHaveBeenCalledTimes(1);
  expect(completionCalls()).toHaveLength(1);
  expect(loadWorkout).not.toHaveBeenCalled();
  expect(loadPrevious).toHaveBeenCalledTimes(1);
  expectProgress(0);
  expect(loadField()).toHaveDisplayValue('25');
  expect(repsField()).toHaveDisplayValue('13');
  expect(action()).toBeEnabled();
});

test('remontar o aplicativo retoma com uma única série concluída', async () => {
  await openWorkout();
  await fireEvent.press(action());
  await remountApp();

  await openWorkout();
  expect(loadWorkoutStart).toHaveBeenCalledTimes(2);
  expect(startWorkout.mock.calls).toEqual([[3], [3]]);
  expect(loadPrevious.mock.calls).toEqual([[7], [7]]);
  expect(saveSet).toHaveBeenCalledTimes(1);
  expectProgress(1);
  expect(action(2)).toBeEnabled();
  expect(loadField(2)).toHaveDisplayValue('22');
});
