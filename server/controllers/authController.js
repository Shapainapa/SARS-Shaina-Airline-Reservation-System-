const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// ==========================================
// GENERATE JWT TOKEN
// ==========================================
const generateToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from the .env file.");
  }

  return jwt.sign(
    {
      id: user._id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    }
  );
};

// ==========================================
// SAFE USER RESPONSE
// Never return password information
// ==========================================
const safeUser = (user) => ({
  id: user._id,
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  profilePicture: user.profilePicture || "",
});

// ==========================================
// REGISTER PASSENGER
// ==========================================
exports.register = async (req, res) => {
  try {
    const { fullName, email, password } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name, email, and password are required.",
      });
    }

    if (String(fullName).trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Full name must contain at least 2 characters.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "passenger",
    });

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: "Registration successful!",
      token,
      user: safeUser(user),
    });

  } catch (error) {
    console.error("Registration error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to register account.",
    });
  }
};

// ==========================================
// LOGIN
// ==========================================

exports.login = async (req, res) => {
  const startedAt = Date.now();

  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    // Check MongoDB connection before querying
    const mongoose = require("mongoose");

    if (mongoose.connection.readyState !== 1) {
      console.error(
        "Login failed: MongoDB is not connected. State:",
        mongoose.connection.readyState
      );

      return res.status(503).json({
        success: false,
        message: "Database is currently unavailable. Please try again.",
      });
    }

    console.time("LOGIN: Database query");

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    console.timeEnd("LOGIN: Database query");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "This account has been deactivated.",
      });
    }

    console.time("LOGIN: Password verification");

    const passwordIsCorrect = await bcrypt.compare(
      password,
      user.password
    );

    console.timeEnd("LOGIN: Password verification");

    if (!passwordIsCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const token = generateToken(user);

    console.log(
      `Login completed in ${Date.now() - startedAt}ms`
    );

    return res.status(200).json({
      success: true,
      message: "Login successful!",
      token,
      user: safeUser(user),
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to log in.",
    });
  }
};


// ==========================================
// GET CURRENT LOGGED-IN USER
// ==========================================
exports.getMe = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: safeUser(req.user),
    });

  } catch (error) {
    console.error("Get profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve user information.",
    });
  }
};

// ==========================================
// UPDATE USER PROFILE
// Passenger and Admin
// ==========================================
exports.updateProfile = async (req, res) => {
  try {
    const { fullName, profilePicture } = req.body;

    if (
      !fullName ||
      String(fullName).trim().length < 2
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid full name.",
      });
    }

    if (String(fullName).trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: "Full name cannot exceed 100 characters.",
      });
    }

    // Validate profile picture
    if (profilePicture !== undefined) {
      if (
        typeof profilePicture !== "string" ||
        (
          profilePicture !== "" &&
          !/^data:image\/(png|jpe?g|webp);base64,/i.test(
            profilePicture
          )
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Please upload a valid PNG, JPG, or WEBP image.",
        });
      }

      // Maximum encoded image size: approximately 1.5 MB
      if (profilePicture.length > 2100000) {
        return res.status(413).json({
          success: false,
          message: "Profile picture is too large. Maximum size is 1.5 MB.",
        });
      }
    }

    req.user.fullName = String(fullName).trim();

    // Empty string removes the current profile picture
    if (profilePicture !== undefined) {
      req.user.profilePicture = profilePicture;
    }

    await req.user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully!",
      user: safeUser(req.user),
    });

  } catch (error) {
    console.error("Update profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update profile.",
    });
  }
};
