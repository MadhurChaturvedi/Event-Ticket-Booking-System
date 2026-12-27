'use strict';
var __importDefault =
  (this && this.__importDefault) ||
  function (mod) {
    return mod && mod.__esModule ? mod : { default: mod };
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.MongoUserRepository = void 0;
const mongoose_1 = __importDefault(require('mongoose'));
const AppError_1 = require('../errors/AppError');
const mongoErrors_1 = require('../infra/mongoErrors');
const User_1 = require('../models/User');
function toEntity(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash,
    role: doc.role,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}
/**
 * Mongoose-backed repository for user persistence.
 */
class MongoUserRepository {
  async create(data) {
    try {
      const created = await User_1.UserModel.create({
        name: data.name,
        email: data.email.trim().toLowerCase(),
        passwordHash: data.passwordHash,
        role: data.role ?? 'user',
      });
      return toEntity(created);
    } catch (err) {
      if ((0, mongoErrors_1.isDuplicateKeyError)(err)) {
        throw new AppError_1.ConflictError(
          'EMAIL_ALREADY_EXISTS',
          'An account with this email already exists',
        );
      }
      throw err;
    }
  }
  async findByEmail(email) {
    const doc = await User_1.UserModel.findOne({ email: email.trim().toLowerCase() }).exec();
    return doc ? toEntity(doc) : null;
  }
  async findById(id) {
    if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
      return null;
    }
    const doc = await User_1.UserModel.findById(id).exec();
    return doc ? toEntity(doc) : null;
  }
}
exports.MongoUserRepository = MongoUserRepository;
