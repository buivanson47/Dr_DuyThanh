import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ActivityLogInterceptor } from './core/activity-log';
import { AuthGuard } from './core/auth';
import { AuthController } from './modules/auth';
import { CrmController } from './modules/crm';
import { HandoverController, TaskController } from './modules/tasks';
import { ScheduleController } from './modules/scheduling';
import { CaseController, DoctorController, EpisodeController, RecallController } from './modules/clinic';
import { FinanceController } from './modules/finance';
import { PortalController, PublicController } from './modules/portal';
import { ContentController, KnowledgeController } from './modules/knowledge';
import { AiToolsController } from './modules/ai-tools';
import { AdminController, MeController } from './modules/admin';
import { ChannelController } from './modules/channels';
import { CustomerAccountController, CustomerController } from './modules/customer';
import { PromotionController } from './modules/promotions';
import { Controller, Get } from '@nestjs/common';
import { Public } from './core/auth';
import { prisma } from './core/db';

@Controller('health')
class HealthController {
  @Public() @Get()
  async health() { await prisma.$queryRaw`SELECT 1`; return { status: 'ok' }; }
}

@Module({
  controllers: [HealthController, ChannelController, AuthController, CrmController, TaskController, HandoverController, ScheduleController, DoctorController, EpisodeController, CaseController, RecallController, FinanceController, PublicController, PortalController, KnowledgeController, AiToolsController, ContentController, AdminController, MeController, CustomerController, CustomerAccountController, PromotionController],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }, { provide: APP_INTERCEPTOR, useClass: ActivityLogInterceptor }],
})
export class AppModule {}
