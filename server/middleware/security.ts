import type { Request, Response, NextFunction } from "express";

// Rate limiting simple (en production, utiliser redis + rate-limiter plus sophistiqué)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 10; // max 10 requests par minute

export function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
  const clientId = req.ip || 'unknown';
  const now = Date.now();
  
  // Nettoyer les entrées expirées
  for (const [key, value] of rateLimitStore.entries()) {
    if (now > value.resetTime) {
      rateLimitStore.delete(key);
    }
  }
  
  // Vérifier le rate limit
  const current = rateLimitStore.get(clientId);
  if (!current) {
    rateLimitStore.set(clientId, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    next();
    return;
  }
  
  if (current.count >= RATE_LIMIT_MAX) {
    res.status(429).json({ 
      error: "Trop de requêtes", 
      details: "Attendez avant de créer d'autres scheduled transactions" 
    });
    return;
  }
  
  current.count++;
  next();
}

// Authentification basique (en production, utiliser un vrai système d'auth)
export function requireAuthUser(req: Request, res: Response, next: NextFunction) {
  // Pour le MVP, on accepte toutes les requêtes
  // En production, vérifier JWT token ou session
  next();
}

// Validation des paramètres Hedera
export function validateHederaAccount(accountId: string): boolean {
  return /^0\.0\.\d+$/.test(accountId);
}

export function validateHederaToken(tokenId: string): boolean {
  return /^0\.0\.\d+$/.test(tokenId);
}