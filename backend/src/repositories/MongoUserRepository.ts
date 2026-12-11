import mongoose from 'mongoose';
import { ConflictError } from '../errors/AppError';
import { UserDocument, UserModel } from '../models/User';
import { CreateUserData, IUserRepository, UserEntity } from './interfaces/IUserRepository';

function toEntity(doc: UserDocument): UserEntity {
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

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: unknown }).code === 11000
  );
}

/**
 * Mongoose-backed repository for user persistence.
 */
export class MongoUserRepository implements IUserRepository {
  async create(data: CreateUserData): Promise<UserEntity> {
    try {
      const created = await UserModel.create({
        name: data.name,
        email: data.email.trim().toLowerCase(),
        passwordHash: data.passwordHash,
        role: data.role ?? 'user',
      });
      return toEntity(created);
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConflictError(
          'EMAIL_ALREADY_EXISTS',
          'An account with this email already exists',
        );
      }
      throw err;
    }
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    const doc = await UserModel.findOne({ email: email.trim().toLowerCase() }).exec();
    return doc ? toEntity(doc) : null;
  }

  async findById(id: string): Promise<UserEntity | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return null;
    }
    const doc = await UserModel.findById(id).exec();
    return doc ? toEntity(doc) : null;
  }
}
