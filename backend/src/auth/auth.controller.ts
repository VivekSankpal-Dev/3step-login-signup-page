import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

import { AuthService } from './auth.service.js';

import { SignupDto } from './dto/signup.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { ResendOtpDto } from './dto/resend-otp.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { UploadDocumentDto } from './dto/upload-document.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RegistrationGuard } from './guards/registration.guard.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // =========================
  // USER REGISTRATION
  // =========================
  @Post('register')
  register(@Body() dto: SignupDto) {
    return this.authService.register(dto);
  }

  // Send OTP only after all three required documents are uploaded.
  @Post('send-otp')
  @UseGuards(RegistrationGuard)
  sendOtp(@Req() req: any) {
    return this.authService.sendOtpForRegistration(req.user.userId);
  }

  // =========================
  // VERIFY EMAIL OTP
  // =========================
  @Post('verify-otp')
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  // =========================
  // RESEND OTP
  // =========================
  @Post('resend-otp')
  resendOtp(@Body() dto: ResendOtpDto) {
    return this.authService.resendOtp(dto.email);
  }

  // =========================
  // USER LOGIN
  // =========================
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // =========================
  // GET PROTECTED PROFILE
  // =========================
  @Get('profile')
  @UseGuards(JwtAuthGuard)
  getProfile(@Req() req: any) {
    return this.authService.getProfile(req.user.userId);
  }
    // =========================
  // SAVE BIO DURING REGISTRATION
  // =========================
  @Patch('registration/bio')
  @UseGuards(RegistrationGuard)
  updateRegistrationBio(@Body() dto: UpdateProfileDto, @Req() req: any) {
    return this.authService.updateProfile(req.user.userId, dto);
  }

  // =========================
  // UPDATE PROFILE
  // =========================
  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  updateProfile(@Body() dto: UpdateProfileDto, @Req() req: any) {
    return this.authService.updateProfile(req.user.userId, dto);
  }

  // =========================
  // UPLOAD DOCUMENT
  // =========================
  @Post('documents')
  @UseGuards(RegistrationGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
      fileFilter: (req, file, callback) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];

        if (!allowedTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException('Only JPG, PNG and PDF files are allowed'),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  uploadDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadDocumentDto,
    @Req() req: any,
  ) {
    if (!file) {
      throw new BadRequestException('Please upload a file');
    }

    return this.authService.uploadDocument(req.user.userId, file, dto.type);
  }

  // =========================
  // DASHBOARD UPLOAD / REPLACE DOCUMENT
  // =========================
  @Post('dashboard/documents')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
      fileFilter: (req, file, callback) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];

        if (!allowedTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException('Only JPG, PNG and PDF files are allowed'),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  uploadDashboardDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadDocumentDto,
    @Req() req: any,
  ) {
    if (!file) {
      throw new BadRequestException('Please upload a file');
    }

    return this.authService.replaceDocument(req.user.userId, file, dto.type);
  }

  // =========================
  // DELETE DOCUMENT
  // =========================
  @Delete('documents/:id')
  @UseGuards(JwtAuthGuard)
  deleteDocument(@Param('id') id: string, @Req() req: any) {
    return this.authService.deleteDocument(req.user.userId, id);
  }
}
