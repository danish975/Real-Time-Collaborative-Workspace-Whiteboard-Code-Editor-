import { Router } from 'express';
import { CodeController } from '../controllers/codeController';
import { authenticate } from '../middleware/auth';
import { executionLimiter } from '../middleware/rateLimiter';

const router = Router();

router.use(authenticate);
router.post('/execute', executionLimiter, CodeController.execute);
router.get('/languages', CodeController.getLanguages);

export default router;
