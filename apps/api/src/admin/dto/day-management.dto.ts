import { Transform } from 'class-transformer'
import { IsBoolean, IsOptional, Matches } from 'class-validator'

export class DeleteDayQueryDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined
    return String(value).toLowerCase() === 'true'
  })
  @IsBoolean()
  removeBlocks?: boolean
}

export class DeleteRangeQueryDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined
    return String(value).toLowerCase() === 'true'
  })
  @IsBoolean()
  removeBlocks?: boolean
}
