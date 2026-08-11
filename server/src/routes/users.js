import { Router } from "express";
import User from "../models/User.js";
import Problem from "../models/Problem.js";
import RecallAttempt from "../models/RecallAttempt.js";
import { auth } from "../middleware/auth.js";

const router = Router();

function levelForRating(r) {
  const x = Number(r || 800);
  if (x < 1000) return "Rookie";
  if (x < 1200) return "Hunter";
  if (x < 1300) return "Warrior";
  if (x < 1400) return "Master";
  if (x < 1500) return "Elite";
  return "Apex";
}

function safeHandle(value) {
  return String(value || "").trim().replace(/^@/, "").toLowerCase();
}

router.get("/search", auth, async (req, res) => {
  try {
    const q = safeHandle(req.query.handle);
    if (q.length < 2) return res.json({ users: [] });
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const users = await User.find({
      handle: { $regex: escaped, $options: "i" },
      _id: { $ne: req.user.userId }
    })
      .select("name handle recallRating publicProfile")
      .sort({ recallRating: -1, handle: 1 })
      .limit(8)
      .lean();

    res.json({ users: users.map(u => ({
      id: u._id, name: u.name, handle: u.handle, rating: u.recallRating ?? 800,
      level: levelForRating(u.recallRating), publicProfile: Boolean(u.publicProfile)
    }))});
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not search handles" });
  }
});

async function profilePayload(user, viewerId) {
  const own = String(user._id) === String(viewerId);
  const attempts = await RecallAttempt.find({ userId: String(user._id), submittedAt: { $ne: null } })
    .sort({ submittedAt: 1 }).select("weekKey score correct rank ratingBefore ratingAfter ratingChange submittedAt").lean();

  const problems = user.publicProfile || own
    ? await Problem.find({ userId: user._id }).sort({ createdAt: -1 })
      .select("title url platform contestId index rating tags createdAt").lean()
    : [];

  return {
    id: user._id,
    name: user.name,
    handle: user.handle,
    rating: user.recallRating ?? 800,
    level: levelForRating(user.recallRating),
    publicProfile: Boolean(user.publicProfile),
    isOwn: own,
    history: (user.recallHistory || []).map(h => ({
      rating: h.rating, change: h.change, date: h.date, weekKey: h.weekKey
    })),
    rankings: attempts.reverse().map(a => ({
      weekKey: a.weekKey, score: a.score, correct: a.correct, rank: a.rank,
      ratingBefore: a.ratingBefore, ratingAfter: a.ratingAfter, ratingChange: a.ratingChange,
      submittedAt: a.submittedAt
    })),
    problems
  };
}

router.get("/me/profile", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    const payload = await profilePayload(user, req.user.userId);
    const starred = await User.find({ _id: { $in: user.starredUsers || [] } })
      .select("name handle recallRating publicProfile").lean();
    res.json({ profile: payload, starred: starred.map(u => ({
      id: u._id, name: u.name, handle: u.handle, rating: u.recallRating ?? 800,
      level: levelForRating(u.recallRating), publicProfile: Boolean(u.publicProfile)
    }))});
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load profile" });
  }
});

router.get("/profile/:handle", auth, async (req, res) => {
  try {
    const handle = safeHandle(req.params.handle);
    const user = await User.findOne({ handle }).select("name handle recallRating publicProfile recallHistory").lean();
    if (!user) return res.status(404).json({ message: "Recaller not found" });
    const payload = await profilePayload(user, req.user.userId);

    const me = await User.findById(req.user.userId).select("starredUsers").lean();
    const starred = (me?.starredUsers || []).some(id => String(id) === String(user._id));
    res.json({ profile: payload, isStarred: starred });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load profile" });
  }
});

router.put("/me/privacy", auth, async (req, res) => {
  try {
    const publicProfile = Boolean(req.body.publicProfile);
    const user = await User.findByIdAndUpdate(req.user.userId, { publicProfile }, { new: true })
      .select("name handle recallRating publicProfile");
    res.json({ user });
  } catch (error) {
    res.status(400).json({ message: "Could not update profile privacy" });
  }
});

router.post("/:id/star", auth, async (req, res) => {
  try {
    if (String(req.params.id) === String(req.user.userId)) return res.status(400).json({ message: "You cannot star yourself." });
    const target = await User.findById(req.params.id).select("_id publicProfile");
    if (!target) return res.status(404).json({ message: "Recaller not found" });
    await User.updateOne({ _id: req.user.userId }, { $addToSet: { starredUsers: target._id } });
    res.json({ starred: true });
  } catch (error) {
    res.status(400).json({ message: "Could not star this profile" });
  }
});

router.delete("/:id/star", auth, async (req, res) => {
  try {
    await User.updateOne({ _id: req.user.userId }, { $pull: { starredUsers: req.params.id } });
    res.json({ starred: false });
  } catch {
    res.status(400).json({ message: "Could not remove star" });
  }
});

router.get("/me/stars", auth, async (req, res) => {
  try {
    const me = await User.findById(req.user.userId).select("starredUsers").lean();
    const users = await User.find({ _id: { $in: me?.starredUsers || [] } })
      .select("name handle recallRating publicProfile").lean();
    res.json({ users: users.map(u => ({
      id: u._id, name: u.name, handle: u.handle, rating: u.recallRating ?? 800,
      level: levelForRating(u.recallRating), publicProfile: Boolean(u.publicProfile)
    }))});
  } catch {
    res.status(500).json({ message: "Could not load starred Recallers" });
  }
});

router.post("/profile/:handle/problems/:problemId/add", auth, async (req, res) => {
  try {
    const owner = await User.findOne({ handle: safeHandle(req.params.handle) }).select("_id publicProfile");
    if (!owner || !owner.publicProfile) return res.status(404).json({ message: "Public profile not found" });
    const source = await Problem.findOne({ _id: req.params.problemId, userId: owner._id }).lean();
    if (!source) return res.status(404).json({ message: "Problem not found" });

    const duplicate = await Problem.findOne({ userId: req.user.userId, url: source.url });
    if (duplicate) return res.status(409).json({ message: "You already have this problem." });

    const copy = await Problem.create({
      title: source.title, url: source.url, platform: source.platform,
      contestId: source.contestId, index: source.index, rating: source.rating,
      tags: source.tags || [], solved: false, notes: "", noteImages: [],
      bookmarked: false, userId: req.user.userId, nextReviewAt: null
    });
    res.status(201).json(copy);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: "Could not add this problem" });
  }
});

export default router;
