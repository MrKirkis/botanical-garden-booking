import { Type } from 'class-transformer'
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator'

export class UpdateBookingDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName?: string

  @IsOptional()
  @IsString()
  @MinLength(7)
  @MaxLength(20)
  @Matches(/^[+\d][\d\s\-()]{6,19}$/)
  phone?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  participants?: number

  @IsOptional()
  @IsIn(['NONE', 'STUDENT', 'SENIOR'])
  concessionType?: 'NONE' | 'STUDENT' | 'SENIOR'

  @IsOptional()
  @IsIn(['STANDARD', 'PRIVATE'])
  visitType?: 'STANDARD' | 'PRIVATE'

  @IsOptional()
  @IsIn(['PENDING', 'CONFIRMED', 'CANCELED'])
  status?: 'PENDING' | 'CONFIRMED' | 'CANCELED'

  @IsOptional()
  @IsString()
  @MinLength(1)
  scheduleId?: string

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  allowTourTypeChange?: boolean

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isArchived?: boolean
}

export class BookingQueryDto {
  @IsOptional()
  @IsIn(['PENDING', 'CONFIRMED', 'CANCELED'])
  status?: 'PENDING' | 'CONFIRMED' | 'CANCELED'

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string

  @IsOptional()
  @IsString()
  @MinLength(1)
  scheduleId?: string

  @IsOptional()
  @IsIn(['ACTIVE', 'ARCHIVE'])
  scope?: 'ACTIVE' | 'ARCHIVE'
}

export class BulkBookingStatusDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  ids!: string[]

  @Type(() => String)
  @IsIn(['PENDING', 'CONFIRMED', 'CANCELED'])
  status!: 'PENDING' | 'CONFIRMED' | 'CANCELED'
}
