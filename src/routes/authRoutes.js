import express from 'express';
import { signup, login, getProfile } from '../controllers/authController.js';
import { validateAuthSignup, validateAuthLogin } from '../middleware/validation.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.post('/signup', validateAuthSignup, signup);
router.post('/login', validateAuthLogin, login);
router.get('/me', authenticate, getProfile);

export default router;
