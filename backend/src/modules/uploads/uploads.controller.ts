import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { extname } from 'node:path';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { UploadsService } from './uploads.service.js';

interface UploadedReceiptFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@ApiTags('Uploads')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, FamilyMemberGuard)
@Controller('families/:familyId/uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('receipt')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Upload an expense receipt to private Supabase Storage' })
  async uploadReceipt(
    @Param('familyId') familyId: string,
    @UploadedFile() file?: UploadedReceiptFile,
  ) {
    if (!file) {
      throw new BadRequestException('Receipt file is required');
    }

    const extension = extname(file.originalname).replace('.', '') || 'jpg';
    return this.uploadsService.uploadBuffer({
      familyGroupId: familyId,
      folder: 'receipts',
      buffer: file.buffer,
      mimeType: file.mimetype,
      extension,
    });
  }

  @Get('signed-url')
  @ApiOperation({ summary: 'Generate a temporary signed URL for a private family file' })
  getSignedUrl(@Param('familyId') familyId: string, @Query('key') key?: string) {
    if (!key) {
      throw new BadRequestException('key query parameter is required');
    }
    return this.uploadsService.createSignedDownloadUrl(familyId, key, 120);
  }
}
