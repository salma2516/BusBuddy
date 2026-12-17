const db = require("../config/db");
const bcrypt = require("bcryptjs");

const PASSWORD_ROUNDS = 12;

exports.getPassengers = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, name, email, phone, role, created_at FROM users WHERE role = 'PASSENGER' ORDER BY id DESC"
    );
    return res.status(200).json(rows);
  } catch (error) {
    console.error("Get passengers error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch passengers." });
  }
};

exports.addPassenger = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body || {};
    if (
      typeof name !== "string" || !name.trim() ||
      typeof email !== "string" || !email.trim() ||
      typeof password !== "string" || password.length < 8
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and a password of at least 8 characters are required."
      });
    }

    const passwordHash = await bcrypt.hash(password, PASSWORD_ROUNDS);
    const [result] = await db.query(
      "INSERT INTO users (name, email, phone, password, role) VALUES (?, ?, ?, ?, 'PASSENGER')",
      [name.trim(), email.trim().toLowerCase(), phone || null, passwordHash]
    );

    return res.status(201).json({
      success: true,
      message: "Passenger Added Successfully",
      passengerId: result.insertId
    });
  } catch (error) {
    console.error("Add passenger error:", error);
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ success: false, message: "Email already exists." });
    }
    return res.status(500).json({ success: false, message: "Failed to add passenger." });
  }
};
