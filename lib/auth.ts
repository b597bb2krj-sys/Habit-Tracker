import 'server-only';
import type { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
      authorization: {
        params: {
          // drive.appdata reaches only this app's own hidden folder, never the person's files.
          scope: 'openid email profile https://www.googleapis.com/auth/drive.appdata',
          access_type: 'offline',
          prompt: 'consent', // Google only sends a refresh token when it asks for consent.
        },
      },
    }),
  ],
  session: { strategy: 'jwt', maxAge: 60 * 24 * 60 * 60 },
  pages: { signIn: '/', error: '/' },
  callbacks: {
    // The refresh token stays inside the encrypted, HTTP-only cookie. It is
    // deliberately not copied to the session, which the browser can read.
    jwt({ token, account }) {
      if (account?.refresh_token) token.refreshToken = account.refresh_token;
      return token;
    },
  },
};
