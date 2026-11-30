import "express-session";

declare global {
  namespace Express {
    interface User {
      id: string;
      displayName: string;
      email?: string | null;
      emailVerified: boolean;
      avatarUrl?: string | null;
      createdAt?: Date;
      solvedProblems?: Array<{
        problemId: string;
        language: string;
        solvedAt: Date;
      }>;
    }
  }
}

declare module "express-session" {
  interface SessionData {
    oauthState?: string;
    oauthProvider?: "google" | "github";
  }
}

export {};
