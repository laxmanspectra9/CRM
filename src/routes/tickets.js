// src/routes/tickets.js
const express = require('express');
const router = express.Router();
const {
    protect,
    requireAdmin,
    requireManager
} = require('../middleware/auth');
const ticketController = require('../controllers/ticketController');

router.use(protect);

// CRUD operations
router.get('/', ticketController.getAllTickets);
router.post('/', ticketController.createTicket);
router.get('/:id', ticketController.getTicketById);
router.put('/:id', ticketController.updateTicket);
router.delete('/:id', requireManager, ticketController.deleteTicket);

// Ticket replies
router.post('/:id/replies', ticketController.addReply);

module.exports = router;
