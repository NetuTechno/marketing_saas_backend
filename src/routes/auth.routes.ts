import { Router } from 'express';
import {
  signup,
  login,
  getMe,
  checkAccount,
  issueExternalCode,
  exchangeExternalCode,
} from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.post('/signup', signup);
router.post('/login', login);
router.get('/me', authenticate, getMe);
router.post('/check-account', checkAccount);
router.post('/issue-external-code', authenticate, issueExternalCode);
router.post('/exchange-code', exchangeExternalCode);

export const authRoutes = router;

