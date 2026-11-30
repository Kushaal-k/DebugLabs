import mongoose from "mongoose";

const solvedProblemSchema = new mongoose.Schema(
  {
    problemId: { type: String, required: true },
    language: { type: String, required: true },
    solvedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    displayName: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    emailVerified: { type: Boolean, default: false },
    avatarUrl: { type: String },
    googleId: { type: String, unique: true, sparse: true },
    githubId: { type: String, unique: true, sparse: true },
    solvedProblems: { type: [solvedProblemSchema], default: [] },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model("User", userSchema);
