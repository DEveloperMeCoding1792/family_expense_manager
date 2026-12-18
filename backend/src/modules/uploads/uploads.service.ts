import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

@Injectable()
export class UploadsService {
  private readonly supabase: SupabaseClient | null;
  private readonly bucket: string;

  constructor(private readonly configService: ConfigService) {
    const rawUrl = this.configService.get<string>('SUPABASE_URL')?.trim();
    const url = rawUrl ? rawUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '') : undefined;
    const serviceKey = this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY')?.trim();
    this.bucket =
      this.configService.get<string>('SUPABASE_STORAGE_BUCKET')?.trim() ||
      'family-expense-private';

    this.supabase = url && serviceKey ? createClient(url, serviceKey) : null;
  }

  isConfigured(): boolean {
    return this.supabase !== null;
  }

  async uploadBuffer(params: {
    familyGroupId: string;
    folder: 'receipts' | 'reports';
    buffer: Buffer;
    mimeType: string;
    extension: string;
  }): Promise<{ storageKey: string }> {
    if (!this.supabase) {
      throw new ServiceUnavailableException(
        'Private object storage is not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_STORAGE_BUCKET in backend/.env.',
      );
    }

    if (params.folder === 'receipts' && !ALLOWED_RECEIPT_MIME_TYPES.has(params.mimeType)) {
      throw new BadRequestException('Only JPEG, PNG, WebP, or PDF receipts are allowed');
    }

    const safeExt = params.extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
    const storageKey = `${params.familyGroupId}/${params.folder}/${randomUUID()}.${safeExt}`;

    const { error } = await this.supabase.storage
      .from(this.bucket)
      .upload(storageKey, params.buffer, {
        contentType: params.mimeType,
        upsert: false,
      });

    if (error) {
      throw new ServiceUnavailableException(`Storage upload failed: ${error.message}`);
    }

    return { storageKey };
  }

  async createSignedDownloadUrl(
    familyGroupId: string,
    storageKey: string,
    expiresInSeconds = 120,
  ): Promise<{ signedUrl: string; expiresInSeconds: number }> {
    if (!this.supabase) {
      throw new ServiceUnavailableException(
        'Private object storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.',
      );
    }

    if (storageKey.includes('..') || !storageKey.startsWith(`${familyGroupId}/`)) {
      throw new ForbiddenException('Access denied for requested storage object');
    }

    const { data, error } = await this.supabase.storage
      .from(this.bucket)
      .createSignedUrl(storageKey, expiresInSeconds);

    if (error || !data?.signedUrl) {
      throw new ServiceUnavailableException(
        `Failed to create signed download URL: ${error?.message ?? 'Unknown error'}`,
      );
    }

    return { signedUrl: data.signedUrl, expiresInSeconds };
  }
}
