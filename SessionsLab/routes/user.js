////Written by Ruslan Hakimov and Yosef Halaby
const express = require('express');
const router = express.Router();
const dbSingleton = require('../dbSingelton.js');
const db = dbSingleton.getConnection();
const bcrypt = require('bcrypt');
const { requireVip } = require('../Middleware/auth.js');

//Send username, password in body
//בדיקת פרטי המשתמש מול DB תוך שימוש ב- bcrypt. לאחר כניסה מוצלחת יש לשמור ב - Session את פרטי
//הזיהוי של המשתמש ואת סוג המשתמש.
router.post('/login', (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ message: 'Username and password are required' });
        }

        const query = 'SELECT id, username, password, full_name, role FROM users WHERE username = ?';

        db.query(query, [username], (err, results) => {
            if (err) {
                return res.status(500).json({ message: 'Database error', error: err });
            }

            if (results.length === 0) {
                return res.status(401).json({ message: 'Invalid username or password' });
            }

            const user = results[0];

            bcrypt.compare(password, user.password, (err, result) => {
                if (err) {
                    return res.status(500).json({ message: 'Error comparing passwords' });
                }

                if (result) {
                    // שמירת פרטי המשתמש וסל הקניות בסשן
                    req.session.user = {
                        id: user.id,
                        username: user.username,
                        full_name: user.full_name,
                        role: user.role
                    };
                    req.session.cart = [];

                    return res.status(200).json({
                        message: 'Login successful!',
                        user: req.session.user,
                        role: req.session.user.role
                    });
                } else {
                    return res.status(401).json({ message: 'Login failed: wrong password' });
                }
            });
        });
    } catch (err) {
        return res.status(500).json({ message: 'Server error', error: err.message });
    }
});

//הצגת רשימת המוצרים הנמצאים בסל הקניות של המשתמש. עבור כל מוצר יש להציג את שם המוצר, מחיר ליחידה,
//כמות בסל ומחיר כולל עבור הכמות שנבחרה .
router.get('/ShowCart', (req, res) => {
    try {
        if (!req.session || !req.session.user) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized: please log in first'
            });
        }

        const cart = req.session.cart || [];

        if (cart.length === 0) {
            return res.status(200).json({
                success: true,
                message: 'Cart is empty',
                items: []
            });
        }

        const productIds = cart.map((item) => item.productId);
        const placeholders = productIds.map(() => '?').join(', ');
        const query = `SELECT id, name, price FROM products WHERE id IN (${placeholders})`;

        db.query(query, productIds, (err, results) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Database error',
                    error: err.message
                });
            }

            const items = cart
                .map((cartItem) => {
                    const product = results.find((p) => p.id === cartItem.productId);
                    if (!product) return null;

                    const unitPrice = Number(product.price);
                    const totalPrice = Number((unitPrice * cartItem.quantity).toFixed(2));

                    return {
                        name: product.name,
                        unitPrice: unitPrice,
                        quantity: cartItem.quantity,
                        totalPrice: totalPrice
                    };
                })
                .filter(Boolean);

            return res.status(200).json({
                success: true,
                items: items
            });
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'Server error',
            error: err.message
        });
    }
});

//הוספת מוצר לסל
//יש להתחשב בכמות המוצרים הקיימת במלאי ובכמות של אותו מוצר שכבר נמצאת בסל הקניות.
//Send productId , quantity in body
router.post('/AddCart', (req, res) => {
    try {
        if (!req.session || !req.session.user)
            return res.status(401).json({ message: 'Unauthorized: please log in first' });
        const { productId, quantity } = req.body;
        if (!Number.isInteger(productId) || !Number.isInteger(quantity) || productId <= 0 || quantity <= 0) {
            return res.status(400).json({
                message: 'productId and quantity must be positive integers'
            });
        }

        const query = 'SELECT id, name, price, stock FROM products WHERE id = ?';

        db.query(query, [productId], (err, results) => {
            if (err) {
                return res.status(500).json({ message: 'Database error', error: err.message });
            }

            if (results.length === 0) {
                return res.status(404).json({ message: 'Product not found' });
            }

            const product = results[0];

            if (!req.session.cart) {
                req.session.cart = [];
            }

            const existingItem = req.session.cart.find((item) => item.productId === productId);
            const currentQty = existingItem ? existingItem.quantity : 0;
            const newQty = currentQty + quantity;

            if (newQty > product.stock) {
                return res.status(409).json({
                    message: `Not enough stock. Available: ${product.stock}, already in cart: ${currentQty}`
                });
            }

            if (existingItem) {
                existingItem.quantity = newQty;
            } else {
                req.session.cart.push({
                    productId: product.id,
                    quantity: quantity
                });
            }

            return res.status(200).json({
                message: 'Product added to cart',
                cart: req.session.cart
            });
        });
    } catch (err) {
        return res.status(500).json({ message: 'Server error', error: err.message });
    }
});

//שינוי כמות של מוצר הנמצא בסל הקניות בהתאם לכמות הקיימת במלאי .
//Send productId , quantity in body
router.put('/UpdateCart', (req, res) => {
    try {
        if (!req.session || !req.session.user) {
            return res.status(401).json({ message: 'Unauthorized: please log in first' });
        }

        const { productId, quantity } = req.body;

        if (!Number.isInteger(productId) || !Number.isInteger(quantity) || productId <= 0 || quantity <= 0) {
            return res.status(400).json({
                message: 'productId and quantity must be positive integers'
            });
        }

        if (!req.session.cart) {
            req.session.cart = [];
        }

        const existingItem = req.session.cart.find((item) => item.productId === productId);

        if (!existingItem) {
            return res.status(404).json({ message: 'Product not found in cart' });
        }

        const query = 'SELECT id, name, price, stock FROM products WHERE id = ?';

        db.query(query, [productId], (err, results) => {
            if (err) {
                return res.status(500).json({ message: 'Database error', error: err.message });
            }

            if (results.length === 0) {
                return res.status(404).json({ message: 'Product not found' });
            }

            const product = results[0];

            if (quantity > product.stock) {
                return res.status(409).json({
                    message: `Not enough stock. Available: ${product.stock}`
                });
            }

            existingItem.quantity = quantity;

            return res.status(200).json({
                message: 'Cart item updated',
                cart: req.session.cart
            });
        });
    } catch (err) {
        return res.status(500).json({ message: 'Server error', error: err.message });
    }
});

//מחיקת מוצר מסל הקניות של המשתמש.
//Send productId in body
router.delete('/DeleteFromCart', (req, res) => {
    try {
        if (!req.session || !req.session.user) {
            return res.status(401).json({ message: 'Unauthorized: please log in first' });
        }

        const { productId } = req.body;

        if (!Number.isInteger(productId) || productId <= 0) {
            return res.status(400).json({
                message: 'productId must be a positive integer'
            });
        }

        if (!req.session.cart) {
            req.session.cart = [];
        }

        const index = req.session.cart.findIndex((item) => item.productId === productId);

        if (index === -1) {
            return res.status(404).json({ message: 'Product not found in cart' });
        }

        req.session.cart.splice(index, 1);

        return res.status(200).json({
            message: 'Product removed from cart',
            cart: req.session.cart
        });
    } catch (err) {
        return res.status(500).json({ message: 'Server error', error: err.message });
    }
});

//חישוב סכום הקנייה
//חישוב המחיר הכולל של המוצרים הנמצאים בסל הקניות. מחירי המוצרים יתקבלו מהטבלה המתאימה.
router.get("/GetTotalPrice", (req, res) => {
    try {
        if (!req.session || !req.session.user) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized: please log in first'
            });
        }

        const cart = req.session.cart || [];

        if (cart.length === 0) {
            return res.status(200).json({
                success: true,
                message: 'Cart is empty',
                totalPrice: 0
            });
        }

        const productIds = cart.map((item) => item.productId);
        const query = 'SELECT id, price FROM products WHERE id IN (?)';

        db.query(query, [productIds], (err, results) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Database error',
                    error: err.message
                });
            }

            let totalPrice = 0;

            cart.forEach((cartItem) => {
                const product = results.find((p) => p.id === cartItem.productId);
                if (product) {
                    totalPrice += Number(product.price) * cartItem.quantity;
                }
            });

            return res.status(200).json({
                success: true,
                totalPrice: Number(totalPrice.toFixed(2))
            });
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'Server error',
            error: err.message
        });
    }
});

//קבלת הנחה
//Middleware requireVip לבדיקת הרשאות.
router.get('/CartDiscount', requireVip, (req, res) => {
    try {
        const cart = req.session.cart || [];

        if (cart.length === 0) {
            return res.status(200).json({
                success: true,
                message: 'Cart is empty',
                originalTotal: 0,
                discount: 0,
                finalTotal: 0
            });
        }

        const productIds = cart.map((item) => item.productId);
        const query = 'SELECT id, price FROM products WHERE id IN (?)';

        db.query(query, [productIds], (err, results) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Database error',
                    error: err.message
                });
            }

            let originalTotal = 0;

            cart.forEach((cartItem) => {
                const product = results.find((p) => p.id === cartItem.productId);
                if (product) {
                    originalTotal += Number(product.price) * cartItem.quantity;
                }
            });

            originalTotal = Number(originalTotal.toFixed(2));
            const discount = Number((originalTotal * 0.1).toFixed(2));
            const finalTotal = Number((originalTotal - discount).toFixed(2));

            return res.status(200).json({
                success: true,
                originalTotal: originalTotal,
                discountPercent: 10,
                discount: discount,
                finalTotal: finalTotal
            });
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'Server error',
            error: err.message
        });
    }
});

//מחיקת כל המוצרים מסל הקניות של המשתמש, ללא יציאה מהמערכת.
router.delete('/ClearCart', (req, res) => {
    try {
        if (!req.session || !req.session.user) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized: please log in first'
            });
        }

        req.session.cart = [];

        return res.status(200).json({
            success: true,
            message: 'Cart cleared successfully',
            cart: req.session.cart
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'Server error',
            error: err.message
        });
    }
});

//לאחר יציאה מהמערכת המשתמש לא יוכל לבצע פעולות הדורשות כניסה למערכת .
router.post('/logout', (req, res) => {
    try {
        if (!req.session || !req.session.user) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized: please log in first'
            });
        }

        req.session.destroy((err) => {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Failed to log out'
                });
            }

            res.clearCookie('connect.sid');

            return res.status(200).json({
                success: true,
                message: 'Logout successful'
            });
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: 'Server error',
            error: err.message
        });
    }
});

module.exports = router;