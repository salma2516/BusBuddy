const express = require("express");
const router = express.Router();

const driverController = require("../controllers/driverController");
const { verifyToken, authorizeRoles } = require("../middleware/authMiddleware");

router.use(verifyToken, authorizeRoles("ADMIN"));

router.get("/", driverController.getDrivers);
router.get("/:id", driverController.getDriverById);
router.post("/add", driverController.addDriver);
router.put("/update/:id", driverController.updateDriver);
router.delete("/delete/:id", driverController.deleteDriver);

module.exports = router;
