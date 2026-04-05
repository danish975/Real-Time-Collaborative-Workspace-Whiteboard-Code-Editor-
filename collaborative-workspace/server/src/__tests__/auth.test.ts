import jwt from 'jsonwebtoken';

// Mock env before importing
jest.mock('../config/env', () => ({
  env: {
    JWT_SECRET: 'test-jwt-secret-12345',
    JWT_EXPIRES_IN: '15m',
    JWT_REFRESH_SECRET: 'test-refresh-secret-12345',
    JWT_REFRESH_EXPIRES_IN: '7d',
    GOOGLE_CLIENT_ID: undefined,
  },
}));

describe('Auth Service', () => {
  const { AuthService } = require('../services/authService');

  describe('generateAccessToken', () => {
    it('should generate a valid JWT access token', () => {
      const token = AuthService.generateAccessToken('user123', 'test@example.com');
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');

      const decoded = jwt.verify(token, 'test-jwt-secret-12345') as any;
      expect(decoded.userId).toBe('user123');
      expect(decoded.email).toBe('test@example.com');
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate a valid JWT refresh token', () => {
      const token = AuthService.generateRefreshToken('user123', 'test@example.com');
      expect(token).toBeDefined();

      const decoded = jwt.verify(token, 'test-refresh-secret-12345') as any;
      expect(decoded.userId).toBe('user123');
    });
  });

  describe('Token expiration', () => {
    it('access token should contain exp claim', () => {
      const token = AuthService.generateAccessToken('user123', 'test@example.com');
      const decoded = jwt.decode(token) as any;
      expect(decoded.exp).toBeDefined();
      expect(decoded.iat).toBeDefined();
    });
  });
});
