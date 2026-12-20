import { Router } from "express";
import { getAllUsers } from "../data/store.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", requireAuth, (_req, res) => {
  return res.json({ users: getAllUsers() });
});

export default router;
