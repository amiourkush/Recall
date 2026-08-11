import mongoose from "mongoose";

const problemSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    url: { type: String, trim: true },
    platform: { type: String, default: "Codeforces", trim: true },
    contestId: { type: String, trim: true },
    index: { type: String, trim: true },
    rating: { type: Number, default: null },
    tags: [{ type: String, trim: true }],
    solved: { type: Boolean, default: false },
    notes: { type: String, default: "" },
    noteImages: [
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    name: { type: String }
  }
],
    bookmarked: { type: Boolean, default: false },
    nextReviewAt: { type: Date, default: Date.now },
    reviewCount: { type: Number, default: 0 },
    intervalDays: { type: Number, default: 0 },
    lastReviewedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

problemSchema.index({ userId: 1, bookmarked: 1, nextReviewAt: 1 });
problemSchema.index({ userId: 1, rating: 1 });
problemSchema.index({ userId: 1, tags: 1 });

export default mongoose.model("Problem", problemSchema);
