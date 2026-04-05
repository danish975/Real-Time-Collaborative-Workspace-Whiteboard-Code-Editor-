import mongoose, { Document, Schema } from 'mongoose';
import { nanoid } from 'nanoid';

export interface IWorkspaceDocument extends Document {
  name: string;
  description?: string;
  ownerId: mongoose.Types.ObjectId;
  members: {
    userId: mongoose.Types.ObjectId;
    role: 'owner' | 'editor' | 'viewer';
    joinedAt: Date;
  }[];
  inviteCode: string;
  settings: {
    language: string;
    theme: string;
    autoSaveInterval: number;
  };
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const workspaceSchema = new Schema<IWorkspaceDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      maxlength: 1000,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    members: [
      {
        userId: {
          type: Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        role: {
          type: String,
          enum: ['owner', 'editor', 'viewer'],
          default: 'editor',
        },
        joinedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    inviteCode: {
      type: String,
      unique: true,
      default: () => nanoid(12),
    },
    settings: {
      language: { type: String, default: 'javascript' },
      theme: { type: String, default: 'vs-dark' },
      autoSaveInterval: { type: Number, default: 5 },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index for fast member lookups
workspaceSchema.index({ 'members.userId': 1 });

export const Workspace = mongoose.model<IWorkspaceDocument>('Workspace', workspaceSchema);
