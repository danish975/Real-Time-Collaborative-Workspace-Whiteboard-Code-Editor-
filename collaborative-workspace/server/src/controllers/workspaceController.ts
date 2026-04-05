import { Response } from 'express';
import { z } from 'zod';
import { Workspace } from '../models/Workspace';
import { User } from '../models/User';
import { AuthRequest } from '../middleware/auth';

const createSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  settings: z.object({
    language: z.string().optional(),
    theme: z.string().optional(),
    autoSaveInterval: z.number().min(1).max(60).optional(),
  }).optional(),
});

export class WorkspaceController {
  static async create(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { name, description } = createSchema.parse(req.body);
      const workspace = new Workspace({
        name,
        description,
        ownerId: req.userId,
        members: [{ userId: req.userId, role: 'owner', joinedAt: new Date() }],
      });
      await workspace.save();
      res.status(201).json(workspace);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      console.error('Create workspace error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async list(req: AuthRequest, res: Response): Promise<void> {
    try {
      const workspaces = await Workspace.find({
        'members.userId': req.userId,
        isActive: true,
      })
        .populate('ownerId', 'name email avatar')
        .sort({ updatedAt: -1 });

      res.json(workspaces);
    } catch (error) {
      console.error('List workspaces error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async getById(req: AuthRequest, res: Response): Promise<void> {
    try {
      const workspace = await Workspace.findById(req.params.id)
        .populate('ownerId', 'name email avatar')
        .populate('members.userId', 'name email avatar');

      if (!workspace) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }

      // Check membership
      const isMember = workspace.members.some(
        (m) => m.userId && (m.userId as any)._id?.toString() === req.userId || m.userId?.toString() === req.userId
      );
      if (!isMember) {
        res.status(403).json({ error: 'Not a member of this workspace' });
        return;
      }

      res.json(workspace);
    } catch (error) {
      console.error('Get workspace error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async update(req: AuthRequest, res: Response): Promise<void> {
    try {
      const updates = updateSchema.parse(req.body);
      const workspace = await Workspace.findById(req.params.id);
      if (!workspace) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }

      if (updates.name) workspace.name = updates.name;
      if (updates.description !== undefined) workspace.description = updates.description;
      if (updates.settings) {
        workspace.settings = { ...workspace.settings, ...updates.settings } as any;
      }

      await workspace.save();
      res.json(workspace);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
        return;
      }
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async remove(req: AuthRequest, res: Response): Promise<void> {
    try {
      const workspace = await Workspace.findById(req.params.id);
      if (!workspace) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }
      if (workspace.ownerId.toString() !== req.userId) {
        res.status(403).json({ error: 'Only the owner can delete a workspace' });
        return;
      }
      workspace.isActive = false;
      await workspace.save();
      res.json({ message: 'Workspace deleted' });
    } catch (error) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async join(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { inviteCode } = req.body;
      if (!inviteCode) {
        res.status(400).json({ error: 'Invite code required' });
        return;
      }

      const workspace = await Workspace.findOne({ inviteCode, isActive: true });
      if (!workspace) {
        res.status(404).json({ error: 'Invalid invite code' });
        return;
      }

      const alreadyMember = workspace.members.some(
        (m) => m.userId.toString() === req.userId
      );
      if (alreadyMember) {
        res.json(workspace);
        return;
      }

      workspace.members.push({
        userId: req.userId as any,
        role: 'editor',
        joinedAt: new Date(),
      });
      await workspace.save();
      res.json(workspace);
    } catch (error) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async getInviteCode(req: AuthRequest, res: Response): Promise<void> {
    try {
      const workspace = await Workspace.findById(req.params.id);
      if (!workspace) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }
      res.json({ inviteCode: workspace.inviteCode });
    } catch (error) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async getMembers(req: AuthRequest, res: Response): Promise<void> {
    try {
      const workspace = await Workspace.findById(req.params.id)
        .populate('members.userId', 'name email avatar');
      if (!workspace) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }
      res.json(workspace.members);
    } catch (error) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async updateMemberRole(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { role } = req.body;
      if (!['editor', 'viewer'].includes(role)) {
        res.status(400).json({ error: 'Invalid role' });
        return;
      }

      const workspace = await Workspace.findById(req.params.id);
      if (!workspace) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }

      const member = workspace.members.find(
        (m) => m.userId.toString() === req.params.userId
      );
      if (!member) {
        res.status(404).json({ error: 'Member not found' });
        return;
      }
      if (member.role === 'owner') {
        res.status(403).json({ error: 'Cannot change owner role' });
        return;
      }

      member.role = role;
      await workspace.save();
      res.json({ message: 'Role updated', member });
    } catch (error) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async removeMember(req: AuthRequest, res: Response): Promise<void> {
    try {
      const workspace = await Workspace.findById(req.params.id);
      if (!workspace) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }

      const targetId = req.params.userId;
      if (targetId === workspace.ownerId.toString()) {
        res.status(403).json({ error: 'Cannot remove the workspace owner' });
        return;
      }

      workspace.members = workspace.members.filter(
        (m) => m.userId.toString() !== targetId
      );
      await workspace.save();
      res.json({ message: 'Member removed' });
    } catch (error) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}
