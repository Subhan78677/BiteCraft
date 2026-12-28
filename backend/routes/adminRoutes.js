const express = require('express');
const c = require('../controllers/adminController');
const router = express.Router();

router.get('/ping', c.ping);                       // lets the dashboard check the server is reachable
router.post('/login', c.login);

router.use(c.requireAdmin);                        // everything below needs a signed-in admin
router.get('/orders', c.listOrders);
router.patch('/orders/:id', c.setStatus);
router.get('/stream', c.stream);

module.exports = router;
