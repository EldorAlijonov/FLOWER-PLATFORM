import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';

type ErrorBody = {
  code?: string;
  message?: string | string[];
  errors?: Record<string, string | string[]>;
  fields?: Record<string, string | string[]>;
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<{
      status: (statusCode: number) => { json: (body: unknown) => void };
    }>();
    const statusCode =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = exception instanceof HttpException ? exception.getResponse() : undefined;
    const normalized = normalizeErrorBody(statusCode, body);

    response.status(statusCode).json(normalized);
  }
}

function normalizeErrorBody(statusCode: number, body: unknown) {
  if (typeof body === 'object' && body !== null) {
    const errorBody = body as ErrorBody;
    const message = Array.isArray(errorBody.message)
      ? errorBody.message[0]
      : errorBody.message ?? defaultMessage(statusCode);
    const errors = normalizeFieldErrors(errorBody.errors ?? errorBody.fields);

    return {
      code: errorBody.code ?? defaultCode(statusCode),
      message,
      ...(errors ? { errors } : {}),
    };
  }

  return {
    code: defaultCode(statusCode),
    message: typeof body === 'string' ? body : defaultMessage(statusCode),
  };
}

function normalizeFieldErrors(errors: ErrorBody['errors']) {
  if (!errors) return undefined;

  return Object.fromEntries(
    Object.entries(errors)
      .filter(([, value]) => (Array.isArray(value) ? value[0] : value))
      .map(([field, value]) => [field, Array.isArray(value) ? value[0] : value]),
  );
}

function defaultCode(statusCode: number) {
  if (statusCode === HttpStatus.BAD_REQUEST) return 'VALIDATION_ERROR';
  if (statusCode === HttpStatus.UNAUTHORIZED) return 'UNAUTHORIZED';
  if (statusCode === HttpStatus.FORBIDDEN) return 'FORBIDDEN';
  if (statusCode === HttpStatus.NOT_FOUND) return 'NOT_FOUND';
  if (statusCode === HttpStatus.CONFLICT) return 'CONFLICT';
  if (statusCode === HttpStatus.TOO_MANY_REQUESTS) return 'RATE_LIMITED';
  return 'INTERNAL_SERVER_ERROR';
}

function defaultMessage(statusCode: number) {
  if (statusCode === HttpStatus.BAD_REQUEST) return "Kiritilgan ma'lumotlarni tekshiring.";
  if (statusCode === HttpStatus.UNAUTHORIZED) return 'Authentication required.';
  if (statusCode === HttpStatus.FORBIDDEN) return 'Access denied.';
  if (statusCode === HttpStatus.NOT_FOUND) return 'Resource not found.';
  if (statusCode === HttpStatus.CONFLICT) return 'Conflict.';
  if (statusCode === HttpStatus.TOO_MANY_REQUESTS) return "Juda ko'p urinish bo'ldi.";
  return 'Internal server error.';
}
