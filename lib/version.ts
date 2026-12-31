import 'server-only';

/** Which version of the app the server is running. Vercel sets this. Empty means unknown, which turns updating off. */
export const version = () => process.env.VERCEL_GIT_COMMIT_SHA ?? '';
