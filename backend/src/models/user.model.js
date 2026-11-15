import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'User full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
      index: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false, // Never return in default queries
    },
    role: {
      type: String,
      enum: ['admin', 'staff', 'student'],
      default: 'student',
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    academicBranch: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    studentProfile: {
      academicBranch: {
        type: String,
        trim: true,
        default: null,
      },
      prn: {
        type: String,
        trim: true,
        uppercase: true,
        sparse: true,
        index: true,
        default: null,
      },
      rollNumber: {
        type: String,
        trim: true,
        uppercase: true,
        default: '',
      },
      academicYear: {
        type: String,
        enum: ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Alumni', 'N/A'],
        default: '1st Year',
      },
      division: {
        type: String,
        trim: true,
        uppercase: true,
        default: '',
      },
    },
    staffProfile: {
      designation: {
        type: String,
        trim: true,
        default: 'Department Staff',
      },
      employeeId: {
        type: String,
        trim: true,
        default: '',
      },
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
      index: true,
    },
    isApproved: {
      type: Boolean,
      default: false,
      index: true,
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    accountStatus: {
      type: String,
      enum: ['pending', 'active', 'approved', 'suspended', 'rejected'],
      default: 'pending',
      index: true,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    verificationType: {
      type: String,
      enum: ['none', 'manual_verified', 'official_verified'],
      default: 'none',
      index: true,
    },
    rejectionReason: {
      type: String,
      default: null,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      index: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

userSchema.index({ role: 1, isApproved: 1, isEmailVerified: 1 });
userSchema.index({ department: 1, role: 1 });
userSchema.index({ academicBranch: 1, role: 1 });

/**
 * Virtual: fullName alias for name
 */
userSchema.virtual('fullName')
  .get(function () {
    return this.name;
  })
  .set(function (val) {
    this.name = val;
  });

/**
 * Virtual: emailVerified alias for isEmailVerified
 */
userSchema.virtual('emailVerified')
  .get(function () {
    return this.isEmailVerified;
  })
  .set(function (val) {
    this.isEmailVerified = val;
  });

// approvalStatus is stored directly in schema with enum: ['pending', 'approved', 'rejected']
userSchema.index({ role: 1, approvalStatus: 1 });

/**
 * Compares candidate plain text password with stored bcrypt hash.
 * @param {string} candidatePassword
 * @returns {Promise<boolean>}
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash || !candidatePassword) return false;
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);
export default User;
