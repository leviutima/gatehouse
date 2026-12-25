import { SessionNotFoundError } from '../../../sessions/domain/errors/session-not-found.error.js';
import { AccountSetup, accountSetup } from '../../testing/account-setup.js';
import { EndOtherSessionsUseCase } from './end-other-sessions.use-case.js';
import { EndOwnSessionUseCase } from './end-own-session.use-case.js';
import { ListOwnSessionsUseCase } from './list-own-sessions.use-case.js';

describe('Own sessions', () => {
  let setup: AccountSetup;
  let otherId: string;
  let ofBiaId: string;

  const remaining = () => setup.sessions.sessions.map(({ id }) => id);

  beforeEach(async () => {
    setup = await accountSetup();
    otherId = (await setup.addSession(setup.holder.userId, 60)).id;
    const bia = await setup.addUser('bia');
    ofBiaId = (await setup.addSession(bia.id)).id;
  });

  it('lists only the active sessions of the user', async () => {
    const list = new ListOwnSessionsUseCase(
      setup.finder,
      setup.sessions,
      setup.clock,
    );
    const ids = async () =>
      (await list.execute(setup.holder)).map(({ session }) => session.id);

    await expect(ids()).resolves.toEqual([setup.holder.sessionId, otherId]);
    setup.clock.advance(60);
    await expect(ids()).resolves.toEqual([setup.holder.sessionId]);
  });

  it('ends one session but never one of somebody else', async () => {
    const end = new EndOwnSessionUseCase(setup.finder, setup.sessions);

    await end.execute(setup.holder, otherId);

    expect(remaining()).toEqual([setup.holder.sessionId, ofBiaId]);
    await expect(end.execute(setup.holder, ofBiaId)).rejects.toBeInstanceOf(
      SessionNotFoundError,
    );
    expect(remaining()).toContain(ofBiaId);
  });

  it('ends every session but the current one', async () => {
    await new EndOtherSessionsUseCase(setup.finder, setup.sessions).execute(
      setup.holder,
    );

    expect(remaining()).toEqual([setup.holder.sessionId, ofBiaId]);
  });
});
