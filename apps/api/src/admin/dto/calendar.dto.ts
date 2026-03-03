import { Type } from 'class-transformer'
import { IsInt, IsOptional, Matches, Min } from 'class-validator'

export class CalendarQueryDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tourTypeId?: number
}
