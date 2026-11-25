const express = require("express");
const router = express.Router();

// ==========================================
// IMPORT AUTH CONTROLLER
// ==========================================
const {
  register,
  login,
  getMe,
  updateProfile,
} = require("../controllers/authController");

// ==========================================
// IMPORT AUTH MIDDLEWARE
// ==========================================
const protect = require("../middleware/authMiddleware");

// ==========================================
// PUBLIC ROUTES
// ==========================================

// Passenger registration
router.post("/register", register);

// User login
router.post("/login", login);

// ==========================================
// PROTECTED ROUTES
// Login required
// ==========================================

// Get current logged-in user
router.get("/me", protect, getMe);

// Update passenger or admin profile
router.put("/profile", protect, updateProfile);

// ==========================================
// EXPORT ROUTER
// ==========================================
module.exports = router;
