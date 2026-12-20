import { Injectable, UnsupportedMediaTypeException, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF-Schutz: Schreibende Anfragen müssen JSON senden.
 * Fremde Webseiten können per HTML-Formular kein application/json schicken,
 * und für fetch() mit JSON bräuchten sie eine CORS-Freigabe, die es nicht gibt.
 * Zusammen mit SameSite=Lax-Cookies reicht das für diese App.
 */
@Injectable()
export class JsonOnlyMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    if (MUTATING.has(req.method) && !req.is('application/json')) {
      throw new UnsupportedMediaTypeException('Bitte Content-Type: application/json senden');
    }
    next();
  }
}
