import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { successResponse, errorResponse } from '../utils/responseFormatter.js';

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET || 'development-secret';
  if (!process.env.JWT_SECRET) {
    console.warn('JWT_SECRET not configured. Using fallback "development-secret". Set JWT_SECRET in production.');
  }
  return secret;
};

const generateToken = (user) => {
  return jwt.sign(
    {
      sub: user._id,
      role: user.role,
    },
    getJwtSecret(),
    {
      expiresIn: '7d',
    }
  );
};

export const signup = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return errorResponse(res, 'Email already in use', 409);
    }

    const hashed = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password: hashed,
      role,
    });

    const token = generateToken(user);

    return successResponse(res, {
      user: user.toSafeObject(),
      token,
    }, 'Signup successful', 201);
  } catch (error) {
    console.error('Signup error:', error);
    return errorResponse(res, error.message, 500);
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return errorResponse(res, 'Invalid credentials', 401);
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      return errorResponse(res, 'Invalid credentials', 401);
    }

    const token = generateToken(user);

    return successResponse(res, {
      user: user.toSafeObject(),
      token,
    }, 'Login successful');
  } catch (error) {
    console.error('Login error:', error);
    return errorResponse(res, error.message, 500);
  }
};

export const getProfile = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return errorResponse(res, 'Unauthorized', 401);
    }

    const user = await User.findById(userId);
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    return successResponse(res, { user: user.toSafeObject() }, 'Profile fetched');
  } catch (error) {
    console.error('Profile error:', error);
    return errorResponse(res, error.message, 500);
  }
};
