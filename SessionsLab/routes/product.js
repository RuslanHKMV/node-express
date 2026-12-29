const express = require('express');
const router = express.Router();
const dbSingleton = require('../dbSingelton.js');
const db = dbSingleton.getConnection();

//קבלת רשימת המוצרים הקיימים.
router.get('/', (req, res) => {
    

    const query = 'SELECT * FROM products';
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error', error: err.message });
        }
        return res.status(200).json(results);
    });
});

module.exports = router;