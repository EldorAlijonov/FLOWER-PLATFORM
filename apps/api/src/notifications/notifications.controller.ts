import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { NotificationCategory } from '@prisma/client';
import { PlatformAuthGuard } from '../auth/platform-auth.guard';
import {
  listNotificationsQuerySchema,
  notificationCategoryValues,
  updateNotificationImportantSchema,
  updateNotificationPreferenceSchema,
  zodFieldErrors,
} from './notifications.dto';
import { NotificationsService } from './notifications.service';

type PlatformRequest = {
  platformUser: {
    id: string;
    login: string;
    role: string;
  };
};

@Controller('v1/platform/notifications')
@UseGuards(PlatformAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  list(@Query() query: unknown, @Req() request: PlatformRequest) {
    const parsed = listNotificationsQuerySchema.safeParse(query);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "So'rov parametrlarini tekshiring.",
        errors: zodFieldErrors(parsed.error),
      });
    }

    return this.notificationsService.list(request.platformUser.id, parsed.data);
  }

  @Get('unread-count')
  unreadCount(@Req() request: PlatformRequest) {
    return this.notificationsService.unreadCount(request.platformUser.id);
  }

  @Get('preferences')
  preferences(@Req() request: PlatformRequest) {
    return this.notificationsService.listPreferences(request.platformUser.id);
  }

  @Sse('events')
  events(@Req() request: PlatformRequest) {
    return this.notificationsService.stream(request.platformUser.id);
  }

  @Patch('preferences/:category')
  updatePreference(
    @Param('category') category: string,
    @Body() body: unknown,
    @Req() request: PlatformRequest,
  ) {
    if (!isNotificationCategory(category)) {
      throw new BadRequestException({ message: "Kategoriya noto'g'ri." });
    }

    const parsed = updateNotificationPreferenceSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: zodFieldErrors(parsed.error),
      });
    }

    return this.notificationsService.updatePreference(
      request.platformUser.id,
      category,
      parsed.data.enabled,
    );
  }

  @Patch(':id/read')
  markRead(@Param('id') id: string, @Req() request: PlatformRequest) {
    return this.notificationsService.markRead(request.platformUser.id, id);
  }

  @Patch(':id/unread')
  markUnread(@Param('id') id: string, @Req() request: PlatformRequest) {
    return this.notificationsService.markUnread(request.platformUser.id, id);
  }

  @Patch(':id/important')
  setImportant(@Param('id') id: string, @Body() body: unknown, @Req() request: PlatformRequest) {
    const parsed = updateNotificationImportantSchema.safeParse(body ?? {});

    if (!parsed.success) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: zodFieldErrors(parsed.error),
      });
    }

    return this.notificationsService.setImportant(
      request.platformUser.id,
      id,
      parsed.data.isImportant,
    );
  }

  @Patch(':id/archive')
  archive(@Param('id') id: string, @Req() request: PlatformRequest) {
    return this.notificationsService.archive(request.platformUser.id, id);
  }

  @Delete('clear')
  clear(@Req() request: PlatformRequest) {
    return this.notificationsService.clear(request.platformUser.id);
  }

  @Delete(':id')
  delete(@Param('id') id: string, @Req() request: PlatformRequest) {
    return this.notificationsService.delete(request.platformUser.id, id);
  }

  @Post('mark-all-read')
  markAllRead(@Req() request: PlatformRequest) {
    return this.notificationsService.markAllRead(request.platformUser.id);
  }
}

function isNotificationCategory(value: string): value is NotificationCategory {
  return notificationCategoryValues.includes(value as NotificationCategory);
}
