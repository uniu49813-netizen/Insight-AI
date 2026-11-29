/**
 * Google Workspace API Client for Gmail, Google Drive, and Google Chat
 */

// --- GMAIL ---
export interface GmailMessageSummary {
  id: string;
  threadId: string;
  snippet?: string;
  subject?: string;
  from?: string;
  to?: string;
  date?: string;
  body?: string;
  unread?: boolean;
}

export async function fetchGmailMessages(token: string, q = '', maxResults = 15): Promise<GmailMessageSummary[]> {
  const url = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
  if (q) url.searchParams.set('q', q);
  url.searchParams.set('maxResults', maxResults.toString());

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Gmail API error: ${res.status}`);
  }

  const data = await res.json();
  if (!data.messages || !Array.isArray(data.messages)) {
    return [];
  }

  // Fetch details for each message
  const details = await Promise.all(
    data.messages.slice(0, maxResults).map(async (m: { id: string }) => {
      try {
        const msgRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=full`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!msgRes.ok) return null;
        const msgData = await msgRes.json();
        
        const headers = msgData.payload?.headers || [];
        const subject = headers.find((h: any) => h.name.toLowerCase() === 'subject')?.value || '(No Subject)';
        const from = headers.find((h: any) => h.name.toLowerCase() === 'from')?.value || 'Unknown Sender';
        const to = headers.find((h: any) => h.name.toLowerCase() === 'to')?.value || '';
        const date = headers.find((h: any) => h.name.toLowerCase() === 'date')?.value || '';
        const unread = (msgData.labelIds || []).includes('UNREAD');

        // Extract body text if available
        let body = msgData.snippet || '';
        if (msgData.payload?.parts) {
          const textPart = msgData.payload.parts.find((p: any) => p.mimeType === 'text/plain');
          if (textPart?.body?.data) {
            try {
              body = decodeURIComponent(escape(atob(textPart.body.data.replace(/-/g, '+').replace(/_/g, '/'))));
            } catch (e) {}
          }
        } else if (msgData.payload?.body?.data) {
          try {
            body = decodeURIComponent(escape(atob(msgData.payload.body.data.replace(/-/g, '+').replace(/_/g, '/'))));
          } catch (e) {}
        }

        return {
          id: msgData.id,
          threadId: msgData.threadId,
          snippet: msgData.snippet,
          subject,
          from,
          to,
          date,
          body,
          unread
        };
      } catch (e) {
        return null;
      }
    })
  );

  return details.filter(Boolean) as GmailMessageSummary[];
}

export async function sendGmailEmail(
  token: string,
  params: { to: string; subject: string; body: string }
): Promise<any> {
  const utf8Subject = `=?utf-8?B?${btoa(unescape(encodeURIComponent(params.subject)))}?=`;
  const emailLines = [
    `To: ${params.to}`,
    'Content-Type: text/plain; charset=utf-8',
    'MIME-Version: 1.0',
    `Subject: ${utf8Subject}`,
    '',
    params.body
  ];
  const rawEmail = emailLines.join('\r\n');
  const base64EncodedEmail = btoa(unescape(encodeURIComponent(rawEmail)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ raw: base64EncodedEmail })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to send email: ${res.status}`);
  }

  return res.json();
}

export async function trashGmailMessage(token: string, messageId: string): Promise<void> {
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/trash`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to trash email: ${res.status}`);
  }
}

// --- GOOGLE DRIVE ---
export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  iconLink?: string;
  thumbnailLink?: string;
}

export async function fetchDriveFiles(token: string, query = '', pageSize = 20): Promise<DriveFileItem[]> {
  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set('pageSize', pageSize.toString());
  url.searchParams.set('fields', 'files(id, name, mimeType, modifiedTime, size, webViewLink, iconLink, thumbnailLink)');
  url.searchParams.set('orderBy', 'modifiedTime desc');
  
  let qParts = ['trashed = false'];
  if (query.trim()) {
    qParts.push(`name contains '${query.replace(/'/g, "\\'")}'`);
  }
  url.searchParams.set('q', qParts.join(' and '));

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Drive API error: ${res.status}`);
  }

  const data = await res.json();
  return data.files || [];
}

export async function uploadDriveFile(
  token: string,
  file: File
): Promise<DriveFileItem> {
  const metadata = {
    name: file.name,
    mimeType: file.type || 'application/octet-stream'
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: form
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Upload failed: ${res.status}`);
  }

  return res.json();
}

export async function deleteDriveFile(token: string, fileId: string): Promise<void> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Delete failed: ${res.status}`);
  }
}

// --- GOOGLE CHAT ---
export interface ChatSpaceItem {
  name: string; // e.g. "spaces/AAA..."
  displayName?: string;
  type?: string;
  spaceType?: string;
}

export interface ChatMessageItem {
  name: string;
  text?: string;
  createTime?: string;
  sender?: {
    displayName?: string;
    avatarUrl?: string;
  };
}

export async function fetchChatSpaces(token: string): Promise<ChatSpaceItem[]> {
  const res = await fetch('https://chat.googleapis.com/v1/spaces', {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Chat API error: ${res.status}`);
  }

  const data = await res.json();
  return data.spaces || [];
}

export async function fetchChatMessages(token: string, spaceName: string): Promise<ChatMessageItem[]> {
  const res = await fetch(`https://chat.googleapis.com/v1/${spaceName}/messages?pageSize=25`, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Chat messages error: ${res.status}`);
  }

  const data = await res.json();
  return data.messages || [];
}

export async function sendChatMessage(token: string, spaceName: string, text: string): Promise<any> {
  const res = await fetch(`https://chat.googleapis.com/v1/${spaceName}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Send chat error: ${res.status}`);
  }

  return res.json();
}

// --- GOOGLE CALENDAR ---
export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  hangoutLink?: string;
  conferenceData?: any;
  htmlLink?: string;
  status?: string;
}

export async function fetchCalendarEvents(
  token: string,
  timeMin?: string,
  maxResults = 25
): Promise<CalendarEventItem[]> {
  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  url.searchParams.set('maxResults', maxResults.toString());
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  if (timeMin) {
    url.searchParams.set('timeMin', timeMin);
  } else {
    // Default to start of today
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    url.searchParams.set('timeMin', now.toISOString());
  }

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Calendar API error: ${res.status}`);
  }

  const data = await res.json();
  return data.items || [];
}

export async function createCalendarEvent(
  token: string,
  event: {
    summary: string;
    description?: string;
    location?: string;
    startDateTime: string;
    endDateTime: string;
    addMeet?: boolean;
  }
): Promise<CalendarEventItem> {
  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  if (event.addMeet) {
    url.searchParams.set('conferenceDataVersion', '1');
  }

  const body: any = {
    summary: event.summary,
    description: event.description,
    location: event.location,
    start: {
      dateTime: new Date(event.startDateTime).toISOString()
    },
    end: {
      dateTime: new Date(event.endDateTime).toISOString()
    }
  };

  if (event.addMeet) {
    body.conferenceData = {
      createRequest: {
        requestId: `meet-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' }
      }
    };
  }

  const res = await fetch(url.toString(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to create event: ${res.status}`);
  }

  return res.json();
}

export async function deleteCalendarEvent(token: string, eventId: string): Promise<void> {
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to delete calendar event: ${res.status}`);
  }
}

// --- GOOGLE MEET ---
export interface GoogleMeetSpace {
  name: string; // e.g. "spaces/xyz..."
  meetingUri?: string;
  meetingCode?: string;
  config?: any;
  activeConference?: any;
}

export async function createGoogleMeetSpace(token: string): Promise<GoogleMeetSpace> {
  // First attempt native Google Meet REST API v1
  try {
    const res = await fetch('https://meet.googleapis.com/v1/spaces', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        config: {
          accessType: 'OPEN'
        }
      })
    });

    if (res.ok) {
      return await res.json();
    }
  } catch (e) {
    console.warn('Meet API space creation fallback to Calendar conference');
  }

  // Robust fallback: Generate an instant Google Meet room via Calendar API conference
  const start = new Date();
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const calEvent = await createCalendarEvent(token, {
    summary: 'Instant Google Meet Session',
    description: 'Created via Google Workspace Suite',
    startDateTime: start.toISOString(),
    endDateTime: end.toISOString(),
    addMeet: true
  });

  const meetingUri = calEvent.hangoutLink || calEvent.conferenceData?.entryPoints?.find((ep: any) => ep.entryPointType === 'video')?.uri || 'https://meet.google.com/new';
  const meetingCode = meetingUri.split('/').pop() || '';

  return {
    name: calEvent.id,
    meetingUri,
    meetingCode
  };
}

// --- GOOGLE KEEP / NOTES ---
export interface KeepNoteItem {
  id: string;
  title: string;
  text: string;
  color?: string;
  pinned?: boolean;
  updatedAt: string;
}

// --- GOOGLE TASKS ---
export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  updated?: string;
  completed?: string;
}

export interface GoogleTaskList {
  id: string;
  title: string;
  updated?: string;
}

export async function fetchTaskLists(token: string): Promise<GoogleTaskList[]> {
  const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Tasks API error: ${res.status}`);
  }
  const data = await res.json();
  return data.items || [];
}

export async function fetchTasks(token: string, tasklistId = '@default', showCompleted = true): Promise<GoogleTaskItem[]> {
  const url = new URL(`https://tasks.googleapis.com/tasks/v1/lists/${tasklistId}/tasks`);
  url.searchParams.set('showCompleted', showCompleted ? 'true' : 'false');
  url.searchParams.set('showHidden', 'true');
  url.searchParams.set('maxResults', '100');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to fetch tasks: ${res.status}`);
  }
  const data = await res.json();
  return data.items || [];
}

export async function createGoogleTask(
  token: string,
  task: { title: string; notes?: string; due?: string },
  tasklistId = '@default'
): Promise<GoogleTaskItem> {
  const body: any = {
    title: task.title,
    notes: task.notes
  };
  if (task.due) {
    body.due = new Date(task.due).toISOString();
  }

  const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${tasklistId}/tasks`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to create task: ${res.status}`);
  }
  return res.json();
}

export async function updateGoogleTaskStatus(
  token: string,
  taskId: string,
  completed: boolean,
  tasklistId = '@default'
): Promise<GoogleTaskItem> {
  const body = {
    status: completed ? 'completed' : 'needsAction',
    completed: completed ? new Date().toISOString() : null
  };

  const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${tasklistId}/tasks/${taskId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to update task: ${res.status}`);
  }
  return res.json();
}

export async function deleteGoogleTask(
  token: string,
  taskId: string,
  tasklistId = '@default'
): Promise<void> {
  const res = await fetch(`https://tasks.googleapis.com/tasks/v1/lists/${tasklistId}/tasks/${taskId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to delete task: ${res.status}`);
  }
}

// --- GOOGLE DOCS ---
export interface GoogleDocItem {
  id: string;
  title: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
}

export interface GoogleDocDetail {
  documentId: string;
  title: string;
  body?: {
    content?: any[];
  };
}

export async function fetchGoogleDocsList(token: string, queryText = ''): Promise<GoogleDocItem[]> {
  const url = new URL('https://www.googleapis.com/drive/v3/files');
  let q = "mimeType = 'application/vnd.google-apps.document' and trashed = false";
  if (queryText.trim()) {
    q += ` and name contains '${queryText.replace(/'/g, "\\'")}'`;
  }
  url.searchParams.set('q', q);
  url.searchParams.set('fields', 'files(id, name, modifiedTime, webViewLink, iconLink)');
  url.searchParams.set('pageSize', '30');
  url.searchParams.set('orderBy', 'modifiedTime desc');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to fetch Google Docs: ${res.status}`);
  }
  const data = await res.json();
  return (data.files || []).map((f: any) => ({
    id: f.id,
    title: f.name,
    modifiedTime: f.modifiedTime,
    webViewLink: f.webViewLink,
    iconLink: f.iconLink
  }));
}

export async function fetchGoogleDocContent(token: string, documentId: string): Promise<{ title: string; text: string }> {
  const res = await fetch(`https://docs.googleapis.com/v1/documents/${documentId}`, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to read document: ${res.status}`);
  }

  const data: GoogleDocDetail = await res.json();
  let fullText = '';
  if (data.body?.content) {
    for (const elem of data.body.content) {
      if (elem.paragraph?.elements) {
        for (const p of elem.paragraph.elements) {
          if (p.textRun?.content) {
            fullText += p.textRun.content;
          }
        }
      }
    }
  }

  return {
    title: data.title,
    text: fullText
  };
}

export async function createGoogleDoc(token: string, title: string, initialContent?: string): Promise<{ documentId: string; title: string; webViewLink?: string }> {
  // Step 1: Create blank Doc via Docs API
  const res = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ title })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to create document: ${res.status}`);
  }

  const docData = await res.json();
  const documentId = docData.documentId;

  // Step 2: Insert initial content if provided
  if (initialContent && initialContent.trim()) {
    await fetch(`https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: initialContent
            }
          }
        ]
      })
    });
  }

  return {
    documentId,
    title: docData.title || title,
    webViewLink: `https://docs.google.com/document/d/${documentId}/edit`
  };
}

// --- GOOGLE CONTACTS (PEOPLE API) ---
export interface GoogleContactItem {
  resourceName: string;
  etag?: string;
  name?: string;
  givenName?: string;
  familyName?: string;
  email?: string;
  phone?: string;
  photoUrl?: string;
  jobTitle?: string;
  company?: string;
}

export async function fetchGoogleContacts(token: string, queryText = '', pageSize = 50): Promise<GoogleContactItem[]> {
  const url = new URL('https://people.googleapis.com/v1/people/me/connections');
  url.searchParams.set('personFields', 'names,emailAddresses,phoneNumbers,photos,organizations');
  url.searchParams.set('pageSize', pageSize.toString());
  url.searchParams.set('sortOrder', 'FIRST_NAME_ASCENDING');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    // If user has 0 connections or People API permissions fallback
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Google Contacts API error: ${res.status}`);
  }

  const data = await res.json();
  const connections = data.connections || [];

  const parsed: GoogleContactItem[] = connections.map((p: any) => {
    const primaryName = p.names?.[0];
    const primaryEmail = p.emailAddresses?.[0]?.value;
    const primaryPhone = p.phoneNumbers?.[0]?.value;
    const photoUrl = p.photos?.[0]?.url;
    const primaryOrg = p.organizations?.[0];

    return {
      resourceName: p.resourceName,
      etag: p.etag,
      name: primaryName?.displayName || 'Unnamed Contact',
      givenName: primaryName?.givenName,
      familyName: primaryName?.familyName,
      email: primaryEmail,
      phone: primaryPhone,
      photoUrl,
      jobTitle: primaryOrg?.title,
      company: primaryOrg?.name
    };
  });

  if (queryText.trim()) {
    const q = queryText.toLowerCase();
    return parsed.filter(
      c =>
        c.name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.company?.toLowerCase().includes(q)
    );
  }

  return parsed;
}

export async function createGoogleContact(
  token: string,
  contact: {
    givenName: string;
    familyName?: string;
    email?: string;
    phone?: string;
    jobTitle?: string;
    company?: string;
  }
): Promise<GoogleContactItem> {
  const body: any = {
    names: [
      {
        givenName: contact.givenName,
        familyName: contact.familyName || ''
      }
    ]
  };

  if (contact.email) {
    body.emailAddresses = [{ value: contact.email, type: 'work' }];
  }
  if (contact.phone) {
    body.phoneNumbers = [{ value: contact.phone, type: 'mobile' }];
  }
  if (contact.jobTitle || contact.company) {
    body.organizations = [
      {
        title: contact.jobTitle || '',
        name: contact.company || ''
      }
    ];
  }

  const res = await fetch('https://people.googleapis.com/v1/people:createContact', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to create contact: ${res.status}`);
  }

  const data = await res.json();
  return {
    resourceName: data.resourceName,
    name: data.names?.[0]?.displayName || `${contact.givenName} ${contact.familyName || ''}`.trim(),
    email: contact.email,
    phone: contact.phone,
    jobTitle: contact.jobTitle,
    company: contact.company
  };
}

export async function deleteGoogleContact(token: string, resourceName: string): Promise<void> {
  const res = await fetch(`https://people.googleapis.com/v1/${resourceName}:deleteContact`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to delete contact: ${res.status}`);
  }
}


