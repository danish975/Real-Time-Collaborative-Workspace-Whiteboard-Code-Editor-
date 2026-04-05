import { Router } from 'express';
import { WorkspaceController } from '../controllers/workspaceController';
import { VersionController } from '../controllers/versionController';
import { authenticate } from '../middleware/auth';
import { requireRole, requireMember } from '../middleware/rbac';

const router = Router();

// All workspace routes require authentication
router.use(authenticate);

// Workspace CRUD
router.post('/', WorkspaceController.create);
router.get('/', WorkspaceController.list);
router.get('/:id', requireMember(), WorkspaceController.getById);
router.put('/:id', requireRole('owner', 'editor'), WorkspaceController.update);
router.delete('/:id', requireRole('owner'), WorkspaceController.remove);

// Invite & Join
router.post('/join', WorkspaceController.join);
router.get('/:id/invite', requireRole('owner', 'editor'), WorkspaceController.getInviteCode);

// Members
router.get('/:id/members', requireMember(), WorkspaceController.getMembers);
router.put('/:id/members/:userId', requireRole('owner'), WorkspaceController.updateMemberRole);
router.delete('/:id/members/:userId', requireRole('owner'), WorkspaceController.removeMember);

// Versions
router.get('/:id/versions', requireMember(), VersionController.list);
router.get('/:id/versions/:versionId', requireMember(), VersionController.getById);
router.post('/:id/versions', requireRole('owner', 'editor'), VersionController.createSnapshot);
router.post('/:id/versions/:versionId/rollback', requireRole('owner'), VersionController.rollback);

export default router;
