import { BadRequestException, Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { authCookies } from './auth.constants';
import type { AuthenticatedRequest } from './auth.types';
import { AuthService } from './auth.service';
import { PlatformAuthGuard } from './platform-auth.guard';
import { getCookieValue } from './session-cookie';

const platformPasswordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Hozirgi parolni kiriting.').max(256),
    newPassword: z
      .string()
      .min(8, "Parol kamida 8 ta belgidan iborat bo'lishi kerak.")
      .max(256),
    confirmPassword: z.string().min(1, 'Parolni takrorlang.'),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Parollar bir-biriga mos emas.',
  });

const platformLoginChangeSchema = z.object({
  login: z
    .string()
    .trim()
    .min(1, 'Yangi loginni kiriting.')
    .max(64, 'Login 64 belgidan oshmasin.')
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "Login faqat harf, raqam, nuqta, tire va pastki chiziqdan iborat bo'lsin.",
    ),
  currentPassword: z.string().min(1, 'Hozirgi parolni kiriting.').max(256),
});

@Controller('v1/platform/auth')
export class PlatformAuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('profiles')
  @UseGuards(PlatformAuthGuard)
  profiles() {
    return this.authService.listProfiles();
  }

  @Get('profile')
  @UseGuards(PlatformAuthGuard)
  profile(@Req() request: AuthenticatedRequest) {
    return {
      user: request.platformUser!,
    };
  }

  @Get('security')
  @UseGuards(PlatformAuthGuard)
  security(@Req() request: AuthenticatedRequest) {
    const token = getCookieValue(request.headers.cookie, authCookies.platform);
    return this.authService.getPlatformSecurity(request.platformUser!.id, token);
  }

  @Post('change-password')
  @UseGuards(PlatformAuthGuard)
  changePassword(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = platformPasswordChangeSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: Object.fromEntries(
          Object.entries(parsed.error.flatten().fieldErrors)
            .filter(([, messages]) => messages?.[0])
            .map(([field, messages]) => [field, messages?.[0]]),
        ),
      });
    }

    const token = getCookieValue(request.headers.cookie, authCookies.platform);
    return this.authService.changePlatformPassword(
      request.platformUser!.id,
      parsed.data.currentPassword,
      parsed.data.newPassword,
      token,
    );
  }

  @Post('change-login')
  @UseGuards(PlatformAuthGuard)
  changeLogin(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = platformLoginChangeSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: Object.fromEntries(
          Object.entries(parsed.error.flatten().fieldErrors)
            .filter(([, messages]) => messages?.[0])
            .map(([field, messages]) => [field, messages?.[0]]),
        ),
      });
    }

    return this.authService.changePlatformLogin(
      request.platformUser!.id,
      parsed.data.login,
      parsed.data.currentPassword,
    );
  }
}
