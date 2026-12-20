import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { findUserById, toPublicUser } from "../data/store.js";

// Use JWT_SECRET from environment. If omitted during local evaluation, generate
// a random ephemeral secret so no hardcoded secret is committed in the codebase.
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");

export function getJwtSecret() {
  return process.env.JWT_SECRET || EPHEMERAL_SECRET;
}

export function isUsingEphemeralSecret() {
  return !process.env.JWT_SECRET;
}

export function signToken(userId) {
  return jwt.sign({ sub: userId }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || "24h",
  });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication token is required." });
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    return res.status(401).json({ error: "Authentication token is required." });
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    const user = findUserById(payload.sub);
    if (!user) {
      return res.status(401).json({ error: "User for this token no longer exists." });
    }
    req.user = toPublicUser(user);
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired authentication token." });
  }
}
