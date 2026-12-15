import { Router } from 'express';
import {
  signup,
  login,
  getMe,
  checkAccount,
  issueExternalCode,
  exchangeExternalCode,
  sendForgotPasswordOtp,
  verifyForgotPasswordOtp,
  resetPassword,
} from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.post('/signup', signup);
router.post('/login', login);
router.get('/me', authenticate, getMe);
router.post('/check-account', checkAccount);
router.post('/issue-external-code', authenticate, issueExternalCode);
router.post('/exchange-code', exchangeExternalCode);
router.post('/forgot-password/send-otp', sendForgotPasswordOtp);
router.post('/forgot-password/verify-otp', verifyForgotPasswordOtp);
router.post('/forgot-password/reset-password', resetPassword);

export const authRoutes = router;

