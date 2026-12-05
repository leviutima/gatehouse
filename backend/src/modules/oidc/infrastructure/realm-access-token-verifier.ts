import { Injectable } from '@nestjs/common';
import type { Principal } from '../../../shared/application/auth/principal.js';
import { TokenVerifier } from '../../../shared/application/auth/token-verifier.js';
import { AccessTokenReader } from '../application/access-token-reader.js';
import { AccessTokenActivity } from '../application/services/access-token-activity.js';

@Injectable()
export class RealmAccessTokenVerifier extends TokenVerifier {
  constructor(
    private readonly reader: AccessTokenReader,
    private readonly activity: AccessTokenActivity,
  ) {
    super();
  }

  async verify(token: string): Promise<Principal | null> {
    const read = await this.reader.read(token);
    if (!read || !(await this.activity.isActive(read))) {
      return null;
    }

    return {
      subject: read.subject,
      realm: read.realm.name,
      clientId: read.clientId,
      scopes: read.scopes,
    };
  }
}
