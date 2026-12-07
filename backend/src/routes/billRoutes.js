
const express = require("express");
const router = express.Router();

const {
  createBill,
  getAllBills,
  updateBill,
  updateParticipantStatus,
  deleteBill
} = require("../controllers/billController");

// POST - Create a new bill
router.post("/", createBill);

// GET - Get all bills
router.get("/", getAllBills);

// Update participant payment status
router.patch("/:billId/participants/:index", updateParticipantStatus);

// Delete a bill
router.delete("/:billId", deleteBill);

// Delete a bill
router.put("/:billId", updateBill);

module.exports = router;
