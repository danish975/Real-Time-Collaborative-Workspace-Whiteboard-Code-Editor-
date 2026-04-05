export interface IUser {
  _id: string;
  email: string;
  name: string;
  avatar?: string;
  provider: 'local' | 'google';
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthPayload {
  userId: string;
  email: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  name: string;
}

export interface AuthResponse {
  user: IUser;
  accessToken: string;
  refreshToken: string;
}

export interface GoogleAuthRequest {
  credential: string;
}
