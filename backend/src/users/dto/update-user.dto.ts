import { PartialType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto';

// PartialType делает все поля из CreateUserDto необязательными (опциональными) для обновления
export class UpdateUserDto extends PartialType(CreateUserDto) {}