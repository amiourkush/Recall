import { Router } from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import Problem from "../models/Problem.js";
import RecallTest from "../models/RecallTest.js";
import RecallAttempt from "../models/RecallAttempt.js";
import ReviewEvent from "../models/ReviewEvent.js";
import { auth } from "../middleware/auth.js";

const router = Router();
const IST = "Asia/Kolkata";

function partsInIST(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const out = {};
  for (const p of parts) if (p.type !== "literal") out[p.type] = Number(p.value);
  return out;
}

function istMidnight(y, m, d) {
  return new Date(Date.UTC(y, m - 1, d, -5, -30, 0));
}

function recallWindowForFriday(fridayDate) {
  const opensAt = istMidnight(fridayDate.getUTCFullYear(), fridayDate.getUTCMonth() + 1, fridayDate.getUTCDate());
  const closesAt = new Date(opensAt.getTime() + 24 * 60 * 60 * 1000);
  const fp = {
    year: fridayDate.getUTCFullYear(),
    month: String(fridayDate.getUTCMonth() + 1).padStart(2, "0"),
    day: String(fridayDate.getUTCDate()).padStart(2, "0")
  };
  return { weekKey: `${fp.year}-${fp.month}-${fp.day}`, opensAt, closesAt };
}

function currentRecallWindow(now = new Date()) {
  const p = partsInIST(now);
  const noon = new Date(Date.UTC(p.year, p.month - 1, p.day, 12));
  const day = noon.getUTCDay();
  const fridayDelta = (5 - day + 7) % 7;
  const thisFriday = new Date(noon);
  thisFriday.setUTCDate(thisFriday.getUTCDate() + fridayDelta);
  const candidate = recallWindowForFriday(thisFriday);

  if (now >= candidate.opensAt && now < candidate.closesAt) {
    return { ...candidate, isOpen: true };
  }

  // Before this week's Friday: this Friday is upcoming.
  if (now < candidate.opensAt) {
    return { ...candidate, isOpen: false };
  }

  // After this Friday's 24h window: next Friday is upcoming.
  const nextFriday = new Date(thisFriday);
  nextFriday.setUTCDate(nextFriday.getUTCDate() + 7);
  return { ...recallWindowForFriday(nextFriday), isOpen: false, justClosed: true, previous: candidate };
}

function ageDays(date, now = new Date()) {
  return Math.max(0, Math.floor((now.getTime() - new Date(date).getTime()) / 86400000));
}

function minimumAgeForRating(rating) {
  if (rating < 900) return 5;
  if (rating < 1000) return 10;
  if (rating < 1100) return 15;
  if (rating < 1200) return 20;
  if (rating < 1300) return 30;
  if (rating < 1400) return 45;
  if (rating < 1500) return 60;
  return 90;
}

function levelForRating(rating) {
  if (rating < 1000) return "Rookie";
  if (rating < 1200) return "Hunter";
  if (rating < 1300) return "Warrior";
  if (rating < 1400) return "Master";
  if (rating < 1500) return "Elite";
  return "Apex";
}

function expectedScore(rating) {
  // A smooth expectation curve. A new/low-rated player is not expected
  // to dominate a Friday test, while high-rated players are expected to.
  return 5 / (1 + Math.exp(-(rating - 1100) / 190));
}

function kFactor(user) {
  // New users move slowly. K grows as the user proves consistency over tests.
  const tests = Math.max(0, Number(user.recallTests || 0));
  return Math.min(24, 8 + 16 * (1 - Math.exp(-tests / 8)));
}

function clampRating(n) {
  return Math.max(800, Math.min(1500, Math.round(n)));
}

function performanceValue(q) {
  const minAge = q.position === 1 ? 5 : 5;
  const age = Math.max(q.ageDays, minAge);
  const ageStrength = Math.min(1.8, 0.65 + Math.log1p(age / 5) * 0.34);
  const remember = q.result === "remembered";
  // Old recall is more impressive. Recent failure is more costly.
  if (remember) return 0.8 + ageStrength;
  return -(1.25 + Math.max(0, 1.55 - Math.log1p(age / 5) * 0.38));
}

function chooseFive(problems, rating, weekKey) {
  const now = new Date();
  const minAge = minimumAgeForRating(rating);
  const eligible = problems
    .map(p => ({ p, ageDays: ageDays(p.lastReviewedAt || p.createdAt, now) }))
    .filter(x => x.ageDays >= minAge)
    .sort((a, b) => a.ageDays - b.ageDays);

  if (eligible.length < 5) return { questions: [], minAge, eligibleCount: eligible.length };

  // A is the youngest eligible, E is the oldest. B/C/D are progressively older.
  const indices = [
    0,
    Math.max(1, Math.floor((eligible.length - 1) * 0.25)),
    Math.max(2, Math.floor((eligible.length - 1) * 0.50)),
    Math.max(3, Math.floor((eligible.length - 1) * 0.75)),
    eligible.length - 1
  ];
  const picked = [];
  const used = new Set();
  for (const idx of indices) {
    let candidate = eligible[idx];
    if (used.has(String(candidate.p._id))) {
      const next = eligible.find(x => !used.has(String(x.p._id)) && x.ageDays >= candidate.ageDays);
      candidate = next || eligible.find(x => !used.has(String(x.p._id)));
    }
    if (candidate) {
      used.add(String(candidate.p._id));
      picked.push(candidate);
    }
  }
  // If duplicate quantiles collapsed, fill with oldest remaining.
  for (const item of eligible.slice().reverse()) {
    if (picked.length >= 5) break;
    if (!used.has(String(item.p._id))) {
      used.add(String(item.p._id));
      picked.push(item);
    }
  }
  const five = picked.slice(0, 5);
  return {
    minAge,
    eligibleCount: eligible.length,
    questions: five.map((x, i) => ({
      problemId: x.p._id,
      title: x.p.title,
      url: x.p.url,
      platform: x.p.platform,
      bookmarked: Boolean(x.p.bookmarked),
      hasNote: Boolean(x.p.notes || x.p.noteImages?.length),
      ageDays: x.ageDays,
      position: i + 1,
      result: "pending"
    }))
  };
}

async function getOrCreateTest() {
  const w = currentRecallWindow();
  if (w.justClosed) {
    const previous = await RecallTest.findOne({ weekKey: w.previous.weekKey });
    if (previous) {
      if (new Date() >= previous.closesAt && previous.status !== "closed") {
        previous.status = "closed";
        await previous.save();
      }
      return { test: previous, window: { ...w.previous, isOpen: false, justClosed: false } };
    }
  }
  let test = await RecallTest.findOne({ weekKey: w.weekKey });
  if (!test) test = await RecallTest.create({ weekKey: w.weekKey, opensAt: w.opensAt, closesAt: w.closesAt, status: "open" });
  if (new Date() >= test.closesAt && test.status !== "closed") {
    test.status = "closed";
    await test.save();
  }
  return { test, window: w };
}

router.get("/status", auth, async (req, res) => {
  try {
    const window = currentRecallWindow();
    const local = partsInIST();
    const localNoon = new Date(Date.UTC(local.year, local.month - 1, local.day, 12));
    const showClosedResults = window.justClosed && localNoon.getUTCDay() === 6;
    let test = await RecallTest.findOne({ weekKey: window.weekKey });
    let displayWindow = window;
    let closedTest = null;

    if (showClosedResults) {
      closedTest = await RecallTest.findOne({ weekKey: window.previous.weekKey });
      if (closedTest) displayWindow = { ...window.previous, isOpen: false, justClosed: false };
    }
    if (!test && !closedTest) {
      test = await RecallTest.findOne({ weekKey: window.weekKey });
    }
    if (!test && showClosedResults) {
      test = await RecallTest.findOne({ weekKey: window.previous.weekKey });
      if (test) displayWindow = { ...window.previous, isOpen: false };
    }
    if (!test) {
      test = await RecallTest.create({ weekKey: window.weekKey, opensAt: window.opensAt, closesAt: window.closesAt, status: "open" });
    }

    const user = await User.findById(req.user.userId);
    const attempt = await RecallAttempt.findOne({ userId: req.user.userId, weekKey: test.weekKey });
    const problems = await Problem.find({ userId: req.user.userId }).select("title url platform bookmarked createdAt lastReviewedAt notes noteImages");
    const selection = chooseFive(problems, user.recallRating || 800, test.weekKey);

    const closed = new Date() >= new Date(test.closesAt);
    if (closed && !test.processed) await finalizeTest(test);
    if (closed && !test.processed) test = await RecallTest.findById(test._id);
    const refreshedUser = await User.findById(req.user.userId);
    const refreshedAttempt = await RecallAttempt.findOne({ userId: req.user.userId, weekKey: test.weekKey });

    res.json({
      test: {
        weekKey: test.weekKey,
        opensAt: test.opensAt,
        closesAt: test.closesAt,
        isOpen: displayWindow.isOpen && !closed,
        status: closed ? "closed" : test.status
      },
      rating: refreshedUser?.recallRating || user.recallRating || 800,
      level: levelForRating(refreshedUser?.recallRating || user.recallRating || 800),
      minimumAge: selection.minAge,
      eligibleCount: selection.eligibleCount,
      requiredProblems: 5,
      attempt: refreshedAttempt ? {
        startedAt: refreshedAttempt.startedAt,
        submittedAt: refreshedAttempt.submittedAt,
        score: refreshedAttempt.score,
        correct: refreshedAttempt.correct,
        ratingBefore: refreshedAttempt.ratingBefore,
        ratingAfter: refreshedAttempt.ratingAfter,
        ratingChange: refreshedAttempt.ratingChange,
        rank: refreshedAttempt.rank,
        questions: refreshedAttempt.questions
      } : null
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Could not load Recall status" });
  }
});

router.post("/start", auth, async (req, res) => {
  try {
    const { test, window } = await getOrCreateTest();
    if (!window.isOpen) return res.status(403).json({ message: "Recall opens Friday at 12:00 AM IST and stays open for 24 hours.", opensAt: test.opensAt });
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    let attempt = await RecallAttempt.findOne({ userId: req.user.userId, weekKey: test.weekKey });
    if (attempt) return res.json(attempt);

    const problems = await Problem.find({ userId: req.user.userId }).select("title url platform bookmarked createdAt lastReviewedAt notes noteImages");
    const selection = chooseFive(problems, user.recallRating || 800, test.weekKey);
    if (selection.questions.length < 5) {
      return res.status(422).json({
        message: `You need 5 problems that are at least ${selection.minAge} days old for this Recall test. You currently have ${selection.eligibleCount}.`,
        minimumAge: selection.minAge,
        eligibleCount: selection.eligibleCount
      });
    }

    attempt = await RecallAttempt.create({
      userId: req.user.userId,
      weekKey: test.weekKey,
      questionIds: selection.questions.map(q => q.problemId),
      questions: selection.questions,
      ratingBefore: user.recallRating || 800
    });
    await RecallTest.updateOne({ _id: test._id }, { $inc: { participantCount: 1 } });
    res.status(201).json(attempt);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Could not start Recall" });
  }
});

router.post("/submit", auth, async (req, res) => {
  try {
    const { test, window } = await getOrCreateTest();
    if (!window.isOpen) return res.status(403).json({ message: "This Recall test is closed." });

    const attempt = await RecallAttempt.findOne({ userId: req.user.userId, weekKey: test.weekKey });
    if (!attempt) return res.status(404).json({ message: "Start the Recall test first." });
    if (attempt.submittedAt) return res.status(409).json({ message: "Your Recall test is already submitted." });

    const answers = req.body.answers || {};
    let correct = 0;
    const updatedQuestions = attempt.questions.map(q => {
      const result = answers[String(q.problemId)] === "remembered" ? "remembered" : "forgotten";
      if (result === "remembered") correct++;
      return { ...q.toObject?.() || q, result };
    });

    const weightedScore = updatedQuestions.reduce((sum, q) => sum + performanceValue(q), 0);
    const rawScore = correct;
    const actualNormalized = Number(Math.max(0, Math.min(5, rawScore + (weightedScore - rawScore) * 0.42)).toFixed(3));

    const now = new Date();
    attempt.questions = updatedQuestions;
    attempt.correct = correct;
    attempt.score = actualNormalized;
    attempt.submittedAt = now;
    await attempt.save();

    // Practice/official history for each problem. This records the memory event
    // but deliberately does not change the user's Recall rating yet.
    for (const q of updatedQuestions) {
      const problem = await Problem.findOne({ _id: q.problemId, userId: req.user.userId });
      if (problem) {
        problem.lastReviewedAt = now;
        await problem.save();
        await ReviewEvent.create({
          userId: req.user.userId,
          problemId: q.problemId,
          kind: "recall",
          result: q.result,
          ageDays: q.ageDays,
          bookmarked: q.bookmarked,
          weekKey: test.weekKey,
          position: q.position
        });
      }
    }

    res.json({ attempt: await RecallAttempt.findById(attempt._id), message: "Submitted. Rating and ranking are calculated after the 24-hour Recall window closes." });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Could not submit Recall" });
  }
});

async function finalizeTest(test) {
  if (test.processed) return;

  const attempts = await RecallAttempt.find({ weekKey: test.weekKey, submittedAt: { $ne: null } }).sort({ score: -1, submittedAt: 1 });
  if (!attempts.length) {
    await RecallTest.updateOne({ _id: test._id }, { $set: { status: "closed", processed: true } });
    return;
  }

  const userIds = attempts.map(a => a.userId);
  const users = await User.find({ _id: { $in: userIds } });
  const userMap = new Map(users.map(u => [String(u._id), u]));

  // First calculate each player's expected-vs-actual performance.
  const entries = attempts.map(a => {
    const user = userMap.get(String(a.userId));
    const before = user?.recallRating ?? a.ratingBefore ?? 800;
    const expected = expectedScore(before);
    const diff = Number(a.score || 0) - expected;
    const tests = user?.recallTests || 0;
    const baseK = Math.min(24, 8 + 16 * (1 - Math.exp(-tests / 8)));
    const experienceFactor = tests < 3 ? 0.45 : tests < 6 ? 0.70 : 1;

    // High-rated users get progressively smaller rewards and larger penalties.
    const high = Math.max(0, (before - 800) / 700);
    const rewardFactor = Math.max(0.30, 1 - high * 0.55);
    const penaltyFactor = 1 + high * 0.90;

    let raw = diff >= 0
      ? diff * baseK * experienceFactor * rewardFactor
      : diff * baseK * experienceFactor * penaltyFactor;

    // New users cannot rocket upward after one test.
    if (tests < 3) raw = Math.max(-10, Math.min(6, raw));

    // Bookmarked failures are extra painful.
    const bookmarkedFailures = a.questions.filter(q => q.result === "forgotten" && q.bookmarked).length;
    if (bookmarkedFailures) raw -= Math.min(8, bookmarkedFailures * (before >= 1300 ? 3 : 2));

    // High ratings have an intentionally steep downside.
    if (before >= 1400 && raw < 0) raw *= 1.10;
    if (before >= 1400 && raw > 0) raw *= 0.72;

    return { a, user, before, raw };
  });

  // Redistribute the negative pool to the strongest over-performers.
  const winners = entries.filter(x => x.raw > 0).sort((a, b) => b.raw - a.raw);
  const losers = entries.filter(x => x.raw < 0);
  const gainPool = winners.reduce((s, x) => s + x.raw, 0);
  const lossPool = losers.reduce((s, x) => s + Math.abs(x.raw), 0);
  const transfer = Math.min(gainPool, lossPool);

  for (const x of entries) {
    let delta = x.raw;
    if (transfer > 0 && x.raw > 0 && gainPool > 0) delta = x.raw * (transfer / gainPool);
    if (transfer > 0 && x.raw < 0 && lossPool > 0) delta = x.raw * (transfer / lossPool);
    // If everyone over- or under-performs, there is no opposite pool to
    // redistribute. Keep a conservative personal adjustment instead of zeroing it.
    if (transfer === 0) delta = x.raw * 0.55;

    const after = clampRating(x.before + Math.round(delta));
    const actualChange = after - x.before;
    x.a.ratingBefore = x.before;
    x.a.ratingAfter = after;
    x.a.ratingChange = actualChange;
    await x.a.save();

    if (x.user) {
      x.user.recallRating = after;
      x.user.recallTests = (x.user.recallTests || 0) + 1;
      x.user.recallHistory.push({
        rating: after,
        change: actualChange,
        date: new Date(),
        weekKey: test.weekKey
      });
      await x.user.save();
      await ReviewEvent.updateMany(
        { userId: String(x.user._id), weekKey: test.weekKey, kind: "recall" },
        { $set: { ratingChange: actualChange, ratingBefore: x.before, ratingAfter: after } }
      );
    }
  }

  // Ranking is determined after the complete window closes.
  const ranked = entries.slice().sort((a, b) => {
    const as = Number(a.a.score || 0), bs = Number(b.a.score || 0);
    if (bs !== as) return bs - as;
    const ac = a.a.correct || 0, bc = b.a.correct || 0;
    if (bc !== ac) return bc - ac;
    return new Date(a.a.submittedAt) - new Date(b.a.submittedAt);
  });

  for (let i = 0; i < ranked.length; i++) {
    ranked[i].a.rank = i + 1;
    await ranked[i].a.save();
  }

  await RecallTest.updateOne({ _id: test._id }, { $set: { status: "closed", processed: true } });
}

router.get("/leaderboard", auth, async (req, res) => {
  try {
    const current = await RecallTest.findOne({}).sort({ opensAt: -1 });
    let test = current;

    // Ranking is always the latest completed official Recall, even when the
    // next Friday's test is already being prepared.
    if (!test || !test.processed) {
      const latestClosed = await RecallTest.findOne({ processed: true }).sort({ closesAt: -1 });
      if (latestClosed) test = latestClosed;
    }

    if (!test) return res.json({ closed: false, processed: false, weekKey: null, rows: [] });

    if (new Date() >= new Date(test.closesAt) && !test.processed) {
      await finalizeTest(test);
      test = await RecallTest.findById(test._id);
    }

    const attempts = await RecallAttempt.find({ weekKey: test.weekKey, submittedAt: { $ne: null } })
      .sort({ rank: 1, score: -1, submittedAt: 1 }).lean();
    const ids = attempts.map(a => a.userId).filter(Boolean);
    const users = await User.find({ _id: { $in: ids } }).select("name handle recallRating").lean();
    const map = new Map(users.map(u => [String(u._id), u]));

    const rows = attempts.map((a, i) => ({
      rank: a.rank || i + 1,
      name: map.get(String(a.userId))?.name || "Coder",
      handle: map.get(String(a.userId))?.handle || map.get(String(a.userId))?.name || "user",
      rating: map.get(String(a.userId))?.recallRating ?? a.ratingBefore,
      score: a.score,
      correct: a.correct,
      ratingChange: a.ratingChange || 0,
      submittedAt: a.submittedAt,
      isYou: String(a.userId) === String(req.user.userId)
    }));

    res.json({
      closed: new Date() >= new Date(test.closesAt),
      processed: Boolean(test.processed),
      weekKey: test.weekKey,
      opensAt: test.opensAt,
      closesAt: test.closesAt,
      rows
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Could not load leaderboard" });
  }
});


router.post("/practice-review", auth, async (req, res) => {
  try {
    const { problemId, result } = req.body;
    if (!mongoose.isValidObjectId(problemId) || !["remembered", "forgotten"].includes(result)) {
      return res.status(400).json({ message: "Invalid practice review." });
    }
    const problem = await Problem.findOne({ _id: problemId, userId: req.user.userId });
    if (!problem) return res.status(404).json({ message: "Problem not found" });
    const now = new Date();
    const age = ageDays(problem.lastReviewedAt || problem.createdAt, now);
    problem.lastReviewedAt = now;
    await problem.save();
    await ReviewEvent.create({
      userId: req.user.userId,
      problemId,
      kind: "practice",
      result,
      ageDays: age,
      bookmarked: Boolean(problem.bookmarked)
    });
    res.json(problem);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Could not record practice review" });
  }
});

router.get("/progress", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).lean();
    const problems = await Problem.find({ userId: req.user.userId }).select("createdAt lastReviewedAt bookmarked notes noteImages").lean();
    const events = await ReviewEvent.find({ userId: req.user.userId }).sort({ createdAt: 1 }).lean();
    const recallEvents = events.filter(e => e.kind === "recall");
    const remembered = events.filter(e => e.result === "remembered").length;
    const forgotten = events.filter(e => e.result === "forgotten").length;
    const bookmarkedForgotten = events.filter(e => e.result === "forgotten" && e.bookmarked).length;
    const avgAge = events.length ? Math.round(events.reduce((s, e) => s + (e.ageDays || 0), 0) / events.length) : 0;
    const longestRemembered = events.filter(e => e.result === "remembered").reduce((m, e) => Math.max(m, e.ageDays || 0), 0);
    const longestForgotten = events.filter(e => e.result === "forgotten").reduce((m, e) => Math.max(m, e.ageDays || 0), 0);
    const recallRemembered = recallEvents.filter(e => e.result === "remembered").length;
    const recallForgotten = recallEvents.filter(e => e.result === "forgotten").length;
    const recallRate = recallEvents.length ? Math.round((recallRemembered / recallEvents.length) * 100) : 0;
    const forgottenBuckets = [
      { label: "5–10d", min: 5, max: 10 },
      { label: "11–20d", min: 11, max: 20 },
      { label: "21–45d", min: 21, max: 45 },
      { label: "46–90d", min: 46, max: 90 },
      { label: "91d+", min: 91, max: Infinity }
    ].map(b => ({
      label: b.label,
      count: events.filter(e => e.result === "forgotten" && (e.ageDays || 0) >= b.min && (e.ageDays || 0) <= b.max).length
    }));

    const history = (user?.recallHistory || []).map(h => ({
      date: h.date,
      rating: h.rating,
      change: h.change,
      weekKey: h.weekKey
    }));
    const currentRating = user?.recallRating ?? 800;
    const level = levelForRating(currentRating);
    const nextThreshold = currentRating < 1000 ? 1000 : currentRating < 1200 ? 1200 : currentRating < 1300 ? 1300 : currentRating < 1400 ? 1400 : currentRating < 1500 ? 1500 : 1500;

    res.json({
      rating: currentRating,
      level,
      nextThreshold,
      tests: user?.recallTests || 0,
      problems: problems.length,
      stats: {
        totalReviews: events.length,
        remembered,
        forgotten,
        rememberRate: events.length ? Math.round((remembered / events.length) * 100) : 0,
        recallReviews: recallEvents.length,
        recallRemembered,
        recallForgotten,
        recallRate,
        bookmarkedForgotten,
        forgottenBuckets,
        averageAgeDays: avgAge,
        longestRememberedDays: longestRemembered,
        longestForgottenDays: longestForgotten,
        practiceReviews: events.filter(e => e.kind === "practice").length
      },
      history,
      recentEvents: events.slice(-20).reverse().map(e => ({
        date: e.createdAt,
        kind: e.kind,
        result: e.result,
        ageDays: e.ageDays,
        bookmarked: e.bookmarked,
        ratingChange: e.ratingChange || 0
      }))
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Could not load Recall progress" });
  }
});

export default router;
