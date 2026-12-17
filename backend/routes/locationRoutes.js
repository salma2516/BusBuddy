const express = require("express");
const router = express.Router();

const locationController = require("../controllers/locationController");
const { verifyToken, authorizeRoles } = require("../middleware/authMiddleware");

// Public read endpoint supports passenger live tracking.
router.get("/", locationController.getLocations);

// Only authenticated drivers may submit location updates.
router.post(
  "/update",
  verifyToken,
  authorizeRoles("DRIVER"),
  locationController.updateLocation
);

module.exports = router;
