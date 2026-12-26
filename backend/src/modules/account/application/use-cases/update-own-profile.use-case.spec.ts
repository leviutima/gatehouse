import { AccountSetup, accountSetup } from '../../testing/account-setup.js';
import { UpdateOwnProfileUseCase } from './update-own-profile.use-case.js';

describe('UpdateOwnProfileUseCase', () => {
  let setup: AccountSetup;
  let update: UpdateOwnProfileUseCase;

  beforeEach(async () => {
    setup = await accountSetup();
    update = new UpdateOwnProfileUseCase(setup.finder, setup.users);
  });

  it('changes and clears only the name of the holder', async () => {
    const bia = await setup.addUser('bia');

    await update.execute(setup.holder, { name: 'Ana Souza' });

    expect(await setup.ana()).toMatchObject({
      name: 'Ana Souza',
      username: 'ana',
      email: 'ana@shop.example',
    });
    await expect(
      setup.users.findById(setup.realm.id, bia.id),
    ).resolves.toMatchObject({ name: null });

    await update.execute(setup.holder, { name: null });

    expect((await setup.ana()).name).toBeNull();
  });

  it('keeps the name when it is not sent', async () => {
    await update.execute(setup.holder, { name: 'Ana Souza' });

    await update.execute(setup.holder, {});

    expect((await setup.ana()).name).toBe('Ana Souza');
  });
});
