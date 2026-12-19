import { type ArgumentsHost, Catch, type ExceptionFilter } from '@nestjs/common';
import type { ApiError, ErrorCode } from '@ycyw/contracts';
import type { Response } from 'express';
import type { z } from 'zod';

/** Refus prévu, avec un message que l'utilisateur peut lire. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

const HTTP_STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  INVALID: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  CLOSED: 409,
  TOO_FAST: 429,
  INTERNAL: 500,
};

/** Prépare la réponse à envoyer. Une erreur imprévue est notée ici, mais jamais détaillée à l'utilisateur. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof AppError) return { code: error.code, message: error.message };
  console.error('Erreur imprévue :', error);
  return { code: 'INTERNAL', message: "Une erreur est survenue. Réessayez dans un instant." };
}

/** Vérifie une donnée reçue. Rien n'entre dans l'application sans passer par ici. */
export function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new AppError('INVALID', 'La demande est incomplète ou incorrecte.');
  return result.data;
}

/** Transforme un AppError en réponse HTTP. */
@Catch(AppError)
export class AppErrorFilter implements ExceptionFilter<AppError> {
  catch(error: AppError, host: ArgumentsHost) {
    host.switchToHttp().getResponse<Response>().status(HTTP_STATUS[error.code]).json(toApiError(error));
  }
}
