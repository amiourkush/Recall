import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    handle: { type: String, unique: true, sparse: true, trim: true, lowercase: true, minlength: 3, maxlength: 20, match: /^[a-z0-9_]+$/ },
    publicProfile: { type: Boolean, default: false },
    starredUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },

    recallRating: { type: Number, default: 800 },
    recallTests: { type: Number, default: 0 },
    recallHistory: [{
      rating: { type: Number, required: true },
      change: { type: Number, required: true },
      date: { type: Date, required: true },
      weekKey: { type: String, required: true }
    }]
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
