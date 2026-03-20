const express = require('express');
const ticketsController = require('../controllers/ticketsController');

const router = express.Router();

router.post('/inbound', ticketsController.inbound);
router.get('/', ticketsController.list);
router.get('/:id', ticketsController.getById);
router.post('/:id/post', ticketsController.post);
router.post('/:id/reject', ticketsController.reject);
router.post('/:id/analyze', ticketsController.analyze);

module.exports = router;
