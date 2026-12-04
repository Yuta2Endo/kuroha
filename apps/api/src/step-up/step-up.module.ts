import { Global, Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { StepUpController } from './step-up.controller';
import { StepUpService } from './step-up.service';

@Global()
@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [StepUpController],
  providers: [StepUpService],
  exports: [StepUpService],
})
export class StepUpModule {}
