import { Router } from "express";
import Problem from "../models/Problem.js";
import { auth } from "../middleware/auth.js";
import cloudinary from "../../config/cloudinary.js";

const router = Router();
const intervals = [2, 7, 21, 45, 90];

function parseCodeforces(url) {
  try {
    const u = new URL(url);
    if (!/^(www\.)?codeforces\.com$/i.test(u.hostname)) return null;
    const m = u.pathname.match(/\/contest\/(\d+)\/problem\/([A-Za-z0-9]+)|\/problemset\/problem\/(\d+)\/([A-Za-z0-9]+)/i);
    if (!m) return null;
    return { contestId: m[1] || m[3], index: m[2] || m[4] };
  } catch { return null; }
}





router.post("/preview", auth, async (req, res) => {
  const url = String(req.body.url || "").trim();
  if (!url) return res.status(400).json({ ok: false, message: "Paste a problem URL first." });
  const cf = parseCodeforces(url);
  if (!cf) return res.status(422).json({ ok: false, manual: true, message: "This site's public API is not available here. Add the title and link manually." });
  try {
    const response = await fetch("https://codeforces.com/api/problemset.problems");
    if (!response.ok) throw new Error("Codeforces API unavailable");
    const payload = await response.json();
    const problem = payload.result.problems.find(p => String(p.contestId) === cf.contestId && String(p.index).toLowerCase() === cf.index.toLowerCase());
    if (!problem) return res.status(422).json({ ok: false, manual: true, message: "Codeforces could not find this problem. Add the title manually." });
    res.json({ ok: true, data: { title: problem.name, platform: "Codeforces", contestId: String(problem.contestId), index: problem.index, rating: problem.rating ?? null, tags: problem.tags || [], url } });
  } catch (error) {
    console.error("Codeforces preview failed:", error.message);
    res.status(503).json({ ok: false, manual: true, message: "Codeforces API is unavailable right now. Add the title and link manually." });
  }
});

router.get("/", auth, async (req, res) => {
  try {
    const { search, bookmarked, solved } = req.query;
    const filter = { userId: req.user.userId };
    if (bookmarked === "true") filter.bookmarked = true;
    if (solved === "true") filter.solved = true;
    if (search) filter.$or = [{ title: { $regex: search, $options: "i" } }, { tags: { $regex: search, $options: "i" } }, { notes: { $regex: search, $options: "i" } }];
    res.json(await Problem.find(filter).sort({ bookmarked: -1, nextReviewAt: 1, createdAt: -1 }));
  } catch (error) { console.error(error); res.status(500).json({ message: "Could not load problems" }); }
});

router.post("/", auth, async (req, res) => {
  try {
    const data = {
      title: String(req.body.title || "").trim(), url: String(req.body.url || "").trim(), platform: String(req.body.platform || "Other").trim(),
      contestId: String(req.body.contestId || "").trim(), index: String(req.body.index || "").trim(), rating: req.body.rating === "" || req.body.rating == null ? null : Number(req.body.rating),
      tags: Array.isArray(req.body.tags) ? req.body.tags.map(String).map(x=>x.trim()).filter(Boolean) : [], solved: Boolean(req.body.solved), notes: String(req.body.notes || ""),
      noteImages: Array.isArray(req.body.noteImages) ? req.body.noteImages : [], bookmarked: Boolean(req.body.bookmarked), userId: req.user.userId,
      nextReviewAt: req.body.bookmarked ? new Date() : null
    };
    if (!data.title) return res.status(400).json({ message: "Title is required" });
    res.status(201).json(await Problem.create(data));
  } catch (error) { console.error(error); res.status(400).json({ message: "Could not create problem" }); }
});

router.put("/:id", auth, async (req, res) => {
  try {
   
    const existing = await Problem.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!existing) return res.status(404).json({ message: "Problem not found" });
    const update = {};
    if (req.body.notes !== undefined) update.notes = String(req.body.notes);
    
    for (const key of ["title","url","platform","contestId","index"]) if (req.body[key] !== undefined) update[key] = String(req.body[key] || "").trim();
    if (req.body.rating !== undefined) update.rating = req.body.rating === "" || req.body.rating == null ? null : Number(req.body.rating);
    if (req.body.tags !== undefined) update.tags = Array.isArray(req.body.tags) ? req.body.tags.map(String) : [];
    if (req.body.solved !== undefined) update.solved = Boolean(req.body.solved);
    if (req.body.bookmarked !== undefined) {
      update.bookmarked = Boolean(req.body.bookmarked);
      if (update.bookmarked && !existing.bookmarked) update.nextReviewAt = new Date();
      if (!update.bookmarked) { update.nextReviewAt = null; update.reviewCount = 0; update.intervalDays = 0; }
    }
    res.json(await Problem.findOneAndUpdate({ _id: req.params.id, userId: req.user.userId }, update, { new: true, runValidators: true }));
  } catch (error) { console.error(error); res.status(400).json({ message: "Could not update problem" }); }
});

router.delete("/:id/note-images", auth, async (req, res) => {
  try {
    const { publicId } = req.query;

    if (!publicId || typeof publicId !== "string") {
      return res.status(400).json({
        message: "Image publicId is required"
      });
    }

    const problem = await Problem.findOne({
      _id: req.params.id,
      userId: req.user.userId
    });

    if (!problem) {
      return res.status(404).json({
        message: "Problem not found"
      });
    }

    const image = problem.noteImages.find(
      img => img.publicId === publicId
    );

    if (!image) {
      return res.status(404).json({
        message: "Image not found"
      });
    }

    // Delete actual image from Cloudinary
    await cloudinary.uploader.destroy(publicId, {
      resource_type: "image"
    });

    // Delete image metadata from MongoDB
    await Problem.updateOne(
  {
    _id: req.params.id,
    userId: req.user.userId
  },
  {
    $pull: {
      noteImages: {
        publicId
      }
    }
  }
);

    res.json({
      message: "Image deleted",
      problem
    });

  } catch (error) {
    console.error("Note image deletion failed:", error);

    res.status(500).json({
      message: "Could not delete screenshot"
    });
  }
});

router.get("/:id/note-images/signature", auth, async (req, res) => {
  try {
    const problem = await Problem.findOne({
      _id: req.params.id,
      userId: req.user.userId
    });

    if (!problem) {
      return res.status(404).json({
        message: "Problem not found"
      });
    }

    if (problem.noteImages.length >= 12) {
      return res.status(413).json({
        message: "You can attach up to 12 screenshots to one note."
      });
    }

    const timestamp = Math.floor(Date.now() / 1000);

    const folder = "recall/note-images";

    const signature = cloudinary.utils.api_sign_request(
      {
        timestamp,
        folder
      },
      process.env.CLOUDINARY_API_SECRET
    );

    res.json({
      timestamp,
      signature,
      folder,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY
    });

  } catch (error) {
    console.error("Cloudinary signature failed:", error);

    res.status(500).json({
      message: "Could not create upload signature"
    });
  }
});

router.post("/:id/note-images", auth, async (req, res) => {
  try {
    const problem = await Problem.findOne({
      _id: req.params.id,
      userId: req.user.userId
    });

    if (!problem) {
      return res.status(404).json({
        message: "Problem not found"
      });
    }

    if (problem.noteImages.length >= 12) {
      return res.status(413).json({
        message: "You can attach up to 12 screenshots to one note."
      });
    }

    const { url, publicId, name } = req.body;

    if (
      typeof url !== "string" ||
      typeof publicId !== "string"
    ) {
      return res.status(400).json({
        message: "Invalid image information."
      });
    }

    problem.noteImages.push({
      url,
      publicId,
      name: String(name || "screenshot")
    });

    await problem.save();

    res.status(201).json({
      image: {
        url,
        publicId,
        name
      },
      problem
    });

  } catch (error) {
    console.error("Saving image metadata failed:", error);

    res.status(500).json({
      message: "Could not save image"
    });
  }
});

router.post("/:id/toggle-bookmark", auth, async (req, res) => {
  try {
    const problem = await Problem.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!problem) return res.status(404).json({ message: "Problem not found" });
    problem.bookmarked = !problem.bookmarked;
    if (problem.bookmarked) problem.nextReviewAt = new Date(); else { problem.nextReviewAt = null; problem.reviewCount = 0; problem.intervalDays = 0; }
    await problem.save(); res.json(problem);
  } catch { res.status(400).json({ message: "Could not update bookmark" }); }
});

router.post("/:id/review", auth, async (req, res) => {
  try {
    const result = req.body.result;
    if (!["success","fail"].includes(result)) return res.status(400).json({ message: "Invalid review result" });
    const problem = await Problem.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!problem) return res.status(404).json({ message: "Problem not found" });
    problem.lastReviewedAt = new Date();
    await problem.save();
    res.json(problem);
  } catch (error) { console.error(error); res.status(500).json({ message: "Could not record review" }); }
});

router.delete("/:id", auth, async (req, res) => {
  try { const result=await Problem.deleteOne({_id:req.params.id,userId:req.user.userId}); if(!result.deletedCount)return res.status(404).json({message:"Problem not found"}); res.json({message:"Deleted"}); }
  catch { res.status(400).json({message:"Could not delete problem"}); }
});

export default router;
