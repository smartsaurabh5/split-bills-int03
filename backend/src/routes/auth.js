import { Router } from "express";
import bcrypt from "bcryptjs";
import { findUserByEmail, toPublicUser } from "../data/store.js";
import { requireAuth, signToken } from "../middleware/auth.js";

const router = Router();

router.post("/login", (req, res) => {
  const { email, password } = req.body || {};

  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const trimmedEmail = email.trim().toLowerCase();
  if (!trimmedEmail || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const user = findUserByEmail(trimmedEmail);
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const token = signToken(user.id);
  return res.json({ token, user: toPublicUser(user) });
});

router.get("/me", requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

export default router;
