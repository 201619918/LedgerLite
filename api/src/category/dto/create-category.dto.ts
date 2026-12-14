import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator'

export class CreateCategoryDto {
  @IsString()
  @MaxLength(50, { message: '分类名最多 50 字' })
  name: string

  @IsIn(['expense', 'income'], { message: '类型必须是 expense 或 income' })
  type: string

  @IsOptional()
  @IsString()
  @MaxLength(100)
  icon?: string

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number
}
