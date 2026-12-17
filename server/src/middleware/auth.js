const jwt = require('jsonwebtoken');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');

function readToken(req) {
  const header = req.get('authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

// Requires a valid JWT. Sets req.user = { id, email }.
function requireAuth(req, res, next) {
  const token = readToken(req);
  if (!token) return next(new HttpError(401, 'Authentication required'));
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.user = { id: payload.sub, email: payload.email };
    next();
  } catch {
    next(new HttpError(401, 'Invalid or expired token'));
  }
}

// Identifies the caller: a signed-in user (JWT) or a guest (X-Guest-Id header, a client-generated UUID).
// Chat history is scoped to whichever is present.
const GUEST_ID = /^[0-9a-f-]{16,64}$/i;
function identify(req, res, next) {
  const token = readToken(req);
  if (token) return requireAuth(req, res, next);
  const guestId = req.get('x-guest-id');
  if (!guestId || !GUEST_ID.test(guestId)) {
    return next(new HttpError(401, 'Sign in or send an X-Guest-Id header'));
  }
  req.guestId = guestId;
  next();
}

module.exports = { requireAuth, identify };
