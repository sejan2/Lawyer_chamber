const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      message: `Access denied. This action requires role: ${roles.join(' or ')}`
    });
  }
  next();
};

module.exports = authorize;
