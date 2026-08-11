import mongoose from "mongoose";

const recallTestSchema = new mongoose.Schema(
  {
    weekKey: { type: String, required: true, unique: true, index: true },
    opensAt: { type: Date, required: true },
    closesAt: { type: Date, required: true },
    status: { type: String, enum: ["open", "closed"], default: "open" },
    participantCount: { type: Number, default: 0 },
    processed: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export default mongoose.model("RecallTest", recallTestSchema);
