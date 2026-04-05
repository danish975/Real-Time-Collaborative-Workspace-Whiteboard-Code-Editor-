import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import { Workspace } from '../models/Workspace';

type WorkspaceRole = 'owner' | 'editor' | 'viewer';

/**
 * Check if user has required role in workspace.
 * Roles hierarchy: owner > editor > viewer
 */
export function requireRole(...allowedRoles: WorkspaceRole[]) {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const workspaceId = req.params.id || req.params.workspaceId;
      const userId = req.userId;

      if (!workspaceId || !userId) {
        res.status(400).json({ error: 'Missing workspace ID or user ID' });
        return;
      }

      const workspace = await Workspace.findById(workspaceId);
      if (!workspace) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }

      const member = workspace.members.find(
        (m) => m.userId.toString() === userId
      );

      if (!member) {
        res.status(403).json({ error: 'Not a member of this workspace' });
        return;
      }

      if (!allowedRoles.includes(member.role)) {
        res.status(403).json({ error: `Requires one of roles: ${allowedRoles.join(', ')}` });
        return;
      }

      // Attach workspace to request for downstream use
      (req as any).workspace = workspace;
      (req as any).memberRole = member.role;
      next();
    } catch (error) {
      res.status(500).json({ error: 'Server error' });
    }
  };
}

/**
 * Check if user is a member of the workspace (any role)
 */
export function requireMember() {
  return requireRole('owner', 'editor', 'viewer');
}
