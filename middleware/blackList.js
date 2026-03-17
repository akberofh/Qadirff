import mongoose from "mongoose";

const blacklistSchema = new mongoose.Schema({
  ip: { type: String },
  email: { type: String },
  reason: { type: String },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Blacklist = mongoose.model("Blacklist", blacklistSchema);

export default Blacklist;