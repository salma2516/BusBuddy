const db = require("../config/db");
const bcrypt = require("bcryptjs");

const PASSWORD_ROUNDS = 12;
const DRIVER_FIELDS = "id, name, email, phone, role, created_at";

exports.getDrivers = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT ${DRIVER_FIELDS} FROM users WHERE role = 'DRIVER' ORDER BY id DESC`
    );
    return res.status(200).json(rows);
  } catch (error) {
    console.error("Get drivers error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch drivers." });
  }
};

exports.getDriverById = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT ${DRIVER_FIELDS} FROM users WHERE id = ? AND role = 'DRIVER'`,
      [req.params.id]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Driver not found." });
    }
    return res.status(200).json(rows[0]);
  } catch (error) {
    console.error("Get driver error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch driver." });
  }
};

exports.addDriver = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body || {};
    if (
      typeof name !== "string" || !name.trim() ||
      typeof email !== "string" || !email.trim() ||
      typeof phone !== "string" || !phone.trim() ||
      typeof password !== "string" || password.length < 8
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email, phone and a password of at least 8 characters are required."
      });
    }

    const passwordHash = await bcrypt.hash(password, PASSWORD_ROUNDS);
    const [result] = await db.query(
      "INSERT INTO users (name, email, phone, password, role) VALUES (?, ?, ?, ?, 'DRIVER')",
      [name.trim(), email.trim().toLowerCase(), phone.trim(), passwordHash]
    );

    return res.status(201).json({
      success: true,
      message: "Driver Added Successfully",
      driverId: result.insertId
    });
  } catch (error) {
    console.error("Add driver error:", error);
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ success: false, message: "Email already exists." });
    }
    return res.status(500).json({ success: false, message: "Failed to add driver." });
  }
};

exports.updateDriver = async (req, res) => {
  try {
    const { name, email, phone } = req.body || {};
    if (!name || !email || !phone) {
      return res.status(400).json({ success: false, message: "Name, email and phone are required." });
    }
    const [result] = await db.query(
      "UPDATE users SET name = ?, email = ?, phone = ? WHERE id = ? AND role = 'DRIVER'",
      [name.trim(), email.trim().toLowerCase(), phone.trim(), req.params.id]
    );
    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: "Driver not found." });
    }
    return res.status(200).json({ success: true, message: "Driver Updated Successfully" });
  } catch (error) {
    console.error("Update driver error:", error);
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ success: false, message: "Email already exists." });
    }
    return res.status(500).json({ success: false, message: "Failed to update driver." });
  }
};

exports.deleteDriver = async (req, res) => {
  try {
    const [result] = await db.query(
      "DELETE FROM users WHERE id = ? AND role = 'DRIVER'",
      [req.params.id]
    );
    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: "Driver not found." });
    }
    return res.status(200).json({ success: true, message: "Driver Deleted Successfully" });
  } catch (error) {
    console.error("Delete driver error:", error);
    return res.status(500).json({ success: false, message: "Failed to delete driver." });
  }
};
