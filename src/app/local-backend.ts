import type { HttpInterceptorFn } from '@angular/common/http';
import { EMPTY } from 'rxjs';

/** The Spring Boot backend, which only runs on a developer's own computer. */
export const LOCAL_BACKEND = 'http://localhost:8080';

export function hasLocalBackend(hostname: string): boolean { return hostname === 'localhost' || hostname === '127.0.0.1'; }

/** On the public site, localhost is the player's own computer, so those requests are dropped. */
export const localBackendOnly: HttpInterceptorFn = (request, next) =>
  request.url.startsWith(LOCAL_BACKEND) && !hasLocalBackend(location.hostname) ? EMPTY : next(request);
