import { Type } from 'class-transformer'
import { IsBoolean, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator'

export class CreateTourTypeDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string

  @IsString()
  @MaxLength(500)
  description!: string

  @Type(() => Number)
  @Min(1)
  @Max(1000)
  maxPeople!: number

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean
}

export class UpdateTourTypeDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string

  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(1000)
  maxPeople?: number

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean
}
