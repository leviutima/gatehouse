import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBody,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Audited } from '../../../audit/presentation/decorators/audited.decorator.js';
import { errorResponseSchema } from '../../../../shared/presentation/openapi/error-response.schema.js';
import { openApiSchema } from '../../../../shared/presentation/openapi/openapi-schema.js';
import { ZodValidationPipe } from '../../../../shared/presentation/pipes/zod-validation.pipe.js';
import { DEFAULT_UI_LOCALE } from '../../../oidc/application/ui-locales.js';
import type { AccountHolder } from '../../application/account-holder.js';
import { ChangeOwnPasswordUseCase } from '../../application/use-cases/change-own-password.use-case.js';
import { ConfirmOtpSetupUseCase } from '../../application/use-cases/confirm-otp-setup.use-case.js';
import { GetAccountUseCase } from '../../application/use-cases/get-account.use-case.js';
import { RemoveOwnOtpUseCase } from '../../application/use-cases/remove-own-otp.use-case.js';
import { RenewRecoveryCodesUseCase } from '../../application/use-cases/renew-recovery-codes.use-case.js';
import { RequestEmailChangeUseCase } from '../../application/use-cases/request-email-change.use-case.js';
import { StartOtpSetupUseCase } from '../../application/use-cases/start-otp-setup.use-case.js';
import { UpdateOwnProfileUseCase } from '../../application/use-cases/update-own-profile.use-case.js';
import { AccountAccess } from '../decorators/account-access.decorator.js';
import { CurrentAccount } from '../decorators/current-account.decorator.js';
import {
  AccountResponse,
  accountResponseSchema,
  changeEmailSchema,
  changePasswordSchema,
  confirmOtpSchema,
  currentPasswordSchema,
  OtpSetupResponse,
  otpSetupResponseSchema,
  RecoveryCodesResponse,
  recoveryCodesResponseSchema,
  toAccountResponse,
  toOtpSetupResponse,
  updateProfileSchema,
} from '../schemas/account.schemas.js';
import type {
  ChangeEmailRequest,
  ChangePasswordRequest,
  ConfirmOtpRequest,
  CurrentPasswordRequest,
  UpdateProfileRequest,
} from '../schemas/account.schemas.js';

const errorResponse = { schema: openApiSchema(errorResponseSchema) };

@ApiTags('Account')
@AccountAccess()
@ApiParam({ name: 'realm', example: 'shop' })
@Controller('realms/:realm/account')
export class AccountController {
  constructor(
    private readonly getAccount: GetAccountUseCase,
    private readonly updateOwnProfile: UpdateOwnProfileUseCase,
    private readonly changeOwnPassword: ChangeOwnPasswordUseCase,
    private readonly requestEmailChange: RequestEmailChangeUseCase,
    private readonly startOtpSetup: StartOtpSetupUseCase,
    private readonly confirmOtpSetup: ConfirmOtpSetupUseCase,
    private readonly removeOwnOtp: RemoveOwnOtpUseCase,
    private readonly renewRecoveryCodes: RenewRecoveryCodesUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Show the account of the signed-in user' })
  @ApiOkResponse({ schema: openApiSchema(accountResponseSchema) })
  async show(
    @CurrentAccount() holder: AccountHolder,
  ): Promise<AccountResponse> {
    return toAccountResponse(await this.getAccount.execute(holder));
  }

  @Patch()
  @Audited('profile_updated')
  @ApiOperation({ summary: 'Change the own profile' })
  @ApiBody({ schema: openApiSchema(updateProfileSchema, 'input') })
  @ApiOkResponse({ schema: openApiSchema(accountResponseSchema) })
  async updateProfile(
    @CurrentAccount() holder: AccountHolder,
    @Body(new ZodValidationPipe(updateProfileSchema))
    body: UpdateProfileRequest,
  ): Promise<AccountResponse> {
    await this.updateOwnProfile.execute(holder, body);
    return toAccountResponse(await this.getAccount.execute(holder));
  }

  @Put('password')
  @Audited('password_changed')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Change the own password',
    description:
      'Ends every other session of the user. A wrong current password counts as a failed sign-in.',
  })
  @ApiBody({ schema: openApiSchema(changePasswordSchema, 'input') })
  @ApiNoContentResponse()
  @ApiConflictResponse(errorResponse)
  @ApiUnprocessableEntityResponse(errorResponse)
  async changePassword(
    @CurrentAccount() holder: AccountHolder,
    @Body(new ZodValidationPipe(changePasswordSchema))
    body: ChangePasswordRequest,
  ): Promise<void> {
    await this.changeOwnPassword.execute(holder, body);
  }

  @Post('email')
  @Audited('email_change_requested')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Ask to change the own email',
    description:
      'Sends a link to the new address. The email only changes when the link is confirmed. The answer is the same when another user already has the address. Sending the current address asks for its verification.',
  })
  @ApiBody({ schema: openApiSchema(changeEmailSchema, 'input') })
  @ApiAcceptedResponse()
  @ApiConflictResponse(errorResponse)
  @ApiUnprocessableEntityResponse(errorResponse)
  async changeEmail(
    @CurrentAccount() holder: AccountHolder,
    @Body(new ZodValidationPipe(changeEmailSchema))
    { locale = DEFAULT_UI_LOCALE, ...body }: ChangeEmailRequest,
  ): Promise<void> {
    await this.requestEmailChange.execute(holder, { ...body, locale });
  }

  @Post('otp/setup')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Start setting up an authenticator app',
    description: 'Nothing changes until the first code is confirmed.',
  })
  @ApiBody({ schema: openApiSchema(currentPasswordSchema, 'input') })
  @ApiOkResponse({ schema: openApiSchema(otpSetupResponseSchema) })
  @ApiConflictResponse(errorResponse)
  @ApiUnprocessableEntityResponse(errorResponse)
  async startOtp(
    @CurrentAccount() holder: AccountHolder,
    @Body(new ZodValidationPipe(currentPasswordSchema))
    { currentPassword }: CurrentPasswordRequest,
  ): Promise<OtpSetupResponse> {
    return toOtpSetupResponse(
      await this.startOtpSetup.execute(holder, currentPassword),
    );
  }

  @Post('otp/confirm')
  @Audited('mfa_enabled')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Turn two-step verification on with the first code',
  })
  @ApiBody({ schema: openApiSchema(confirmOtpSchema, 'input') })
  @ApiOkResponse({ schema: openApiSchema(recoveryCodesResponseSchema) })
  @ApiConflictResponse(errorResponse)
  @ApiUnprocessableEntityResponse(errorResponse)
  async confirmOtp(
    @CurrentAccount() holder: AccountHolder,
    @Body(new ZodValidationPipe(confirmOtpSchema)) body: ConfirmOtpRequest,
  ): Promise<RecoveryCodesResponse> {
    return { recoveryCodes: await this.confirmOtpSetup.execute(holder, body) };
  }

  @Post('otp/recovery-codes')
  @Audited('recovery_codes_renewed')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Replace the recovery codes',
    description: 'The previous codes stop working at once.',
  })
  @ApiBody({ schema: openApiSchema(currentPasswordSchema, 'input') })
  @ApiOkResponse({ schema: openApiSchema(recoveryCodesResponseSchema) })
  @ApiConflictResponse(errorResponse)
  @ApiUnprocessableEntityResponse(errorResponse)
  async renewCodes(
    @CurrentAccount() holder: AccountHolder,
    @Body(new ZodValidationPipe(currentPasswordSchema))
    { currentPassword }: CurrentPasswordRequest,
  ): Promise<RecoveryCodesResponse> {
    return {
      recoveryCodes: await this.renewRecoveryCodes.execute(
        holder,
        currentPassword,
      ),
    };
  }

  @Post('otp/remove')
  @Audited('mfa_disabled')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Turn two-step verification off',
    description: 'Refused when the realm requires it.',
  })
  @ApiBody({ schema: openApiSchema(currentPasswordSchema, 'input') })
  @ApiNoContentResponse()
  @ApiConflictResponse(errorResponse)
  @ApiUnprocessableEntityResponse(errorResponse)
  async removeOtp(
    @CurrentAccount() holder: AccountHolder,
    @Body(new ZodValidationPipe(currentPasswordSchema))
    { currentPassword }: CurrentPasswordRequest,
  ): Promise<void> {
    await this.removeOwnOtp.execute(holder, currentPassword);
  }
}
