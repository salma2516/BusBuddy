const db = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const PASSWORD_ROUNDS = 12;

exports.register = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body || {};

    if (
      typeof name !== "string" || !name.trim() ||
      typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== "string" || password.length < 8
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid name and email are required; password must be at least 8 characters."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [existingUsers] = await db.query(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [normalizedEmail]
    );

    if (existingUsers.length) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists."
      });
    }

    // Public registration is intentionally limited to PASSENGER.
    // Privileged roles must be created through protected admin workflows.
    const passwordHash = await bcrypt.hash(password, PASSWORD_ROUNDS);

    await db.query(
      "INSERT INTO users (name, email, password, role, phone) VALUES (?, ?, ?, 'PASSENGER', ?)",
      [name.trim(), normalizedEmail, passwordHash, phone || null]
    );

    return res.status(201).json({
      success: true,
      message: "User Registered Successfully"
    });
  } catch (error) {
    console.error("Registration error:", error);
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }
    return res.status(500).json({ success: false, message: "Unable to register user." });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required." });
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is not configured.");
      return res.status(500).json({ success: false, message: "Authentication is temporarily unavailable." });
    }

    const [users] = await db.query(
      "SELECT id, name, email, password, role FROM users WHERE email = ? LIMIT 1",
      [email.trim().toLowerCase()]
    );

    if (!users.length) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    const user = users[0];
    let isMatch = false;

    try {
      isMatch = await bcrypt.compare(password, user.password);
    } catch {
      // A legacy plaintext password may exist from older driver/passenger creation flows.
      isMatch = false;
    }

    // One-time compatibility migration: upgrade a matching legacy plaintext password.
    // All newly created passwords are bcrypt hashes.
    if (!isMatch && user.password === password) {
      const upgradedHash = await bcrypt.hash(password, PASSWORD_ROUNDS);
      await db.query("UPDATE users SET password = ? WHERE id = ?", [upgradedHash, user.id]);
      isMatch = true;
    }

    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(200).json({
      success: true,
      message: "Login Successful",
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ success: false, message: "Unable to log in." });
  }
};
