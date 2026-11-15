import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
      index: true,
    },
    originalFilename: {
      type: String,
      required: true,
    },
    storedFilename: {
      type: String,
      required: true,
      unique: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    extractedTextPath: {
      type: String,
      default: null,
    },
    extractedTextPreview: {
      type: String,
      default: '',
    },
    fileSize: {
      type: Number,
      required: true,
    },
    sizeFormatted: {
      type: String,
      default: '',
    },
    pages: {
      type: Number,
      default: 1,
    },
    wordCount: {
      type: Number,
      default: 0,
    },
    mimeType: {
      type: String,
      default: 'application/pdf',
    },
    category: {
      type: String,
      default: 'Notice',
      index: true,
    },
    course: {
      type: String,
      default: 'GENERAL',
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department assignment is required'],
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Uploader reference is required'],
      index: true,
    },
    visibility: {
      type: String,
      enum: ['student', 'staff', 'admin', 'department', 'public'],
      default: 'student',
      index: true,
    },
    status: {
      type: String,
      enum: ['uploading', 'processing', 'ready', 'failed'],
      default: 'ready',
      index: true,
    },
    chunkCount: {
      type: Number,
      default: 0,
    },
    vectorIndexed: {
      type: Boolean,
      default: false,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
    legacyId: {
      type: String,
      default: null,
      sparse: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for departmental and access-controlled lookups
documentSchema.index({ department: 1, visibility: 1, isDeleted: 1 });
documentSchema.index({ visibility: 1, isDeleted: 1 });
documentSchema.index({ createdAt: -1 });

export const Document = mongoose.model('Document', documentSchema);
export default Document;

