import { Global, Module } from '@nestjs/common';
import { MailSender } from '../../application/mail/mail-sender.js';
import { NodemailerMailSender } from './nodemailer-mail-sender.js';

@Global()
@Module({
  providers: [{ provide: MailSender, useClass: NodemailerMailSender }],
  exports: [MailSender],
})
export class MailModule {}
