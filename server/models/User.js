const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    // ======================================
    // FULL NAME
    // ======================================
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    // ======================================
    // EMAIL
    // ======================================
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    // ======================================
    // PASSWORD
    // ======================================
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 8,
      select: false,
    },

    // ======================================
    // USER ROLE
    // ======================================
    role: {
      type: String,
      enum: ["passenger", "admin"],
      default: "passenger",
    },

    // ======================================
    // PROFILE PICTURE
    // Stores Base64 image data
    // ======================================
    profilePicture: {
      type: String,
      default: "",
      maxlength: 2200000,
    },

    // ======================================
    // ACCOUNT STATUS
    // ======================================
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "users",
  }
);

// ==========================================
// EXPORT USER MODEL
// ==========================================
module.exports = mongoose.model("User", userSchema);
