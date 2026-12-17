const db = require("../config/db");

// =====================================
// GET ALL LIVE LOCATIONS
// =====================================

exports.getLocations = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        l.bus_id,
        b.bus_number,
        b.bus_name,
        l.latitude,
        l.longitude,
        l.speed,
        l.updated_at
      FROM live_locations l
      JOIN buses b ON l.bus_id = b.id
      ORDER BY l.updated_at DESC
    `);

    return res.status(200).json(rows);
  } catch (error) {
    console.error("GET LOCATIONS ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve bus locations"
    });
  }
};

// =====================================
// UPDATE BUS LOCATION
// Requires UNIQUE(live_locations.bus_id)
// =====================================

exports.updateLocation = async (req, res) => {
  try {
    const { bus_id, latitude, longitude, speed = 0 } = req.body;

    const parsedBusId = Number(bus_id);
    const parsedLatitude = Number(latitude);
    const parsedLongitude = Number(longitude);
    const parsedSpeed = Number(speed);

    if (
      !Number.isSafeInteger(parsedBusId) ||
      parsedBusId <= 0 ||
      latitude === undefined ||
      longitude === undefined ||
      !Number.isFinite(parsedLatitude) ||
      parsedLatitude < -90 ||
      parsedLatitude > 90 ||
      !Number.isFinite(parsedLongitude) ||
      parsedLongitude < -180 ||
      parsedLongitude > 180 ||
      !Number.isFinite(parsedSpeed) ||
      parsedSpeed < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide a valid bus_id, latitude, longitude and non-negative speed"
      });
    }

    await db.query(
      `
        INSERT INTO live_locations (bus_id, latitude, longitude, speed)
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          latitude = VALUES(latitude),
          longitude = VALUES(longitude),
          speed = VALUES(speed),
          updated_at = CURRENT_TIMESTAMP
      `,
      [parsedBusId, parsedLatitude, parsedLongitude, parsedSpeed]
    );

    return res.status(200).json({
      success: true,
      message: "Location updated successfully"
    });
  } catch (error) {
    console.error("UPDATE LOCATION ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update bus location"
    });
  }
};
