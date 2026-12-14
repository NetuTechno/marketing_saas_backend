import { Router } from 'express';
import { upload } from '../middleware/upload.middleware';
import {
  importOrders,
  importMatchedOrders,
} from '../controllers/import.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.post('/orders', authenticate, upload.array('files'), importOrders);
router.post('/matched-orders', authenticate, importMatchedOrders);

export const importRoutes = router;
