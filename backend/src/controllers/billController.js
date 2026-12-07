
const Bill = require("../models/Bill");

// Create a new bill
const createBill = async (req, res) => {
    try {
        const { title, totalAmount, currency, participants } = req.body;

        const newBill = new Bill({
            title,
            totalAmount,
            currency,
            participants
        });

        const savedBill = await newBill.save();

        res.status(201).json({
            success: true,
            message: "Bill created successfully",
            data: savedBill
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Get all bills
const getAllBills = async (req, res) => {
    try {
        const bills = await Bill.find().sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            data: bills
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const updateBill = async (req, res) => {
  try {
    const { billId } = req.params;
    const { title, totalAmount, currency, participants } = req.body;

    const updatedBill = await Bill.findByIdAndUpdate(
      billId,
      { title, totalAmount, currency, participants },
      { new: true, runValidators: true }
    );

    if (!updatedBill) {
      return res.status(404).json({
        success: false,
        message: "Bill not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Bill updated successfully",
      data: updatedBill
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};


// Update participant payment status
const updateParticipantStatus = async (req, res) => {
    try {
        const { billId, index } = req.params;
        const { paid } = req.body;

        if (typeof paid !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "Paid must be true or false"
            });
        }

        const bill = await Bill.findById(billId);

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found"
            });
        }

        const participant = bill.participants.find(
            (person) => person.index === Number(index)
        );

        if (!participant) {
            return res.status(404).json({
                success: false,
                message: "Participant not found"
            });
        }

        participant.paid = paid;
        await bill.save();

        res.status(200).json({
            success: true,
            message: "Payment status updated",
            data: bill
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// Delete a bill
const deleteBill = async (req, res) => {
    try {
        const { billId } = req.params;

        const deletedBill = await Bill.findByIdAndDelete(billId);

        if (!deletedBill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Bill deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


module.exports = {
  createBill,
  getAllBills,
  updateBill,
  updateParticipantStatus,
  deleteBill
};
