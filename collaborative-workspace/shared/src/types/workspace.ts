export type WorkspaceRole = 'owner' | 'editor' | 'viewer';

export interface WorkspaceMember {
  userId: string;
  userName: string;
  userAvatar?: string;
  role: WorkspaceRole;
  joinedAt: Date;
}

export interface WorkspaceSettings {
  language: string;
  theme: string;
  autoSaveInterval: number; // seconds
}

export interface IWorkspace {
  _id: string;
  name: string;
  description?: string;
  ownerId: string;
  members: WorkspaceMember[];
  inviteCode: string;
  settings: WorkspaceSettings;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateWorkspaceRequest {
  name: string;
  description?: string;
}

export interface UpdateWorkspaceRequest {
  name?: string;
  description?: string;
  settings?: Partial<WorkspaceSettings>;
}

export interface JoinWorkspaceRequest {
  inviteCode: string;
}

export interface UpdateMemberRoleRequest {
  role: WorkspaceRole;
}
