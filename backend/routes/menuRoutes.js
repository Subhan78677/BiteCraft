const express = require('express');
const MENU = require('../../frontend/js/config/menu.js');
const router = express.Router();

router.get('/', (req, res) => res.json(MENU));

module.exports = router;
