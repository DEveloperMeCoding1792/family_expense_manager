import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, FamilyRoles } from '../../common/decorators/auth.decorators.js';
import { FamilyMemberGuard } from '../../common/guards/family-member.guard.js';
import { FamilyRolesGuard } from '../../common/guards/family-roles.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-request.interface.js';
import { CategoryType, FamilyMemberRole } from '../../database/enums/database.enums.js';
import { CategoriesService } from './categories.service.js';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Pet care' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({ enum: CategoryType })
  @IsEnum(CategoryType)
  type: CategoryType;

  @ApiPropertyOptional({ default: 'tag' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  icon?: string;

  @ApiPropertyOptional({ default: '#1e3a8a' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  color?: string;
}

export class UpdateCategoryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  icon?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  color?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@ApiTags('Categories')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, FamilyMemberGuard, FamilyRolesGuard)
@Controller('families/:familyId/categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'List active system and custom family categories' })
  listCategories(
    @Param('familyId') familyId: string,
    @Query('type') type?: CategoryType,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.categoriesService.listCategories(
      familyId,
      type,
      includeInactive === 'true',
    );
  }

  @Post()
  @FamilyRoles(FamilyMemberRole.ADMIN)
  @ApiOperation({ summary: 'Create a custom family category (Admin)' })
  createCategory(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCategoryDto,
  ) {
    return this.categoriesService.createCategory(familyId, user.id, dto);
  }

  @Patch(':categoryId')
  @FamilyRoles(FamilyMemberRole.ADMIN)
  @ApiOperation({ summary: 'Update a custom family category (Admin)' })
  updateCategory(
    @Param('familyId') familyId: string,
    @Param('categoryId') categoryId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.updateCategory(familyId, categoryId, user.id, dto);
  }

  @Delete(':categoryId')
  @FamilyRoles(FamilyMemberRole.ADMIN)
  @ApiOperation({ summary: 'Delete or deactivate a custom category (Admin)' })
  deleteCategory(
    @Param('familyId') familyId: string,
    @Param('categoryId') categoryId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.categoriesService.removeOrDeactivateCategory(familyId, categoryId, user.id);
  }
}
