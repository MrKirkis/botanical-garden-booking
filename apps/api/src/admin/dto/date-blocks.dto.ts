import { Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator'

export class DateBlocksQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateFrom?: string

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateTo?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourTypeId?: number

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean
}

export class CreateDateBlockDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourTypeId?: number

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string
}

export class UpdateDateBlockDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean
}

export class BulkRangeDateBlockDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourTypeId?: number

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string

  @IsIn(['create', 'deactivate', 'delete'])
  operation!: 'create' | 'deactivate' | 'delete'
}
