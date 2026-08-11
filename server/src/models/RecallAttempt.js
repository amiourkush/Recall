import mongoose from "mongoose";

const recallAttemptSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    weekKey: { type: String, required: true, index: true },
    questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Problem" }],
    questions: [{
      problemId: { type: mongoose.Schema.Types.ObjectId, ref: "Problem" },
      title: String,
      url: String,
      platform: String,
      bookmarked: Boolean,
      hasNote: Boolean,
      ageDays: Number,
      position: Number,
      result: { type: String, enum: ["remembered", "forgotten", "pending"], default: "pending" }
    }],
    score: { type: Number, default: null },
    correct: { type: Number, default: 0 },
    submittedAt: { type: Date, default: null },
    startedAt: { type: Date, default: Date.now },
    ratingBefore: { type: Number, default: 800 },
    ratingAfter: { type: Number, default: null },
    ratingChange: { type: Number, default: 0 },
    rank: { type: Number, default: null }
  },
  { timestamps: true }
);

recallAttemptSchema.index({ userId: 1, weekKey: 1 }, { unique: true });

export default mongoose.model("RecallAttempt", recallAttemptSchema);
