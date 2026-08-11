import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { auth } from "../middleware/auth.js";

const router = Router();

function makeToken(user) {
  return jwt.sign(
    { userId: user._id.toString(), email: user.email, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: "30d" }
  );
}

async function ensureHandle(user) {
  const valid = typeof user.handle === "string" && /^[a-z0-9_]{3,20}$/.test(user.handle);
  if (valid) {
    const normalized = user.handle.toLowerCase();
    if (normalized !== user.handle) {
      await User.updateOne({ _id: user._id }, { $set: { handle: normalized } });
      user.handle = normalized;
    }
    return user;
  }

  let base = String(user.name || "coder").toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 16);
  if (base.length < 3) base = `user_${String(user._id).slice(-6)}`;
  let candidate = base;
  let n = 2;
  while (await User.exists({ handle: candidate, _id: { $ne: user._id } })) {
    candidate = `${base.slice(0, Math.max(3, 20 - String(n).length - 1))}_${n++}`;
  }
  await User.updateOne({ _id: user._id }, { $set: { handle: candidate } }, { runValidators: false });
  user.handle = candidate;
  return user;
}

router.post("/register", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const rawHandle = String(req.body.handle || "").trim().replace(/^@/, "").toLowerCase();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!name || !rawHandle || !email || !password) {
      return res.status(400).json({ message: "Name, handle, email and password are required" });
    }
    if (!/^[a-z0-9_]{3,20}$/.test(rawHandle)) {
      return res.status(400).json({ message: "Handle must be 3–20 characters: letters, numbers and underscores only." });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const existing = await User.findOne({ $or: [{ email }, { handle: rawHandle }] });
    if (existing?.email === email) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }
    if (existing?.handle === rawHandle) {
      return res.status(409).json({ message: "That handle is already taken. Choose another one." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    let user;
    try {
      user = await User.create({ name, handle: rawHandle, email, passwordHash });
    } catch (error) {
      if (error?.code === 11000 && error?.keyPattern?.handle) {
        return res.status(409).json({ message: "That handle is already taken. Choose another one." });
      }
      throw error;
    }

    const token = makeToken(user);
    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, handle: user.handle, email: user.email }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Registration failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: "Invalid email or password" });

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) return res.status(401).json({ message: "Invalid email or password" });

    await ensureHandle(user);
    const token = makeToken(user);
    res.json({
      token,
      user: { id: user._id, name: user.name, handle: user.handle, email: user.email }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Login failed" });
  }
});

router.get("/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("name handle email publicProfile");
    if (!user) return res.status(404).json({ message: "User not found" });
    await ensureHandle(user);
    res.json({ user: { id: user._id, name: user.name, handle: user.handle, email: user.email, publicProfile: user.publicProfile } });
  } catch {
    res.status(400).json({ message: "Invalid user" });
  }
});

export default router;
