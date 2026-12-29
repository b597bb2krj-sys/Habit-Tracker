import 'server-only';
import { EMPTY, parseState, type State } from './habits';

const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FILE = 'habits.json';

/** signin: must sign in again. scope: Drive box left unticked. unavailable: try later. */
export class DriveError extends Error {
  constructor(public code: 'signin' | 'scope' | 'unavailable', detail: string) {
    super(detail);
  }
}

async function accessToken(refreshToken: string) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    cache: 'no-store',
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.ok) return body.access_token as string;
  throw new DriveError(body.error === 'invalid_grant' ? 'signin' : 'unavailable', `Google token: ${res.status} ${body.error}`);
}

/** The signed-in person's habits file, in this app's hidden folder in their own Drive. */
export async function openDrive(refreshToken: string) {
  const token = await accessToken(refreshToken);

  async function call(url: string, init: RequestInit = {}) {
    const res = await fetch(url, { ...init, cache: 'no-store', headers: { ...init.headers, Authorization: `Bearer ${token}` } });
    if (res.ok) return res;
    const text = await res.text();
    if (res.status === 401) throw new DriveError('signin', 'Drive: 401');
    if (res.status === 403 && /insufficient(Permissions| authentication)|SCOPE_INSUFFICIENT/i.test(text)) throw new DriveError('scope', 'Drive: scope not granted');
    throw new DriveError('unavailable', `Drive: ${res.status} ${text.slice(0, 300)}`);
  }

  const query = new URLSearchParams({ spaces: 'appDataFolder', q: `name='${FILE}'`, orderBy: 'createdTime', fields: 'files(id)', pageSize: '1' });
  const { files } = (await (await call(`${API}?${query}`)).json()) as { files: { id: string }[] };
  const id = files[0]?.id;

  return {
    async read(): Promise<State> {
      return id ? parseState(await (await call(`${API}/${id}?alt=media`)).json()) : EMPTY;
    },
    async write(state: State) {
      const json = JSON.stringify(state);
      if (id) {
        await call(`${UPLOAD}/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: json });
        return;
      }
      const part = (body: string) => `--habits\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${body}\r\n`;
      await call(`${UPLOAD}?uploadType=multipart`, {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/related; boundary=habits' },
        body: part(JSON.stringify({ name: FILE, parents: ['appDataFolder'] })) + part(json) + '--habits--',
      });
    },
  };
}
