import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import {
  MailSender,
  type MailMessage,
} from '../../application/mail/mail-sender.js';
import type { Env } from '../config/env.schema.js';

@Injectable()
export class NodemailerMailSender extends MailSender {
  private readonly transporter: Transporter | null;

  constructor(config: ConfigService<Env, true>) {
    super();
    const url = config.get('GATEHOUSE_SMTP_URL', { infer: true });
    const from = config.get('GATEHOUSE_MAIL_FROM', { infer: true });
    this.transporter = url && from ? createTransport(url, { from }) : null;
  }

  get enabled(): boolean {
    return this.transporter !== null;
  }

  async send(message: MailMessage): Promise<void> {
    if (!this.transporter) {
      throw new Error('Mail is not configured: set GATEHOUSE_SMTP_URL');
    }
    await this.transporter.sendMail(message);
  }
}
