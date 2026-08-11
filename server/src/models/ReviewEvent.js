import mongoose from "mongoose";

const reviewEventSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    problemId: { type: mongoose.Schema.Types.ObjectId, ref: "Problem", required: true },
    kind: { type: String, enum: ["practice", "recall"], required: true },
    result: { type: String, enum: ["remembered", "forgotten"], required: true },
    ageDays: { type: Number, default: 0 },
    bookmarked: { type: Boolean, default: false },
    ratingChange: { type: Number, default: 0 },
    ratingBefore: { type: Number, default: null },
    ratingAfter: { type: Number, default: null },
    weekKey: { type: String, default: null },
    position: { type: Number, default: null }
  },
  { timestamps: true }
);

reviewEventSchema.index({ userId: 1, createdAt: -1 });
reviewEventSchema.index({ userId: 1, kind: 1, createdAt: -1 });

export default mongoose.model("ReviewEvent", reviewEventSchema);
