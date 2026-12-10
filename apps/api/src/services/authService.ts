import prisma from '../utils/prisma';
import { hashPassword, comparePassword } from '../utils/password';
import { generateToken } from '../utils/jwt';
import { normalizeEmail } from '../utils/validation';
import { Role } from '@prisma/client';

export class AuthService {
  async register(name: string, email: string, password: string) {
    const normalizedEmail = normalizeEmail(email);
    const trimmedName = name.trim();

    const existing = await prisma.user.findUnique({ where: { Email: normalizedEmail } });
    if (existing) {
      throw new Error('EMAIL_EXISTS');
    }

    const hashedPassword = await hashPassword(password);
    const user = await prisma.user.create({
      data: { Name: trimmedName, Email: normalizedEmail, Password: hashedPassword, Role: Role.MAHASISWA },
    });

    const token = generateToken({ UserId: user.Id, Email: user.Email, Role: user.Role });
    return {
      Token: token,
      User: { Id: user.Id, Name: user.Name, Email: user.Email, Role: user.Role },
    };
  }

  async login(email: string, password: string) {
    const normalizedEmail = normalizeEmail(email);
    const user = await prisma.user.findUnique({ where: { Email: normalizedEmail } });
    if (!user) {
      throw new Error('INVALID_CREDENTIALS');
    }

    const valid = await comparePassword(password, user.Password);
    if (!valid) {
      throw new Error('INVALID_CREDENTIALS');
    }

    const token = generateToken({ UserId: user.Id, Email: user.Email, Role: user.Role });
    return {
      Token: token,
      User: { Id: user.Id, Name: user.Name, Email: user.Email, Role: user.Role },
    };
  }

  async getMe(userId: number) {
    const user = await prisma.user.findUnique({ where: { Id: userId } });
    if (!user) throw new Error('USER_NOT_FOUND');
    return { Id: user.Id, Name: user.Name, Email: user.Email, Role: user.Role };
  }
}
