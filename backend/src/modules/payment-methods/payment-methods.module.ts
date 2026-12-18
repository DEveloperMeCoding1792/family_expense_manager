import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentMethodEntity } from '../../database/entities/payment-method.entity.js';
import { PaymentMethodsController } from './payment-methods.controller.js';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

@Module({
  imports: hasDatabaseUrl ? [TypeOrmModule.forFeature([PaymentMethodEntity])] : [],
  controllers: [PaymentMethodsController],
})
export class PaymentMethodsModule {}
