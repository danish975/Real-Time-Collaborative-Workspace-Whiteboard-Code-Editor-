import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { User, IUserDocument } from '../models/User';
import { env } from '../config/env';

const googleClient = env.GOOGLE_CLIENT_ID
  ? new OAuth2Client(env.GOOGLE_CLIENT_ID)
  : null;

export class AuthService {
  static generateAccessToken(userId: string, email: string): string {
    return jwt.sign({ userId, email }, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN,
    });
  }

  static generateRefreshToken(userId: string, email: string): string {
    return jwt.sign({ userId, email }, env.JWT_REFRESH_SECRET, {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    });
  }

  static async signup(email: string, password: string, name: string) {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new Error('Email already registered');
    }

    const user = new User({ email, password, name, provider: 'local' });
    await user.save();

    const accessToken = this.generateAccessToken(user._id.toString(), user.email);
    const refreshToken = this.generateRefreshToken(user._id.toString(), user.email);

    // Store refresh token
    await User.findByIdAndUpdate(user._id, {
      $push: { refreshTokens: refreshToken },
    });

    return { user: user.toPublicJSON(), accessToken, refreshToken };
  }

  static async login(email: string, password: string) {
    const user = await User.findOne({ email }).select('+password');
    if (!user || user.provider !== 'local') {
      throw new Error('Invalid credentials');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new Error('Invalid credentials');
    }

    const accessToken = this.generateAccessToken(user._id.toString(), user.email);
    const refreshToken = this.generateRefreshToken(user._id.toString(), user.email);

    await User.findByIdAndUpdate(user._id, {
      $push: { refreshTokens: refreshToken },
    });

    return { user: user.toPublicJSON(), accessToken, refreshToken };
  }

  static async googleAuth(credential: string) {
    if (!googleClient) {
      throw new Error('Google OAuth not configured');
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      throw new Error('Invalid Google token');
    }

    let user = await User.findOne({ email: payload.email });

    if (!user) {
      user = new User({
        email: payload.email,
        name: payload.name || payload.email.split('@')[0],
        avatar: payload.picture,
        provider: 'google',
        googleId: payload.sub,
      });
      await user.save();
    } else if (user.provider !== 'google') {
      // Link Google to existing account
      user.googleId = payload.sub;
      user.avatar = user.avatar || payload.picture;
      await user.save();
    }

    const accessToken = this.generateAccessToken(user._id.toString(), user.email);
    const refreshToken = this.generateRefreshToken(user._id.toString(), user.email);

    await User.findByIdAndUpdate(user._id, {
      $push: { refreshTokens: refreshToken },
    });

    return { user: user.toPublicJSON(), accessToken, refreshToken };
  }

  static async refreshToken(token: string) {
    try {
      const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as {
        userId: string;
        email: string;
      };

      const user = await User.findById(decoded.userId).select('+refreshTokens');
      if (!user || !user.refreshTokens.includes(token)) {
        throw new Error('Invalid refresh token');
      }

      // Rotate refresh token
      const newAccessToken = this.generateAccessToken(user._id.toString(), user.email);
      const newRefreshToken = this.generateRefreshToken(user._id.toString(), user.email);

      await User.findByIdAndUpdate(user._id, {
        $pull: { refreshTokens: token },
        $push: { refreshTokens: newRefreshToken },
      });

      return { accessToken: newAccessToken, refreshToken: newRefreshToken };
    } catch (error) {
      throw new Error('Invalid refresh token');
    }
  }

  static async logout(userId: string, refreshToken: string) {
    await User.findByIdAndUpdate(userId, {
      $pull: { refreshTokens: refreshToken },
    });
  }
}
