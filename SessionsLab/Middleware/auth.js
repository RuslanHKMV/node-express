function requireVip(req, res, next) {
    if (!req.session || !req.session.user) {
        return res.status(401).json({
            success: false,
            message: 'Unauthorized: please log in first'
        });
    }

    if (req.session.user.role !== 'vip') {
        return res.status(403).json({
            success: false,
            message: 'Forbidden: VIP access only'
        });
    }

    next();
}

module.exports = { requireVip };