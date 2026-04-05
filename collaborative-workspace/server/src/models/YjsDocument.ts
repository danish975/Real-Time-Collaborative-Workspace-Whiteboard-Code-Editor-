import mongoose, { Document, Schema } from 'mongoose';

export interface IYjsDocumentRecord extends Document {
  docName: string;
  updates: Buffer;
  updatedAt: Date;
}

const yjsDocumentSchema = new Schema<IYjsDocumentRecord>(
  {
    docName: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    updates: {
      type: Buffer,
      required: true,
    },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
  }
);

export const YjsDocument = mongoose.model<IYjsDocumentRecord>('YjsDocument', yjsDocumentSchema);
