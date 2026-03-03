import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator'

export class SchedulesQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourTypeId?: number
}

export class CreateScheduleDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string

  @Matches(/^\d{2}:\d{2}$/)
  startTime!: string

  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourTypeId!: number

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  capacity!: number

  @Type(() => Number)
  @Min(0)
  @Max(100000)
  priceBase!: number
}

export class UpdateScheduleDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  capacity!: number

  @Type(() => Number)
  @Min(0)
  @Max(100000)
  priceBase!: number
}

export class BulkRangeCreateDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateFrom!: string

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateTo!: string

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  weekdays!: number[]

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(24)
  @IsString({ each: true })
  @Matches(/^\d{2}:\d{2}$/, { each: true })
  times!: string[]

  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourTypeId!: number

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  capacity!: number

  @Type(() => Number)
  @Min(0)
  @Max(100000)
  priceBase!: number

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  skipExisting?: boolean
}

export class BulkCopyWeekDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  sourceWeekStart!: string

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(52)
  weeksForward!: number

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  includeTourTypeIds?: number[]

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  skipExisting?: boolean
}

export class SlotCandidatesQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourTypeId?: number

  @IsOptional()
  @IsString()
  excludeScheduleId?: string
}
