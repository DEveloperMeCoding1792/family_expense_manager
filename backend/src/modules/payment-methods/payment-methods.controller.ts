import { Controller, Get, Optional, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PaymentMethodEntity } from '../../database/entities/payment-method.entity.js';

@ApiTags('Payment Methods')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('payment-methods')
export class PaymentMethodsController {
  constructor(
    @Optional()
    @InjectRepository(PaymentMethodEntity)
    private readonly paymentMethodRepo?: Repository<PaymentMethodEntity>,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List supported payment methods' })
  listPaymentMethods() {
    if (!this.paymentMethodRepo) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    return this.paymentMethodRepo.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC' },
    });
  }
}
