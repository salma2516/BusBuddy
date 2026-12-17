const express = require("express");
const http = require("http");
const cors = require("cors");
const dotenv = require("dotenv");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

// ======================
// CONFIGURATION
// ======================

dotenv.config();

// ======================
// DATABASE
// ======================

const db = require("./config/db");

// ======================
// ROUTES
// ======================

const authRoutes = require("./routes/authRoutes");
const locationRoutes = require("./routes/locationRoutes");
const districtRoutes = require("./routes/districtRoutes");
const stopRoutes = require("./routes/stopRoutes");
const ticketRoutes = require("./routes/ticketRoutes");

const passengerRoutes = require("./routes/passengerRoutes");
const busRoutes = require("./routes/busRoutes");
const driverRoutes = require("./routes/driverRoutes");
const conductorRoutes = require("./routes/conductorRoutes");
const complaintRoutes = require("./routes/complaintRoutes");
const revenueRoutes = require("./routes/revenueRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const settingsRoutes = require("./routes/settingsRoutes");

// ======================
// EXPRESS APP / HTTP
// ======================

const app = express();
const server = http.createServer(app);

// ======================
// SOCKET.IO
// ======================

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Authenticate every socket using the JWT saved by the Flutter app.
io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token || !process.env.JWT_SECRET) {
      return next(new Error("Authentication required"));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.id || decoded.role !== "DRIVER") {
      return next(new Error("Driver access only"));
    }

    socket.user = decoded;
    return next();
  } catch (error) {
    return next(new Error("Invalid or expired token"));
  }
});

// ======================
// MIDDLEWARE
// ======================

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ======================
// DATABASE CONNECTION
// ======================

db.getConnection()
  .then((connection) => {
    console.log("✅ MySQL Connected Successfully");
    connection.release();
  })
  .catch((err) => {
    console.log("❌ Database Connection Failed");
    console.error(err);
  });

// ======================
// API ROUTES
// ======================

app.use("/api/auth", authRoutes);
app.use("/api/location", locationRoutes);
app.use("/api/districts", districtRoutes);
app.use("/api/stops", stopRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/conductors", conductorRoutes);
app.use("/api/passengers", passengerRoutes);
app.use("/api/buses", busRoutes);
app.use("/api/drivers", driverRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/revenue", revenueRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/settings", settingsRoutes);

// ======================
// ROOT ROUTE
// ======================

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    project: "BusBuddy 2.0",
    message: "BusBuddy Backend Running Successfully"
  });
});

// ======================
// SOCKET.IO EVENTS
// ======================

io.on("connection", (socket) => {
  console.log(`🟢 Authenticated driver connected: ${socket.user.id}`);

  socket.on("bus-location-update", async (data = {}) => {
    try {
      const busId = Number(data.busId);
      const latitude = Number(data.latitude);
      const longitude = Number(data.longitude);
      const speed = data.speed === undefined ? 0 : Number(data.speed);

      if (
        !Number.isSafeInteger(busId) || busId <= 0 ||
        !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
        !Number.isFinite(speed) || speed < 0
      ) {
        socket.emit("location-update-error", {
          message: "Invalid bus ID or GPS coordinates"
        });
        return;
      }

      // A driver may only publish GPS for a bus assigned to their account.
      const [buses] = await db.query(
        "SELECT id FROM buses WHERE id = ? AND driver_id = ? AND status = 'ACTIVE' LIMIT 1",
        [busId, socket.user.id]
      );

      if (buses.length === 0) {
        socket.emit("location-update-error", {
          message: "This bus is not assigned to your driver account"
        });
        return;
      }

      // Requires migration 20261217_add_unique_bus_location.sql.
      await db.query(
        `INSERT INTO live_locations (bus_id, latitude, longitude, speed)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           latitude = VALUES(latitude),
           longitude = VALUES(longitude),
           speed = VALUES(speed),
           updated_at = CURRENT_TIMESTAMP`,
        [busId, latitude, longitude, speed]
      );

      io.emit("receive-location", {
        busId,
        latitude,
        longitude,
        speed,
        timestamp: new Date()
      });
    } catch (error) {
      console.error("❌ Location Socket Error:", error);
      socket.emit("location-update-error", {
        message: "Unable to save bus location"
      });
    }
  });

  // Other event contracts are retained for existing app screens.
  socket.on("send-announcement", (data) => {
    io.emit("receive-announcement", data);
  });

  socket.on("new-complaint", (data) => {
    io.emit("complaint-alert", data);
  });

  socket.on("ticket-booked", (data) => {
    io.emit("ticket-update", data);
  });

  socket.on("disconnect", () => {
    console.log(`🔴 Driver disconnected: ${socket.user.id}`);
  });
});

// ======================
// ERROR HANDLER
// ======================

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({
    success: false,
    message: "Internal Server Error"
  });
});

// ======================
// START SERVER
// ======================

const PORT = process.env.PORT || 5000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server Running On Port ${PORT}`);
  console.log(`🌐 Network server listening on port ${PORT}`);
});
