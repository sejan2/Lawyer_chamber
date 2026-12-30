const express = require('express');
const router  = express.Router();
const { browseAdvocates, getAdvocateById, getCategories } = require('../controllers/userController');

// Public - no auth needed
router.get('/',            browseAdvocates);
router.get('/categories',  getCategories); // must come before /:id
router.get('/:id',         getAdvocateById);
module.exports = router;
