const express = require("express");
const router = express.Router();

const passengerController = require("../controllers/passengerController");
const { verifyToken, authorizeRoles } = require("../middleware/authMiddleware");

router.use(verifyToken, authorizeRoles("ADMIN"));

router.get("/", passengerController.getPassengers);
router.post("/add", passengerController.addPassenger);

module.exports = router;
