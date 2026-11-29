import { auth } from './firebase.ts';

async function getAuthHeaders(): Promise<HeadersInit> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('User not authenticated with Firebase');
  }
  const token = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
}

export const cloudSqlApi = {
  async syncUser() {
    const user = auth.currentUser;
    if (!user) return null;
    const headers = await getAuthHeaders();
    const res = await fetch('/api/auth/sync-user', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        displayName: user.displayName,
        photoUrl: user.photoURL,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to sync user with Cloud SQL');
    }
    return res.json();
  },

  async getSessions() {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/cloudsql/sessions', {
      method: 'GET',
      headers,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to fetch sessions from Cloud SQL');
    }
    const data = await res.json();
    return data.sessions || [];
  },

  async saveSession(session: { id: string; title?: string; model?: string; messages: any[]; [key: string]: any }) {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/cloudsql/sessions', {
      method: 'POST',
      headers,
      body: JSON.stringify({ session }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to save session to Cloud SQL');
    }
    return res.json();
  },

  async deleteSession(sessionId: string) {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/cloudsql/sessions/${sessionId}`, {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to delete session from Cloud SQL');
    }
    return res.json();
  },

  async syncAllSessions(localSessions: any[]) {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/cloudsql/sync', {
      method: 'POST',
      headers,
      body: JSON.stringify({ localSessions }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to sync sessions with Cloud SQL');
    }
    const data = await res.json();
    return data.sessions || [];
  }
};
