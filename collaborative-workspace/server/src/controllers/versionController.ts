import { Response } from 'express';
import { Version } from '../models/Version';
import { YjsDocument } from '../models/YjsDocument';
import { AuthRequest } from '../middleware/auth';
import { getStorage } from '../services/storageService';

export class VersionController {
  static async list(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      const versions = await Version.find({ workspaceId: id })
        .populate('createdBy', 'name email avatar')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit);

      const total = await Version.countDocuments({ workspaceId: id });

      res.json({
        versions,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      });
    } catch (error) {
      console.error('List versions error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async getById(req: AuthRequest, res: Response): Promise<void> {
    try {
      const version = await Version.findById(req.params.versionId)
        .populate('createdBy', 'name email avatar');

      if (!version) {
        res.status(404).json({ error: 'Version not found' });
        return;
      }

      // If snapshot is stored in S3, fetch it
      let snapshot = version.snapshot;
      if (version.s3Key) {
        try {
          const storage = getStorage();
          snapshot = await storage.download(version.s3Key);
        } catch {
          // Fallback to inline snapshot if S3 fetch fails
        }
      }

      res.json({ ...version.toObject(), snapshot: snapshot.toString('base64') });
    } catch (error) {
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async createSnapshot(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const docName = `workspace-${id}`;

      // Get current Y.js document state
      const yjsDoc = await YjsDocument.findOne({ docName });
      if (!yjsDoc) {
        res.status(404).json({ error: 'No document state found' });
        return;
      }

      // Upload to storage if large
      let s3Key: string | undefined;
      const storage = getStorage();
      if (yjsDoc.updates.length > 100000) { // > 100KB
        s3Key = `snapshots/${id}/${Date.now()}.yjs`;
        await storage.upload(s3Key, yjsDoc.updates);
      }

      const version = new Version({
        workspaceId: id,
        type: 'full',
        snapshot: yjsDoc.updates,
        s3Key,
        createdBy: req.userId,
      });
      await version.save();

      res.status(201).json(version);
    } catch (error) {
      console.error('Create snapshot error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  static async rollback(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id, versionId } = req.params;
      const version = await Version.findById(versionId);

      if (!version || version.workspaceId.toString() !== id) {
        res.status(404).json({ error: 'Version not found' });
        return;
      }

      let snapshot = version.snapshot;
      if (version.s3Key) {
        const storage = getStorage();
        snapshot = await storage.download(version.s3Key);
      }

      // Replace Y.js document state
      const docName = `workspace-${id}`;
      await YjsDocument.findOneAndUpdate(
        { docName },
        { updates: snapshot },
        { upsert: true }
      );

      res.json({ message: 'Rolled back successfully', versionId });
    } catch (error) {
      console.error('Rollback error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}
