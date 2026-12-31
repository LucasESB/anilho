import { afterEach, expect, jest, test } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import { loadWorkoutStart, remountApp } from './workout-fixture';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Leave the unrelated background activity refresh queued during the test.
globalThis.requestIdleCallback = jest.fn(() => 1);
globalThis.cancelIdleCallback = jest.fn();

function newInstallation() {
  loadWorkoutStart.mockResolvedValue({
    session: null, plans: [], objectives: [], activity: [], last: null,
    blockedPlans: [], blockedSession: undefined, blockedPlanId: undefined, legacyWarning: undefined,
    hasSavedWorkoutData: false,
  });
}

afterEach(async () => {
  await AsyncStorage.clear();
});

test('guia a primeira abertura, conclui e permite rever o tutorial depois de reabrir', async () => {
  newInstallation();
  await remountApp();
  await screen.findByRole('header', { name: 'Monte sua primeira ficha' });
  await fireEvent.press(screen.getByRole('button', { name: 'Próximo' }));
  await screen.findByRole('header', { name: 'Inicie ou retome um treino' });
  await fireEvent.press(screen.getByRole('button', { name: 'Etapa anterior' }));
  await screen.findByRole('header', { name: 'Monte sua primeira ficha' });
  for (const title of ['Inicie ou retome um treino', 'Registre suas séries', 'Acompanhe sua evolução']) {
    await fireEvent.press(screen.getByRole('button', { name: 'Próximo' }));
    await screen.findByRole('header', { name: title });
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Concluir tutorial' }));
  await screen.findByRole('header', { name: 'Minhas fichas' });

  await remountApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Como usar o Anilhô' }));
  await screen.findByRole('header', { name: 'Monte sua primeira ficha' });
  await fireEvent.press(screen.getByRole('button', { name: 'Fechar tutorial' }));
  await screen.findByRole('header', { name: 'Minhas fichas' });
});

test('pular libera o app e impede a exibição automática na próxima abertura', async () => {
  newInstallation();
  await remountApp();
  await fireEvent.press(await screen.findByRole('button', { name: 'Pular tutorial' }));
  await screen.findByRole('header', { name: 'Minhas fichas' });
  await remountApp();
  await screen.findByRole('button', { name: 'Criar ficha' });
  expect(screen.queryByRole('button', { name: 'Pular tutorial' })).not.toBeOnTheScreen();
});
