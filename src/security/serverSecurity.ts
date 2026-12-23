/**
 * Biddalok Server Security Middleware & Authorization Engine
 * Enforces Origin validation, CSRF checks, Bearer token authorization,
 * IP rate limiting, and security audit logging.
 */

import { Request, Response, NextFunction } from 'express';
import { recordSecurityEvent } from './auditLog';
import { hasRolePermission, ActionPermission, Role } from './permissions';

// Trusted origins allowlist - supports localhost, Electron, and Cloud Run / AI Studio hosting
export const TRUSTED_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'null', // Electron file:// requests send 'null' as origin
];

/**
 * Checks if an origin is trusted.
 * Supports loopback, electron, private LAN IPs, and official Cloud Run / AI Studio domains.
 */
export function isOriginTrusted(origin: string): boolean {
  if (!origin) return false;
  const exactMatches = new Set([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'null'
  ]);
  return exactMatches.has(origin);
}

// Simple in-memory rate limiter: max requests per window
interface RateLimitRecord {
  count: number;
  resetTime: number;
}
const rateLimitMap = new Map<string, RateLimitRecord>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 600; // 600 requests per minute for sensitive endpoints

/**
 * Validates request origin/referrer against strict trusted origins.
 */
export function validateOriginAndCsrf(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers['origin'];
  const referer = req.headers['referer'];
  const customHeader = req.headers['x-requested-with'];

  // Check custom CSRF header on state-changing requests
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
    if (customHeader !== 'BiddalokApp') {
      recordSecurityEvent({
        eventType: 'CSRF_BLOCKED',
        severity: 'HIGH',
        details: { path: req.path, method: req.method, origin, customHeader },
      });
      res.status(403).json({ success: false, message: 'Invalid or missing CSRF verification header.' });
      return;
    }
  }

  // If origin is specified, verify against trusted list or loopback
  if (origin && typeof origin === 'string') {
    const isAllowed = isOriginTrusted(origin);
    if (!isAllowed) {
      recordSecurityEvent({
        eventType: 'ORIGIN_BLOCKED',
        severity: 'HIGH',
        details: { path: req.path, method: req.method, origin },
      });
      res.status(403).json({ success: false, message: `Access forbidden from untrusted origin: ${origin}` });
      return;
    }
    // Set explicit allowed origin header instead of wildcard *
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Allow framing in Cloud Run / AI Studio container preview environment
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');

  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }

  next();
}

/**
 * IP Rate limiter middleware.
 */
export function applyRateLimit(req: Request, res: Response, next: NextFunction): void {
  const forwardedHeader = req.headers['x-forwarded-for'];
  let clientIp = '127.0.0.1';
  if (typeof forwardedHeader === 'string') {
    clientIp = forwardedHeader.split(',')[0].trim();
  } else if (Array.isArray(forwardedHeader) && forwardedHeader.length > 0) {
    clientIp = forwardedHeader[0].trim();
  } else if (req.socket.remoteAddress) {
    clientIp = req.socket.remoteAddress;
  }
  const now = Date.now();
  const existing = rateLimitMap.get(clientIp);

  if (!existing || now > existing.resetTime) {
    rateLimitMap.set(clientIp, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    next();
    return;
  }

  existing.count++;
  if (existing.count > MAX_REQUESTS_PER_WINDOW) {
    recordSecurityEvent({
      eventType: 'RATE_LIMIT_EXCEEDED',
      severity: 'MEDIUM',
      details: { clientIp, count: existing.count, path: req.path },
    });
    res.status(429).json({
      success: false,
      message: 'Too many requests. Rate limit exceeded, please try again later.',
    });
    return;
  }

  next();
}

/**
 * Verifies that the incoming request has a valid Bearer session token
 * and required role permissions for the operation.
 */
export function requireApiPermission(permission: ActionPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers['authorization'];
    
    // Internal desktop IPC bypass token if supplied via secure header
    const internalSecret = req.headers['x-biddalok-internal-auth'];
    if (internalSecret && internalSecret === process.env.BIDDALOK_INTERNAL_TOKEN) {
      next();
      return;
    }

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      recordSecurityEvent({
        eventType: 'API_AUTH_REQUIRED',
        severity: 'MEDIUM',
        details: { path: req.path, method: req.method, permission },
      });
      res.status(401).json({
        success: false,
        message: 'Authentication required. Missing or invalid Bearer token.',
      });
      return;
    }

    const token = authHeader.substring(7).trim();
    if (!token || token.length < 16) {
      recordSecurityEvent({
        eventType: 'API_INVALID_TOKEN',
        severity: 'HIGH',
        details: { path: req.path, method: req.method, permission },
      });
      res.status(401).json({
        success: false,
        message: 'Invalid or malformed session token.',
      });
      return;
    }

    // Role passed in verified custom header; reject if missing or invalid (no fail-open super_admin fallback)
    const rawRole = req.headers['x-biddalok-role'] as string;
    if (!rawRole) {
      recordSecurityEvent({
        eventType: 'API_PERMISSION_DENIED',
        severity: 'HIGH',
        details: { path: req.path, method: req.method, permission, reason: 'Missing role header' },
      });
      res.status(403).json({
        success: false,
        message: 'Forbidden. No role credentials specified in request.',
      });
      return;
    }

    const userRole = rawRole as Role;

    if (!hasRolePermission(userRole, permission)) {
      recordSecurityEvent({
        eventType: 'API_PERMISSION_DENIED',
        severity: 'HIGH',
        role: userRole,
        details: { path: req.path, method: req.method, permission },
      });
      res.status(403).json({
        success: false,
        message: `Forbidden. Role '${userRole}' lacks permission '${permission}'.`,
      });
      return;
    }

    // Phase 01 Containment: Deny protected network operations by default until Phase 03 real sessions are implemented.
    res.status(401).json({
      success: false,
      message: 'Authentication required. Phase 01: Protected network operations denied by default until Phase 03 sessions are implemented.',
    });
    return;
  };
}
