import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';

@Catch(PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(exception: PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    let status = HttpStatus.BAD_REQUEST;
    let message = 'Ошибка запроса к базе данных';

    switch (exception.code) {
      case 'P2002': // уникальный индекс занят (дубликат email/username и т.п.)
        status = HttpStatus.CONFLICT;
        message = `Поле '${(exception.meta?.target as string[])?.join(', ') || 'значение'}' уже используется`;
        break;
      case 'P2025': // запись не найдена
        status = HttpStatus.NOT_FOUND;
        message = 'Запись не найдена';
        break;
      case 'P2003': // нарушение внешнего ключа
        status = HttpStatus.BAD_REQUEST;
        message = 'Связанная запись не найдена';
        break;
    }

    response.status(status).json({
      statusCode: status,
      error: HttpStatus[status],
      message,
    });
  }
}