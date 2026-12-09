import { Injectable } from '@nestjs/common';
import { KeyEncryptor } from '../../../../shared/application/crypto/key-encryptor.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { JwtClaims, JwtSigner } from '../jwt-signer.js';
import { SigningKeyRotator } from './signing-key-rotator.js';

@Injectable()
export class RealmTokenSigner {
  constructor(
    private readonly rotator: SigningKeyRotator,
    private readonly encryptor: KeyEncryptor,
    private readonly jwtSigner: JwtSigner,
  ) {}

  async sign(realm: Realm, typ: string, claims: JwtClaims): Promise<string> {
    const key = await this.rotator.current(realm);
    return this.jwtSigner.sign({
      privateKeyPkcs8: this.encryptor.decrypt(key.encryptedPrivateKey),
      algorithm: key.algorithm,
      kid: key.kid,
      typ,
      claims,
    });
  }
}
