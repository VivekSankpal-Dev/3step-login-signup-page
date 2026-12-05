import {
  Injectable,
  ConflictException,
  BadRequestException,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';

import { SignupDto } from './dto/signup.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

import { DocumentType } from '@prisma/client';

import * as bcrypt from 'bcrypt';
import * as nodemailer from 'nodemailer';

import { randomInt, randomUUID } from 'crypto';

import { mkdir, writeFile, unlink } from 'fs/promises';

import { join } from 'path';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  // =========================
  // EMAIL TRANSPORTER
  // =========================

  private createTransporter() {
    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.replace(/\s/g, '');
    const smtpFrom = process.env.SMTP_FROM?.trim() || smtpUser;

    if (!smtpUser || !smtpPass || !smtpFrom) {
      throw new InternalServerErrorException(
        'SMTP credentials are missing. Please check backend .env file.',
      );
    }

    return {
      transporter: nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      }),
      smtpFrom,
    };
  }

  // =========================
  // SEND OTP EMAIL
  // =========================

  private escapeHtml(value: string) {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private async sendOtpEmail(email: string, fullName: string, otp: string) {
    const { transporter, smtpFrom } = this.createTransporter();
    const safeFullName = this.escapeHtml(fullName);
    const safeOtp = this.escapeHtml(otp);

    try {
      await transporter.sendMail({
        from: smtpFrom,
        to: email,
        subject: 'Your TaskFlow verification code',
        html: `
          <!doctype html>
          <html lang="en">
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1">
              <title>TaskFlow Verification Code</title>
            </head>
            <body style="margin:0; padding:0; background-color:#f4f7fb; font-family:Arial, Helvetica, sans-serif;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%; background-color:#f4f7fb;">
                <tr>
                  <td align="center" style="padding:32px 16px;">
                    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%; max-width:600px; background-color:#ffffff; border-radius:16px; overflow:hidden; box-shadow:0 8px 30px rgba(15,23,42,0.08);">
                      <tr>
                        <td style="padding:28px 36px; background:linear-gradient(135deg,#4f46e5,#6366f1);">
                          <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                            <tr>
                              <td style="width:40px; height:40px; background-color:#ffffff; border-radius:10px; text-align:center; vertical-align:middle; color:#4f46e5; font-size:20px; font-weight:700;">T</td>
                              <td style="padding-left:12px; color:#ffffff; font-size:22px; font-weight:700;">TaskFlow</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:36px 36px 24px;">
                          <p style="margin:0 0 12px; color:#0f172a; font-size:18px; line-height:28px;">
                            Hello ${safeFullName},
                          </p>
                          <h1 style="margin:0 0 12px; color:#0f172a; font-size:26px; line-height:34px; font-weight:700;">
                            Verify your TaskFlow account
                          </h1>
                          <p style="margin:0; color:#64748b; font-size:16px; line-height:26px;">
                            Use the following 6-digit verification code to complete your sign-in process:
                          </p>
                        </td>
                      </tr>
                      <tr>
                        <td align="center" style="padding:8px 36px 28px;">
                          <div style="box-sizing:border-box; width:100%; padding:22px 16px; background-color:#eef2ff; border:1px solid #c7d2fe; border-radius:12px;">
                            <span style="display:block; color:#4f46e5; font-size:36px; line-height:44px; letter-spacing:10px; font-weight:800; font-family:'Courier New', monospace;">
                              ${safeOtp}
                            </span>
                          </div>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:0 36px 28px;">
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-radius:10px; background-color:#fff7ed; border-left:4px solid #f97316;">
                            <tr>
                              <td style="padding:14px 16px; color:#9a3412; font-size:14px; line-height:22px;">
                                <strong>Expires in 5 minutes.</strong> For your security, this code can only be used once.
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:0 36px 36px;">
                          <p style="margin:0; color:#475569; font-size:14px; line-height:22px;">
                            <strong style="color:#0f172a;">Security reminder:</strong> Never share this code with anyone. TaskFlow employees or support staff will never ask you for your OTP.
                          </p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:24px 36px; background-color:#f8fafc; border-top:1px solid #e2e8f0; text-align:center;">
                          <p style="margin:0 0 6px; color:#64748b; font-size:13px; line-height:20px;">
                            &copy; 2026 TaskFlow. All rights reserved.
                          </p>
                          <p style="margin:0; color:#94a3b8; font-size:12px; line-height:18px;">
                            This is an automated security email. Please do not reply.
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
          </html>
        `,
      });
    } catch (error) {
      console.error('Email sending failed:', error);

      throw new InternalServerErrorException(
        'OTP email could not be sent. Please check SMTP configuration.',
      );
    }
  }

  // =========================
  // REGISTER
  // =========================

  async register(dto: SignupDto) {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    const email = dto.email.toLowerCase().trim();

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        email,
        mobile: dto.mobile,
        address: dto.address.trim(),
        dateOfBirth: new Date(dto.dateOfBirth),
        gender: dto.gender,
        password: hashedPassword,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        isVerified: true,
      },
    });

    // Short-lived token for pre-verification document uploads.
    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      throw new InternalServerErrorException(
        'JWT_SECRET is missing in backend environment.',
      );
    }

    const registrationToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        registration: true,
      },
      {
        secret: jwtSecret,
        expiresIn: '30m',
      },
    );

    return {
      message: 'Account details saved. Upload your documents to continue.',
      user,
      registrationToken,
      tokenType: 'Bearer',
      expiresIn: '30m',
    };
  }

  // =========================
  // SEND OTP FOR REGISTRATION
  // =========================

  async sendOtpForRegistration(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { documents: true },
    });

    if (!user || user.isVerified) {
      throw new BadRequestException(
        'Registration is not available for this account',
      );
    }

    // Correctly typed Prisma enum values.
    const requiredTypes: DocumentType[] = [
      DocumentType.PROFILE_IMAGE,
      DocumentType.IDENTITY_PROOF,
      DocumentType.ADDRESS_PROOF,
    ];

    const uploadedTypes = new Set<DocumentType>(
      user.documents.map((document) => document.type),
    );

    const missing = requiredTypes.filter((type) => !uploadedTypes.has(type));

    if (missing.length > 0) {
      throw new BadRequestException(
        `Please upload all required documents: ${missing.join(', ')}`,
      );
    }

    const otp = randomInt(100000, 1000000).toString();

    const codeHash = await bcrypt.hash(otp, 10);

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await this.prisma.otp.upsert({
      where: { userId: user.id },
      update: {
        codeHash,
        expiresAt,
        attempts: 0,
      },
      create: {
        userId: user.id,
        codeHash,
        expiresAt,
      },
    });

    await this.sendOtpEmail(user.email, user.fullName, otp);

    return {
      message: 'A 6-digit OTP has been sent to your email.',
    };
  }

  // =========================
  // VERIFY OTP
  // =========================

  async verifyOtp(dto: VerifyOtpDto) {
    const email = dto.email.toLowerCase().trim();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (user.isVerified) {
      throw new BadRequestException('Email is already verified');
    }

    const otpRecord = await this.prisma.otp.findUnique({
      where: { userId: user.id },
    });

    if (!otpRecord) {
      throw new BadRequestException('OTP not found. Please request a new OTP.');
    }

    if (otpRecord.attempts >= 5) {
      throw new BadRequestException(
        'Maximum OTP attempts exceeded. Please request a new OTP.',
      );
    }

    if (otpRecord.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException(
        'OTP has expired. Please request a new OTP.',
      );
    }

    const isOtpValid = await bcrypt.compare(dto.otp, otpRecord.codeHash);

    if (!isOtpValid) {
      const updatedAttempts = otpRecord.attempts + 1;

      await this.prisma.otp.update({
        where: { userId: user.id },
        data: {
          attempts: { increment: 1 },
        },
      });

      throw new BadRequestException(
        updatedAttempts >= 5
          ? 'Maximum OTP attempts exceeded. Please request a new OTP.'
          : `Invalid OTP. ${5 - updatedAttempts} attempts remaining.`,
      );
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { isVerified: true },
      }),

      this.prisma.otp.delete({
        where: { userId: user.id },
      }),
    ]);

    return {
      message: 'Email verified successfully. Your account is now active.',
      isVerified: true,
    };
  }

  // =========================
  // RESEND OTP
  // =========================

  async resendOtp(emailInput: string) {
    const email = emailInput.toLowerCase().trim();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (user.isVerified) {
      throw new BadRequestException('Email is already verified');
    }

    const otp = randomInt(100000, 1000000).toString();

    const codeHash = await bcrypt.hash(otp, 10);

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await this.prisma.otp.upsert({
      where: { userId: user.id },
      update: {
        codeHash,
        expiresAt,
        attempts: 0,
      },
      create: {
        userId: user.id,
        codeHash,
        expiresAt,
        attempts: 0,
      },
    });

    await this.sendOtpEmail(user.email, user.fullName, otp);

    return {
      message: 'A new OTP has been sent to your email.',
    };
  }

  // =========================
  // LOGIN
  // =========================

  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase().trim();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isVerified) {
      throw new UnauthorizedException(
        'Please verify your email before logging in',
      );
    }

    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      throw new InternalServerErrorException(
        'JWT_SECRET is missing in backend .env file',
      );
    }

    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
      },
      {
        secret: jwtSecret,
        expiresIn: '15m',
      },
    );

    return {
      message: 'Login successful',
      accessToken,
      tokenType: 'Bearer',
      expiresIn: '15m',
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        mobile: user.mobile,
        address: user.address,
        dateOfBirth: user.dateOfBirth,
        gender: user.gender,
        bio: user.bio,
        isVerified: user.isVerified,
      },
    };
  }

  // =========================
  // GET PROTECTED PROFILE
  // =========================

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        address: true,
        dateOfBirth: true,
        gender: true,
        bio: true,
        isVerified: true,
        createdAt: true,

        documents: {
          select: {
            id: true,
            type: true,
            fileName: true,
            mimeType: true,
            fileSize: true,
            createdAt: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return {
      message: 'Profile fetched successfully',
      user,
    };
  }

  // =========================
  // UPDATE PROFILE
  // =========================

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!existingUser) {
      throw new UnauthorizedException('User not found');
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        bio: dto.bio,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        address: true,
        dateOfBirth: true,
        gender: true,
        bio: true,
        isVerified: true,
        createdAt: true,
      },
    });

    return {
      message: 'Profile updated successfully',
      user,
    };
  }

  // =========================
  // UPLOAD DOCUMENT
  // =========================

  async uploadDocument(
    userId: string,
    file: Express.Multer.File,
    type: DocumentType,
  ) {
    if (!file) {
      throw new BadRequestException('Please upload a file');
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];

    if (!allowedTypes.includes(file.mimetype)) {
      throw new BadRequestException('Only JPG, PNG and PDF files are allowed');
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException('File size must not exceed 5 MB');
    }

    if (
      type === DocumentType.PROFILE_IMAGE &&
      !['image/jpeg', 'image/png'].includes(file.mimetype)
    ) {
      throw new BadRequestException('Profile image must be JPG or PNG');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    if (!Object.values(DocumentType).includes(type)) {
      throw new BadRequestException('Invalid document type');
    }

    const folder =
      type === DocumentType.PROFILE_IMAGE ? 'profiles' : 'documents';

    const uploadDirectory = join(process.cwd(), 'uploads', folder);

    await mkdir(uploadDirectory, { recursive: true });

    const extension =
      file.mimetype === 'image/jpeg'
        ? '.jpg'
        : file.mimetype === 'image/png'
          ? '.png'
          : '.pdf';

    const fileName = `${randomUUID()}${extension}`;

    const fullPath = join(uploadDirectory, fileName);

    await writeFile(fullPath, file.buffer);

    try {
      const document = await this.prisma.document.create({
        data: {
          userId,
          type,
          fileName,
          filePath: join('uploads', folder, fileName),
          mimeType: file.mimetype,
          fileSize: file.size,
        },
        select: {
          id: true,
          type: true,
          fileName: true,
          mimeType: true,
          fileSize: true,
          createdAt: true,
        },
      });

      return {
        message: 'File uploaded successfully',
        document,
      };
    } catch (error) {
      await unlink(fullPath);
      throw error;
    }
  }

  // =========================
  // DASHBOARD UPLOAD / REPLACE DOCUMENT
  // =========================

  async replaceDocument(
    userId: string,
    file: Express.Multer.File,
    type: DocumentType,
  ) {
    if (!file) {
      throw new BadRequestException('Please upload a file');
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];

    if (!allowedTypes.includes(file.mimetype)) {
      throw new BadRequestException('Only JPG, PNG and PDF files are allowed');
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException('File size must not exceed 5 MB');
    }

    if (
      type === DocumentType.PROFILE_IMAGE &&
      !['image/jpeg', 'image/png'].includes(file.mimetype)
    ) {
      throw new BadRequestException('Profile image must be JPG or PNG');
    }

    if (!Object.values(DocumentType).includes(type)) {
      throw new BadRequestException('Invalid document type');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const existingDocument = await this.prisma.document.findFirst({
      where: {
        userId,
        type,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const folder =
      type === DocumentType.PROFILE_IMAGE ? 'profiles' : 'documents';

    const uploadDirectory = join(process.cwd(), 'uploads', folder);

    await mkdir(uploadDirectory, { recursive: true });

    const extension =
      file.mimetype === 'image/jpeg'
        ? '.jpg'
        : file.mimetype === 'image/png'
          ? '.png'
          : '.pdf';

    const fileName = `${randomUUID()}${extension}`;
    const fullPath = join(uploadDirectory, fileName);
    const relativePath = join('uploads', folder, fileName);

    await writeFile(fullPath, file.buffer);

    try {
      const document = existingDocument
        ? await this.prisma.document.update({
            where: { id: existingDocument.id },
            data: {
              fileName,
              filePath: relativePath,
              mimeType: file.mimetype,
              fileSize: file.size,
              createdAt: new Date(),
            },
            select: {
              id: true,
              type: true,
              fileName: true,
              mimeType: true,
              fileSize: true,
              createdAt: true,
            },
          })
        : await this.prisma.document.create({
            data: {
              userId,
              type,
              fileName,
              filePath: relativePath,
              mimeType: file.mimetype,
              fileSize: file.size,
            },
            select: {
              id: true,
              type: true,
              fileName: true,
              mimeType: true,
              fileSize: true,
              createdAt: true,
            },
          });

      if (existingDocument) {
        const oldPath = join(process.cwd(), existingDocument.filePath);

        try {
          await unlink(oldPath);
        } catch (error: any) {
          if (error.code !== 'ENOENT') {
            console.error('Old file deletion failed:', error);
          }
        }
      }

      return {
        message: existingDocument
          ? 'Document replaced successfully'
          : 'Document uploaded successfully',
        document,
      };
    } catch (error) {
      try {
        await unlink(fullPath);
      } catch (cleanupError) {
        console.error('New file cleanup failed:', cleanupError);
      }

      throw error;
    }
  }

  // =========================
  // DELETE DOCUMENT
  // =========================

  async deleteDocument(userId: string, documentId: string) {
    const document = await this.prisma.document.findFirst({
      where: {
        id: documentId,
        userId,
      },
    });

    if (!document) {
      throw new BadRequestException('Document not found');
    }

    await this.prisma.document.delete({
      where: { id: document.id },
    });

    const fullPath = join(process.cwd(), document.filePath);

    try {
      await unlink(fullPath);
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        console.error('File deletion failed:', error);
      }
    }

    return {
      message: 'Document deleted successfully',
    };
  }
}
