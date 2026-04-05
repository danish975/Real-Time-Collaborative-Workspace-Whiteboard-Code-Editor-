import mongoose, { Document, Schema } from 'mongoose';

export interface IVersionDocument extends Document {
  workspaceId: mongoose.Types.ObjectId;
  type: 'code' | 'whiteboard' | 'full';
  snapshot: Buffer;
  s3Key?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const versionSchema = new Schema<IVersionDocument>(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['code', 'whiteboard', 'full'],
      required: true,
    },
    snapshot: {
      type: Buffer,
      required: true,
    },
    s3Key: {
      type: String,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Limit version history retrieval and sort by newest first
versionSchema.index({ workspaceId: 1, createdAt: -1 });

export const Version = mongoose.model<IVersionDocument>('Version', versionSchema);
