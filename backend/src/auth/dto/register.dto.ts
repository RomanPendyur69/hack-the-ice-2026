import { IsString, IsEmail, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'roman@hackathon.ru' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Roman' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'supersecret123' })
  @IsString()
  @MinLength(6)
  password: string;
}