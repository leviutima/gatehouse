import { WeakPasswordError } from '../../../realms/domain/errors/weak-password.error.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { AccountLockedError } from '../../domain/errors/account-locked.error.js';
import { WrongPasswordError } from '../../domain/errors/wrong-password.error.js';
import {
  AccountSetup,
  accountSetup,
  CURRENT_PASSWORD,
} from '../../testing/account-setup.js';
import { ChangeOwnPasswordUseCase } from './change-own-password.use-case.js';

describe('ChangeOwnPasswordUseCase', () => {
  const newPassword = 'a-brand-new-password';
  let setup: AccountSetup;
  let useCase: ChangeOwnPasswordUseCase;

  beforeEach(async () => {
    setup = await accountSetup(
      aRealm({ name: 'shop', bruteForceProtected: true, maxLoginFailures: 2 }),
    );
    useCase = new ChangeOwnPasswordUseCase(
      setup.finder,
      setup.currentPassword,
      setup.users,
      setup.sessions,
      setup.attempts,
      setup.passwordHasher,
      setup.transactions,
    );
  });

  const change = (currentPassword: string, password = newPassword) =>
    useCase.execute(setup.holder, { currentPassword, newPassword: password });

  it('stores the new password and ends only the other sessions of the user', async () => {
    const bia = await setup.addUser('bia');
    await setup.addSession(setup.holder.userId);
    const ofBia = await setup.addSession(bia.id);

    await change(CURRENT_PASSWORD);

    expect((await setup.ana()).passwordHash).toBe(`hashed:${newPassword}`);
    expect(setup.sessions.sessions.map(({ id }) => id)).toEqual([
      setup.holder.sessionId,
      ofBia.id,
    ]);
  });

  it('counts a wrong current password and locks the account in the end', async () => {
    await expect(change('wrong')).rejects.toBeInstanceOf(WrongPasswordError);
    expect((await setup.ana()).loginFailures).toBe(1);
    await expect(change('wrong')).rejects.toBeInstanceOf(WrongPasswordError);

    await expect(change(CURRENT_PASSWORD)).rejects.toBeInstanceOf(
      AccountLockedError,
    );
    expect((await setup.ana()).passwordHash).toBe(`hashed:${CURRENT_PASSWORD}`);
  });

  it('clears the failures once the password changes', async () => {
    await expect(change('wrong')).rejects.toBeInstanceOf(WrongPasswordError);

    await change(CURRENT_PASSWORD);

    expect((await setup.ana()).loginFailures).toBe(0);
  });

  it('applies the password policy of the realm', async () => {
    await expect(change(CURRENT_PASSWORD, 'short')).rejects.toBeInstanceOf(
      WeakPasswordError,
    );
    expect(setup.sessions.sessions).toHaveLength(1);
  });
});
