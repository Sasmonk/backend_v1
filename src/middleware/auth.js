import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const getSecret = () => {
  const secret = process.env.JWT_SECRET || 'development-secret';
  if (!process.env.JWT_SECRET) {
    console.warn('JWT_SECRET not configured. Using fallback "development-secret". Set JWT_SECRET in production.');
  }
  return secret;
};

export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const [, token] = authHeader.split(' ');

    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const payload = jwt.verify(token, getSecret());
    req.user = {
      id: payload.sub,
      role: payload.role,
    };

    next();
  } catch (error) {
    console.error('Auth middleware error:', error.message);
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }
};

export const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    next();
  };
};
