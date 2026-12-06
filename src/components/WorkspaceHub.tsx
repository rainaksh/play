import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  CloudUpload,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GraduationCap,
  Inbox,
  KeyRound,
  LogOut,
  Mail,
  MessageSquare,
  Plus,
  Presentation,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  StickyNote,
  Trash2,
  Users,
  Video,
  ClipboardList,
  X,
} from 'lucide-react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { FirestoreService } from '../services/firestoreService';
import { WorkspaceNote, WorkspaceNoteColor } from '../types';
import { LiveApi } from '../lib/realtimeClient';
import {
  clearKeepSession,
  clearWorkspaceSession,
  getKeepAccessToken,
  getWorkspaceAccessToken,
  initWorkspaceAuth,
  signInForGoogleKeep,
  signInWithWorkspace,
} from '../lib/workspaceAuth';

interface WorkspaceHubProps {
  adminToken?: string | null;
}

type WorkspaceServiceTab =
  | 'notes'
  | 'drive'
  | 'gmail'
  | 'calendar'
  | 'docs'
  | 'sheets'
  | 'slides'
  | 'tasks'
  | 'chat'
  | 'forms'
  | 'meet'
  | 'contacts'
  | 'classroom';

interface PendingMutationAction {
  title: string;
  description: string;
  confirmLabel: string;
  requiresToken?: boolean;
  execute: (token: string) => Promise<void>;
}

const NOTE_COLOR_STYLES: Record<WorkspaceNoteColor, string> = {
  slate: 'bg-slate-50 border-slate-200',
  amber: 'bg-amber-50 border-amber-200',
  emerald: 'bg-emerald-50 border-emerald-200',
  sky: 'bg-sky-50 border-sky-200',
  rose: 'bg-rose-50 border-rose-200',
};

export const WorkspaceHub: React.FC<WorkspaceHubProps> = ({ adminToken }) => {
  const [token, setToken] = useState<string | null>(() => getWorkspaceAccessToken());
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [userEmail, setUserEmail] = useState<string | null>(() => auth.currentUser?.email || null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeService, setActiveService] = useState<WorkspaceServiceTab>('notes');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingMutationAction | null>(null);

  // Notes & Google Keep Sync States
  const [notes, setNotes] = useState<WorkspaceNote[]>([]);
  const notesHydratedRef = React.useRef(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteColor, setNoteColor] = useState<WorkspaceNoteColor>('amber');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteTitle, setEditNoteTitle] = useState('');
  const [editNoteContent, setEditNoteContent] = useState('');
  const [editNoteColor, setEditNoteColor] = useState<WorkspaceNoteColor>('slate');
  const [syncingNoteId, setSyncingNoteId] = useState<string | null>(null);
  const [keepToken, setKeepToken] = useState<string | null>(() => getKeepAccessToken());
  const [keepAccountEmail, setKeepAccountEmail] = useState<string | null>(null);
  const [isAuthorizingKeep, setIsAuthorizingKeep] = useState(false);
  const [keepAuthError, setKeepAuthError] = useState<string | null>(null);

  // Fetched Workspace Data States
  const [driveFiles, setDriveFiles] = useState<{ id: string; name: string; mimeType: string; webViewLink?: string }[]>([]);
  const [emails, setEmails] = useState<{ id: string; subject: string; from: string; snippet: string }[]>([]);
  const [events, setEvents] = useState<{ id: string; summary: string; start: string }[]>([]);
  const [taskItems, setTaskItems] = useState<{ id: string; title: string; status: string }[]>([]);
  const [contacts, setContacts] = useState<{ resourceName: string; name: string; email: string }[]>([]);
  const [courses, setCourses] = useState<{ id: string; name: string; section?: string }[]>([]);
  const [chatSpaces, setChatSpaces] = useState<{ name: string; displayName: string }[]>([]);

  // Composer Form States
  const [mailTo, setMailTo] = useState('');
  const [mailSubject, setMailSubject] = useState('');
  const [mailBody, setMailBody] = useState('');

  const [docTitle, setDocTitle] = useState('ioisplay Tournament Notes');
  const [sheetTitle, setSheetTitle] = useState('ioisplay Match Leaderboard');
  const [slideTitle, setSlideTitle] = useState('ioisplay Squad Strategy Deck');
  const [formTitle, setFormTitle] = useState('Arena Tournament Feedback Form');
  const [eventTitle, setEventTitle] = useState('Squad 3D Party & Ludo Night');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [chatSpaceName, setChatSpaceName] = useState('');
  const [chatMsgText, setChatMsgText] = useState('');
  const [meetLink, setMeetLink] = useState<string | null>(null);

  // Google Picker (Drive & Docs) and Google Forms Responses Reader
  const [pickerOpening, setPickerOpening] = useState(false);
  const [pickedFiles, setPickedFiles] = useState<
    { id: string; name: string; mimeType: string; url?: string }[]
  >([]);
  const [formIdInput, setFormIdInput] = useState('https://forms.gle/2bSNeCm9mo23dhX5A');
  const [formResponses, setFormResponses] = useState<
    {
      responseId: string;
      createTime: string;
      respondentEmail?: string;
      answersSummary: string;
      extractedName?: string;
      extractedEmail?: string;
      extractedUsername?: string;
      extractedGameId?: string;
    }[]
  >([]);
  const [loadingFormResponses, setLoadingFormResponses] = useState(false);
  const [syncingFormsToAdmin, setSyncingFormsToAdmin] = useState(false);

  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (authedUser, accessToken) => {
        setToken(accessToken);
        setUserEmail(authedUser.email);
      },
      () => {
        setToken(null);
        setKeepToken(getKeepAccessToken());
        if (!getKeepAccessToken()) {
          setKeepAccountEmail(null);
        }
      }
    );
    let unsubNotes: (() => void) | null = null;
    const unsubFirebase = onAuthStateChanged(auth, (currentUser) => {
      unsubNotes?.();
      unsubNotes = null;
      setFbUser(currentUser);
      setUserEmail(currentUser?.email || null);
      if (currentUser && currentUser.emailVerified) {
        unsubNotes = FirestoreService.subscribeToWorkspaceNotes(
          currentUser.uid,
          (remoteNotes) => {
            setNotes(remoteNotes);
            notesHydratedRef.current = true;
          }
        );
      } else {
        void LiveApi.getClientState()
          .then((res) => {
            if (Array.isArray(res.clientPrefs?.workspaceNotes)) {
              setNotes(res.clientPrefs.workspaceNotes);
            }
          })
          .catch(() => {})
          .finally(() => {
            notesHydratedRef.current = true;
          });
      }
    });
    return () => {
      unsub();
      unsubFirebase();
      unsubNotes?.();
    };
  }, []);

  useEffect(() => {
    if (!fbUser && notesHydratedRef.current) {
      void LiveApi.patchClientState({ workspaceNotes: notes }).catch(() => {});
    }
  }, [notes, fbUser]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setErrorMsg(null);
    try {
      const res = await signInWithWorkspace();
      setToken(res.accessToken);
      setUserEmail(res.user.email);
      setStatusMessage(`Connected Google Workspace as ${res.user.email}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Workspace sign-in failed.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleAuthorizeKeep = async () => {
    setIsAuthorizingKeep(true);
    setErrorMsg(null);
    setKeepAuthError(null);
    try {
      const res = await signInForGoogleKeep();
      setKeepToken(res.accessToken);
      setKeepAccountEmail(res.email || fbUser?.email || userEmail || 'Authorized Google Account');
      setStatusMessage(
        `Google Keep API authorized${res.email ? ` for ${res.email}` : ''}. You can now push Notes to Google Keep.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Keep OAuth authorization failed.';
      const detailedMsg = `${msg} — Note: Google Keep API (keep.googleapis.com) requires an enterprise Google Workspace account with domain-wide delegation; consumer @gmail.com accounts cannot authorize Keep scopes. Your notes remain saved safely here.`;
      setKeepAuthError(detailedMsg);
      setErrorMsg(detailedMsg);
    } finally {
      setIsAuthorizingKeep(false);
    }
  };

  const handleDisconnectKeep = () => {
    clearKeepSession();
    setKeepToken(null);
    setKeepAccountEmail(null);
    setKeepAuthError(null);
    setStatusMessage('Google Keep OAuth session disconnected.');
  };

  const fetchJson = async (url: string, accessToken: string, init?: RequestInit) => {
    const res = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `API request failed (${res.status})`);
    }
    return data;
  };

  const ensureGooglePickerApi = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      const win = window as unknown as {
        gapi?: { load: (name: string, cb: () => void) => void };
        google?: { picker?: unknown };
      };
      if (win.google?.picker) {
        resolve();
        return;
      }
      const loadPickerModule = () => {
        if (!win.gapi?.load) {
          reject(new Error('Google API script loaded without gapi.load'));
          return;
        }
        win.gapi.load('picker', () => resolve());
      };
      if (win.gapi?.load) {
        loadPickerModule();
        return;
      }
      const existingScript = document.querySelector('script[data-google-gapi="true"]');
      if (existingScript) {
        existingScript.addEventListener('load', loadPickerModule, { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://apis.google.com/js/api.js';
      script.async = true;
      script.dataset.googleGapi = 'true';
      script.onload = loadPickerModule;
      script.onerror = () => reject(new Error('Failed to load Google Picker script.'));
      document.body.appendChild(script);
    });
  };

  const handleOpenGooglePicker = async () => {
    if (!token) {
      setErrorMsg('Please sign in with Google first to open Google Picker.');
      return;
    }
    setPickerOpening(true);
    setErrorMsg(null);
    try {
      await ensureGooglePickerApi();
      const win = window as unknown as {
        google?: {
          picker?: {
            PickerBuilder: new () => {
              addView: (v: unknown) => unknown;
              setOAuthToken: (t: string) => unknown;
              setOrigin: (o: string) => unknown;
              setCallback: (cb: (data: Record<string, unknown>) => void) => unknown;
              build: () => { setVisible: (visible: boolean) => void };
            };
            ViewId: { DOCS: unknown; SPREADSHEETS: unknown };
            Action: { PICKED: string };
          };
        };
      };
      const pickerNs = win.google?.picker;
      if (!pickerNs) {
        throw new Error('Google Picker library unavailable.');
      }
      const originWithProtocol =
        (window.location as unknown as { ancestorOrigins?: string[] }).ancestorOrigins?.[0] ||
        window.location.origin;

      const builder = new pickerNs.PickerBuilder() as {
        addView: (v: unknown) => typeof builder;
        setOAuthToken: (t: string) => typeof builder;
        setOrigin: (o: string) => typeof builder;
        setCallback: (cb: (data: { action?: string; docs?: Array<{ id: string; name: string; mimeType: string; url?: string }> }) => void) => typeof builder;
        build: () => { setVisible: (visible: boolean) => void };
      };

      const picker = builder
        .addView(pickerNs.ViewId.DOCS)
        .addView(pickerNs.ViewId.SPREADSHEETS)
        .setOAuthToken(token)
        .setOrigin(originWithProtocol)
        .setCallback((data) => {
          if (data.action === pickerNs.Action.PICKED && Array.isArray(data.docs)) {
            setPickedFiles(
              data.docs.map((d) => ({
                id: d.id,
                name: d.name,
                mimeType: d.mimeType,
                url: d.url,
              }))
            );
            setStatusMessage(`Picked ${data.docs.length} Google Drive item(s) via Google Picker.`);
          }
        })
        .build();

      picker.setVisible(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to launch Google Picker.');
    } finally {
      setPickerOpening(false);
    }
  };

  const handleResolveFormShortLink = async (rawInput = formIdInput): Promise<string | null> => {
    const trimmed = rawInput.trim();
    if (!trimmed) return null;
    if (/forms\.gle/i.test(trimmed)) {
      const resolved = await LiveApi.resolveFormUrl(trimmed);
      if (resolved.formId) {
        if (resolved.isPublishedResponseUrl) {
          setStatusMessage(
            `Resolved short link to Form responder ID "${resolved.formId}". If the Forms API asks for the Edit ID, pick your Form below from Drive ("Your Google Forms") or paste the /d/{EDIT_ID}/edit ID.`
          );
        } else {
          setStatusMessage(`Resolved short URL to Google Form ID: ${resolved.formId}`);
        }
        setFormIdInput(resolved.formId);
        return resolved.formId;
      }
      return null;
    }
    return trimmed
      .replace(/^https:\/\/docs\.google\.com\/forms\/d\/(?:e\/)?/, '')
      .split('/')[0];
  };

  const fetchFormResponsesById = async (targetFormId: string) => {
    if (!token || !targetFormId.trim()) return;
    setLoadingFormResponses(true);
    setErrorMsg(null);
    try {
      const cleanedId = (await handleResolveFormShortLink(targetFormId)) || targetFormId.trim();
      const data = await fetchJson(
        `https://forms.googleapis.com/v1/forms/${encodeURIComponent(cleanedId)}/responses`,
        token
      );
      const list = (data.responses || []) as Array<{
        responseId: string;
        createTime?: string;
        respondentEmail?: string;
        answers?: Record<string, { textAnswers?: { answers?: { value?: string }[] } }>;
      }>;
      setFormResponses(
        list.map((r, idx) => {
          const vals = Object.values(r.answers || {})
            .flatMap((a) => (a.textAnswers?.answers || []).map((x) => (x.value || '').trim()))
            .filter(Boolean);
          const emailMatch =
            r.respondentEmail ||
            vals.find((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
          const nonEmailVals = vals.filter((v) => v !== emailMatch);
          const extractedName = nonEmailVals[0] || (emailMatch ? emailMatch.split('@')[0] : `Form Player ${idx + 1}`);
          const extractedUsername = nonEmailVals.find((v) => /^[a-z0-9_@]{3,20}$/i.test(v))?.replace(/^@/, '');
          const extractedGameId = nonEmailVals.find((v) => /^[0-9]{6,14}$/.test(v));
          return {
            responseId: r.responseId,
            createTime: r.createTime || '',
            respondentEmail: r.respondentEmail,
            answersSummary: vals.join(' · ') || 'Submitted response',
            extractedName,
            extractedEmail: emailMatch,
            extractedUsername,
            extractedGameId,
          };
        })
      );
      setStatusMessage(`Loaded ${list.length} Google Form response(s) for Form ID ${cleanedId}.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} — Select your Google Form directly from "Your Google Forms in Drive" below, or paste the /forms/d/{EDIT_ID}/edit ID owned by this Google account.`
          : 'Unable to load form responses. Select your Google Form below or paste the Form Edit ID.'
      );
    } finally {
      setLoadingFormResponses(false);
    }
  };

  const handleLoadFormResponses = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetchFormResponsesById(formIdInput);
  };

  const handleSyncLoadedResponsesToAdmin = async () => {
    if (formResponses.length === 0) return;
    const entries = formResponses.map((r) => ({
      name: r.extractedName || 'Form Member',
      email: r.extractedEmail || r.respondentEmail || '',
      username: r.extractedUsername,
      freeFireUid: r.extractedGameId,
    }));
    if (!adminToken) {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(JSON.stringify(entries, null, 2)).catch(() => {});
      }
      setStatusMessage(
        'Copied structured Form responses JSON! Unlock Admin Panel -> click "Import Form JSON" to add them, or unlock Admin Staff session first for 1-click import.'
      );
      return;
    }
    setSyncingFormsToAdmin(true);
    setErrorMsg(null);
    try {
      const res = await LiveApi.importAdminRegistrations(adminToken, entries);
      setStatusMessage(
        `Synced ${res.importedCount} Form response(s) straight into Admin "User Details" Sheet (${res.skippedCount} duplicate/existing skipped).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed syncing form responses to Admin.');
    } finally {
      setSyncingFormsToAdmin(false);
    }
  };

  const loadServiceData = async (service: WorkspaceServiceTab) => {
    if (!token) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      if (service === 'drive' || service === 'docs' || service === 'sheets' || service === 'slides' || service === 'forms') {
        const data = await fetchJson(
          'https://www.googleapis.com/drive/v3/files?pageSize=12&fields=files(id,name,mimeType,webViewLink)',
          token
        );
        setDriveFiles(data.files || []);
      } else if (service === 'gmail') {
        const list = await fetchJson('https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=6', token);
        const ids: string[] = (list.messages || []).map((m: { id: string }) => m.id);
        const loaded = await Promise.all(
          ids.map(async (id) => {
            const msg = await fetchJson(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`,
              token
            );
            const headers: { name: string; value: string }[] = msg.payload?.headers || [];
            return {
              id,
              subject: headers.find((h) => h.name === 'Subject')?.value || '(No Subject)',
              from: headers.find((h) => h.name === 'From')?.value || 'Unknown Sender',
              snippet: msg.snippet || '',
            };
          })
        );
        setEmails(loaded);
      } else if (service === 'calendar') {
        const now = new Date().toISOString();
        const data = await fetchJson(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(now)}&maxResults=10&singleEvents=true&orderBy=startTime`,
          token
        );
        setEvents(
          (data.items || []).map((ev: { id: string; summary?: string; start?: { dateTime?: string; date?: string } }) => ({
            id: ev.id,
            summary: ev.summary || '(Untitled Event)',
            start: ev.start?.dateTime || ev.start?.date || '',
          }))
        );
      } else if (service === 'tasks') {
        const lists = await fetchJson('https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=5', token);
        const firstListId = lists.items?.[0]?.id || '@default';
        const data = await fetchJson(
          `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(firstListId)}/tasks?maxResults=15`,
          token
        );
        setTaskItems(
          (data.items || []).map((t: { id: string; title?: string; status?: string }) => ({
            id: t.id,
            title: t.title || '(Untitled Task)',
            status: t.status || 'needsAction',
          }))
        );
      } else if (service === 'contacts') {
        const data = await fetchJson(
          'https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses&pageSize=15',
          token
        );
        setContacts(
          (data.connections || []).map((c: { resourceName: string; names?: { displayName: string }[]; emailAddresses?: { value: string }[] }) => ({
            resourceName: c.resourceName,
            name: c.names?.[0]?.displayName || 'Unnamed Contact',
            email: c.emailAddresses?.[0]?.value || 'No email',
          }))
        );
      } else if (service === 'classroom') {
        const data = await fetchJson('https://classroom.googleapis.com/v1/courses?pageSize=10', token);
        setCourses(
          (data.courses || []).map((c: { id: string; name?: string; section?: string }) => ({
            id: c.id,
            name: c.name || 'Course',
            section: c.section,
          }))
        );
      } else if (service === 'chat') {
        const data = await fetchJson('https://chat.googleapis.com/v1/spaces?pageSize=10', token);
        const spaces = (data.spaces || []).map((s: { name: string; displayName?: string }) => ({
          name: s.name,
          displayName: s.displayName || s.name,
        }));
        setChatSpaces(spaces);
        if (spaces[0] && !chatSpaceName) setChatSpaceName(spaces[0].name);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch Workspace data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      void loadServiceData(activeService);
    }
  }, [token, activeService]);

  const confirmAndRun = (action: PendingMutationAction) => {
    setPendingAction(action);
  };

  const executePendingAction = async () => {
    if (!pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    if (action.requiresToken !== false && !token) {
      setErrorMsg('Please sign in with Google Workspace first.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      await action.execute(token || '');
      if (token && activeService !== 'notes') {
        await loadServiceData(activeService);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Workspace operation failed.');
    } finally {
      setLoading(false);
    }
  };

  // Notes CRUD & Google Keep API Sync Handlers
  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = noteTitle.trim();
    const content = noteContent.trim();
    if (!title && !content) return;
    const nowIso = new Date().toISOString();
    const noteId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const newNote: WorkspaceNote = {
      id: noteId,
      userId: fbUser?.uid || 'local_player',
      title: title || 'Quick Note',
      content,
      color: noteColor,
      syncStatus: 'local',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setNoteTitle('');
    setNoteContent('');
    setErrorMsg(null);
    if (fbUser && fbUser.emailVerified) {
      await FirestoreService.saveWorkspaceNote(fbUser.uid, {
        ...newNote,
        isNew: true,
      });
    } else {
      setNotes((prev) => [newNote, ...prev]);
    }
    setStatusMessage(`Saved note "${newNote.title}"`);
  };

  const handleSaveEditedNote = async (note: WorkspaceNote) => {
    const updatedTitle = editNoteTitle.trim() || note.title;
    const updatedContent = editNoteContent;
    const nowIso = new Date().toISOString();
    setEditingNoteId(null);
    setErrorMsg(null);
    if (fbUser && fbUser.emailVerified) {
      await FirestoreService.saveWorkspaceNote(fbUser.uid, {
        id: note.id,
        title: updatedTitle,
        content: updatedContent,
        color: editNoteColor,
        keepNoteName: note.keepNoteName,
        syncStatus: 'local',
        lastSyncedAt: note.lastSyncedAt,
        isNew: false,
      });
    } else {
      setNotes((prev) =>
        prev.map((n) =>
          n.id === note.id
            ? {
                ...n,
                title: updatedTitle,
                content: updatedContent,
                color: editNoteColor,
                syncStatus: 'local',
                updatedAt: nowIso,
              }
            : n
        )
      );
    }
    setStatusMessage(`Updated note "${updatedTitle}"`);
  };

  const syncNotesWithGoogleKeep = async (targets: WorkspaceNote[]) => {
    if (targets.length === 0) return;
    setKeepAuthError(null);
    let activeKeepToken = getKeepAccessToken();
    if (!activeKeepToken) {
      try {
        const authRes = await signInForGoogleKeep();
        activeKeepToken = authRes.accessToken;
        setKeepToken(authRes.accessToken);
        setKeepAccountEmail(authRes.email || fbUser?.email || userEmail || 'Authorized Google Account');
      } catch (authErr) {
        const msg = authErr instanceof Error ? authErr.message : String(authErr);
        const detailed = `Google Keep authorization failed (${msg}). Note: The Google Keep API only supports enterprise Google Workspace accounts with domain-wide delegation; consumer @gmail.com accounts cannot authorize Keep scopes. Your notes remain safely saved locally & in Firestore.`;
        setKeepAuthError(detailed);
        throw new Error(detailed);
      }
    }

    let syncedCount = 0;
    try {
      for (const note of targets) {
        setSyncingNoteId(note.id);
        const res = await fetch('https://keep.googleapis.com/v1/notes', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${activeKeepToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: note.title,
            body: {
              text: {
                text: note.content || note.title,
              },
            },
          }),
        });
        const data = (await res.json()) as {
          name?: string;
          error?: { message?: string };
        };
        if (!res.ok) {
          if (fbUser && fbUser.emailVerified) {
            await FirestoreService.saveWorkspaceNote(fbUser.uid, {
              id: note.id,
              title: note.title,
              content: note.content,
              color: note.color,
              keepNoteName: note.keepNoteName,
              syncStatus: 'error',
              lastSyncedAt: note.lastSyncedAt,
              isNew: false,
            });
          } else {
            setNotes((prev) =>
              prev.map((n) => (n.id === note.id ? { ...n, syncStatus: 'error' } : n))
            );
          }
          const apiErr =
            data?.error?.message ||
            `Google Keep API rejected sync (${res.status}). Enterprise domain-wide delegation is required for keep.googleapis.com.`;
          setKeepAuthError(apiErr);
          throw new Error(apiErr);
        }

        const syncedAt = new Date().toISOString();
        if (fbUser && fbUser.emailVerified) {
          await FirestoreService.saveWorkspaceNote(fbUser.uid, {
            id: note.id,
            title: note.title,
            content: note.content,
            color: note.color,
            keepNoteName: data.name || note.keepNoteName,
            syncStatus: 'synced',
            lastSyncedAt: syncedAt,
            isNew: false,
          });
        } else {
          setNotes((prev) =>
            prev.map((n) =>
              n.id === note.id
                ? {
                    ...n,
                    keepNoteName: data.name || n.keepNoteName,
                    syncStatus: 'synced',
                    lastSyncedAt: syncedAt,
                  }
                : n
            )
          );
        }
        syncedCount++;
      }
      setStatusMessage(`Synced ${syncedCount} note(s) to Google Keep!`);
    } finally {
      setSyncingNoteId(null);
    }
  };

  const syncedNotesCount = notes.filter((n) => n.syncStatus === 'synced').length;
  const pendingNotes = notes.filter((n) => n.syncStatus !== 'synced');
  const errorNotesCount = notes.filter((n) => n.syncStatus === 'error').length;
  const latestSyncIso = notes.reduce<string | null>((latest, n) => {
    if (!n.lastSyncedAt) return latest;
    if (!latest || n.lastSyncedAt > latest) return n.lastSyncedAt;
    return latest;
  }, null);

  const syncStatusMeta = syncingNoteId
    ? {
        label: 'Syncing Notes...',
        badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
        dotClass: 'bg-amber-500 animate-pulse',
      }
    : keepAuthError || errorNotesCount > 0
    ? {
        label: 'Sync Attention Required',
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
        dotClass: 'bg-rose-500',
      }
    : keepToken && notes.length > 0 && pendingNotes.length === 0
    ? {
        label: 'Authorized & All Notes Synced',
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        dotClass: 'bg-emerald-500',
      }
    : keepToken
    ? {
        label: 'Authorized — Ready to Sync',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500',
      }
    : {
        label: 'OAuth Not Authorized',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
        dotClass: 'bg-slate-400',
      };

  const services: { id: WorkspaceServiceTab; label: string; icon: React.ReactNode }[] = [
    { id: 'notes', label: 'Notes & Keep', icon: <StickyNote className="w-3.5 h-3.5" /> },
    { id: 'drive', label: 'Drive & Picker', icon: <FolderOpen className="w-3.5 h-3.5" /> },
    { id: 'sheets', label: 'Sheets', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
    { id: 'docs', label: 'Docs', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'slides', label: 'Slides', icon: <Presentation className="w-3.5 h-3.5" /> },
    { id: 'gmail', label: 'Gmail', icon: <Mail className="w-3.5 h-3.5" /> },
    { id: 'calendar', label: 'Calendar', icon: <Calendar className="w-3.5 h-3.5" /> },
    { id: 'tasks', label: 'Tasks', icon: <CheckSquare className="w-3.5 h-3.5" /> },
    { id: 'chat', label: 'Chat', icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { id: 'forms', label: 'Forms', icon: <ClipboardList className="w-3.5 h-3.5" /> },
    { id: 'meet', label: 'Meet', icon: <Video className="w-3.5 h-3.5" /> },
    { id: 'contacts', label: 'Contacts', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'classroom', label: 'Classroom', icon: <GraduationCap className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-5 overflow-x-hidden">
      {/* Header + Official Sign in with Google button */}
      <div className="iois-hero-bar">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              Google Workspace Productivity Suite &amp; Notes
            </h2>
            <p className="text-xs text-slate-300 mt-0.5 break-words">
              Create &amp; sync Notes to Google Keep alongside Drive, Sheets, Docs, Slides, Gmail, Calendar, Tasks, Chat, Forms, Meet, Contacts &amp; Classroom.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {token ? (
              <>
                <span className="text-xs font-medium text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 px-3 py-1.5 rounded-xl truncate max-w-[220px]">
                  Connected: {userEmail || 'Google Account'}
                </span>
                <button
                  type="button"
                  onClick={() => void clearWorkspaceSession()}
                  className="iois-btn bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleLogin}
                disabled={isLoggingIn}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-state" />
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg viewBox="0 0 48 48" style={{ display: 'block' }}>
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="iois-card p-4 sm:p-6 space-y-5">
        {/* Single-Line Scrollable App Strip */}
        <div className="iois-tab-strip-light scrollbar-none max-w-full">
          {services.map((svc) => (
            <button
              key={svc.id}
              type="button"
              onClick={() => setActiveService(svc.id)}
              className={`iois-tab-btn ${
                activeService === svc.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {svc.icon}
              <span>{svc.label}</span>
            </button>
          ))}
        </div>

        {statusMessage && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold">
            {statusMessage}
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs">
            {errorMsg}
          </div>
        )}

        {/* Workspace Body */}
      {activeService === 'notes' ? (
        <div className="space-y-4">
          {/* Formal Google Keep Integration Settings Section */}
          <section
            aria-label="Google Keep Integration Settings"
            className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-50/80 via-white to-slate-50 dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900 border border-amber-200/80 dark:border-amber-800/50 space-y-4 text-xs"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-amber-100 dark:border-amber-900/40 pb-3.5">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500 text-slate-950 shrink-0 shadow-xs">
                  <Settings className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Google Keep Integration
                    </h3>
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                      keep.googleapis.com/v1
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                    Authorize Google Keep API access via OAuth to push your Notes module entries directly to your Google Keep lists.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {keepToken ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleAuthorizeKeep()}
                      disabled={isAuthorizingKeep || loading}
                      className="iois-btn bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isAuthorizingKeep ? 'animate-spin' : ''}`} />
                      <span>{isAuthorizingKeep ? 'Authorizing...' : 'Re-authorize Keep'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnectKeep}
                      disabled={loading}
                      className="iois-btn bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Disconnect Keep</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleAuthorizeKeep()}
                    disabled={isAuthorizingKeep || loading}
                    className="iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-amber-500 hover:text-slate-950 disabled:opacity-50 text-white"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>
                      {isAuthorizingKeep ? 'Requesting Google Keep OAuth...' : 'Authorize Google Keep'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={notes.length === 0 || loading || isAuthorizingKeep}
                  onClick={() =>
                    confirmAndRun({
                      title:
                        pendingNotes.length > 0
                          ? `Push ${pendingNotes.length} Pending Note(s) to Google Keep?`
                          : `Sync All ${notes.length} Note(s) to Google Keep?`,
                      description: `Send ${
                        pendingNotes.length > 0 ? pendingNotes.length : notes.length
                      } note(s) from the Notes module to your Google Keep lists via keep.googleapis.com/v1/notes?`,
                      confirmLabel: 'Push to Google Keep',
                      requiresToken: false,
                      execute: async () => {
                        await syncNotesWithGoogleKeep(
                          pendingNotes.length > 0 ? pendingNotes : notes
                        );
                      },
                    })
                  }
                  className="iois-btn bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>
                    {pendingNotes.length > 0
                      ? `Push Pending (${pendingNotes.length})`
                      : `Sync All (${notes.length})`}
                  </span>
                </button>
              </div>
            </div>

            {/* Sync Status Indicator Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-semibold">Sync Status</span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold ${syncStatusMeta.badgeClass}`}
                >
                  <span className={`w-2 h-2 rounded-full ${syncStatusMeta.dotClass}`} />
                  <span>{syncStatusMeta.label}</span>
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Notes Queue</span>
                </span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                  {syncedNotesCount} synced · {pendingNotes.length} pending
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <span>OAuth &amp; Last Sync</span>
                </span>
                <span className="font-mono text-[11px] text-slate-700 dark:text-slate-200 truncate max-w-[180px]">
                  {keepToken
                    ? `${keepAccountEmail || 'Authorized'}${
                        latestSyncIso
                          ? ` · ${new Date(latestSyncIso).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : ''
                      }`
                    : latestSyncIso
                    ? `Last: ${new Date(latestSyncIso).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : 'Not authorized'}
                </span>
              </div>
            </div>

            {keepAuthError ? (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <span>{keepAuthError}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  OAuth tokens are held strictly in memory for this session. Note: Google Keep API requires an enterprise Google Workspace account with domain-wide delegation; local/Firestore note storage works for all accounts.
                </span>
              </div>
            )}
          </section>

          {/* Create Note Form + Sync All Button */}
          <form
            onSubmit={handleCreateNote}
            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3 text-xs"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Create Note ({notes.length} saved)</span>
                <span className="text-[10px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-md text-slate-500 dark:text-slate-300">
                  {fbUser && fbUser.emailVerified ? 'Firestore Synced' : 'Local Cache'}
                </span>
              </div>
              <button
                type="button"
                disabled={notes.length === 0 || loading}
                onClick={() =>
                  confirmAndRun({
                    title: `Sync ${notes.length} Note(s) to Google Keep?`,
                    description: `Push ${notes.length} note(s) to your Google Keep account via the Google Keep API (keep.googleapis.com/v1/notes)?`,
                    confirmLabel: 'Sync to Google Keep',
                    requiresToken: false,
                    execute: async () => {
                      await syncNotesWithGoogleKeep(notes);
                    },
                  })
                }
                className="iois-btn bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 self-start sm:self-auto"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>Sync All to Google Keep</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note title (e.g. Squad Lineup / Room Strategy)"
                maxLength={160}
                className="sm:col-span-3 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
              />
              <div className="flex items-center gap-1.5 justify-end sm:justify-start">
                {(['slate', 'amber', 'emerald', 'sky', 'rose'] as WorkspaceNoteColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNoteColor(c)}
                    title={`Color: ${c}`}
                    className={`w-6 h-6 rounded-full border-2 ${NOTE_COLOR_STYLES[c]} ${
                      noteColor === c ? 'border-slate-900 dark:border-white scale-110' : 'border-white dark:border-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>

            <textarea
              rows={2}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Write note details, tournament strategies, or reminders..."
              maxLength={4000}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!noteTitle.trim() && !noteContent.trim()}
                className="iois-btn bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save Note</span>
              </button>
            </div>
          </form>

          {/* Notes Grid */}
          {notes.length === 0 ? (
            <div className="p-10 text-center bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <StickyNote className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="font-bold text-slate-800 dark:text-white text-sm">No Notes Created Yet</div>
              <p>Create your first note above to organize squad plans, then sync to Google Keep anytime.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {notes.map((n) => {
                const isEditing = editingNoteId === n.id;
                return (
                  <div
                    key={n.id}
                    className={`rounded-2xl border p-4 space-y-3 text-xs flex flex-col justify-between ${
                      NOTE_COLOR_STYLES[n.color] || NOTE_COLOR_STYLES.slate
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={editNoteTitle}
                          onChange={(e) => setEditNoteTitle(e.target.value)}
                          maxLength={160}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                        />
                        <textarea
                          rows={3}
                          value={editNoteContent}
                          onChange={(e) => setEditNoteContent(e.target.value)}
                          maxLength={4000}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex gap-1">
                            {(['slate', 'amber', 'emerald', 'sky', 'rose'] as WorkspaceNoteColor[]).map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setEditNoteColor(c)}
                                className={`w-5 h-5 rounded-full border-2 ${NOTE_COLOR_STYLES[c]} ${
                                  editNoteColor === c ? 'border-slate-900' : 'border-white'
                                }`}
                              />
                            ))}
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSaveEditedNote(n)}
                              className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Save</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-extrabold text-slate-900 text-sm break-words">
                              {n.title}
                            </h4>
                            <span
                              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md shrink-0 ${
                                n.syncStatus === 'synced'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : n.syncStatus === 'error'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-white text-slate-600 border border-slate-200'
                              }`}
                            >
                              {n.syncStatus === 'synced'
                                ? 'Keep Synced'
                                : n.syncStatus === 'error'
                                ? 'Sync Error'
                                : 'Saved'}
                            </span>
                          </div>
                          <p className="text-slate-700 whitespace-pre-line break-words leading-relaxed">
                            {n.content || '(No details)'}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(n.id);
                                setEditNoteTitle(n.title);
                                setEditNoteContent(n.content);
                                setEditNoteColor(n.color);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                confirmAndRun({
                                  title: `Delete Note "${n.title}"?`,
                                  description: `Are you sure you want to permanently delete "${n.title}"? This action cannot be undone.`,
                                  confirmLabel: 'Delete Note',
                                  requiresToken: false,
                                  execute: async () => {
                                    if (fbUser && fbUser.emailVerified) {
                                      await FirestoreService.deleteWorkspaceNote(fbUser.uid, n.id);
                                    } else {
                                      setNotes((prev) => prev.filter((item) => item.id !== n.id));
                                    }
                                    setStatusMessage(`Deleted note "${n.title}"`);
                                  },
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-rose-700 font-semibold inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            disabled={syncingNoteId === n.id || loading}
                            onClick={() =>
                              confirmAndRun({
                                title: `Sync "${n.title}" to Google Keep?`,
                                description: `Create a synced copy of "${n.title}" in your Google Keep account using the Google Keep API?`,
                                confirmLabel: 'Sync to Keep',
                                requiresToken: false,
                                execute: async () => {
                                  await syncNotesWithGoogleKeep([n]);
                                },
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-white font-bold inline-flex items-center gap-1 transition-colors"
                          >
                            <CloudUpload className="w-3 h-3" />
                            <span>{syncingNoteId === n.id ? 'Syncing...' : 'Sync to Keep'}</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : !token ? (
        <div className="p-10 text-center bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
          <Inbox className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            Connect your Google Workspace Account
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Click &ldquo;Sign in with Google&rdquo; above to read and create Drive files, Docs, Sheets, Slides, Gmail messages, Calendar events, Tasks, and Meet links securely with your permission.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void loadServiceData(activeService)}
              disabled={loading}
              className="iois-btn bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Data</span>
            </button>
          </div>

          {(activeService === 'drive' ||
            activeService === 'docs' ||
            activeService === 'sheets' ||
            activeService === 'slides' ||
            activeService === 'forms') && (
            <div className="space-y-4">
              {/* Create Action Bar with Explicit Confirmation Dialog */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                {activeService === 'docs' && (
                  <>
                    <input
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                      placeholder="New Google Doc title"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        confirmAndRun({
                          title: 'Create Google Doc?',
                          description: `Create a new Google Document named "${docTitle}" in your Google Drive?`,
                          confirmLabel: 'Create Document',
                          execute: async (t) => {
                            const created = await fetchJson(
                              'https://docs.googleapis.com/v1/documents',
                              t,
                              { method: 'POST', body: JSON.stringify({ title: docTitle }) }
                            );
                            setStatusMessage(`Created Google Doc "${created.title}"`);
                          },
                        })
                      }
                      className="iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white"
                    >
                      Create Google Doc
                    </button>
                  </>
                )}
                {activeService === 'sheets' && (
                  <>
                    <input
                      value={sheetTitle}
                      onChange={(e) => setSheetTitle(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                      placeholder="New Google Sheet title"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        confirmAndRun({
                          title: 'Create Google Spreadsheet?',
                          description: `Create a new Google Sheet named "${sheetTitle}" in your Google Drive?`,
                          confirmLabel: 'Create Sheet',
                          execute: async (t) => {
                            const created = await fetchJson(
                              'https://sheets.googleapis.com/v4/spreadsheets',
                              t,
                              { method: 'POST', body: JSON.stringify({ properties: { title: sheetTitle } }) }
                            );
                            setStatusMessage(`Created Spreadsheet "${created.properties?.title || sheetTitle}"`);
                          },
                        })
                      }
                      className="iois-btn bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      Create Google Sheet
                    </button>
                  </>
                )}
                {activeService === 'slides' && (
                  <>
                    <input
                      value={slideTitle}
                      onChange={(e) => setSlideTitle(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                      placeholder="New Google Slides title"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        confirmAndRun({
                          title: 'Create Google Slides Deck?',
                          description: `Create presentation "${slideTitle}" in your Google Drive?`,
                          confirmLabel: 'Create Slides',
                          execute: async (t) => {
                            const created = await fetchJson(
                              'https://slides.googleapis.com/v1/presentations',
                              t,
                              { method: 'POST', body: JSON.stringify({ title: slideTitle }) }
                            );
                            setStatusMessage(`Created Slides "${created.title}"`);
                          },
                        })
                      }
                      className="iois-btn bg-amber-500 hover:bg-amber-600 text-slate-950"
                    >
                      Create Presentation
                    </button>
                  </>
                )}
                {activeService === 'forms' && (
                  <div className="w-full space-y-3 min-w-0">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        value={formTitle}
                        onChange={(e) => setFormTitle(e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                        placeholder="New Google Form title"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          confirmAndRun({
                            title: 'Create Google Form?',
                            description: `Create a new Google Form "${formTitle}" in your Google Drive?`,
                            confirmLabel: 'Create Form',
                            execute: async (t) => {
                              const created = await fetchJson(
                                'https://forms.googleapis.com/v1/forms',
                                t,
                                { method: 'POST', body: JSON.stringify({ info: { title: formTitle } }) }
                              );
                              setFormIdInput(created.formId || '');
                              setStatusMessage(`Created Google Form "${created.info?.title || formTitle}"`);
                            },
                          })
                        }
                        className="iois-btn bg-indigo-600 hover:bg-indigo-700 text-white"
                      >
                        Create Google Form
                      </button>
                    </div>

                    <form onSubmit={handleLoadFormResponses} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                      <input
                        value={formIdInput}
                        onChange={(e) => setFormIdInput(e.target.value)}
                        placeholder="Paste forms.gle link or Google Form Edit ID (docs.google.com/forms/d/{ID}/edit)"
                        className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                      />
                      <button
                        type="submit"
                        disabled={loadingFormResponses || !formIdInput.trim()}
                        className="iois-btn bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white"
                      >
                        {loadingFormResponses ? 'Loading...' : 'Resolve & Load Responses'}
                      </button>
                    </form>

                    {driveFiles.some((f) => f.mimeType === 'application/vnd.google-apps.form') && (
                      <div className="pt-2 space-y-1.5">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          Your Google Forms in Drive (Click to load responses):
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {driveFiles
                            .filter((f) => f.mimeType === 'application/vnd.google-apps.form')
                            .map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => {
                                  setFormIdInput(f.id);
                                  void fetchFormResponsesById(f.id);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 text-[11px] font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
                              >
                                <ClipboardList className="w-3 h-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                <span className="truncate max-w-[200px]">{f.name}</span>
                              </button>
                            ))}
                        </div>
                      </div>
                    )}

                    {formResponses.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                            Loaded Responses ({formResponses.length})
                          </span>
                          <button
                            type="button"
                            disabled={syncingFormsToAdmin}
                            onClick={() => void handleSyncLoadedResponsesToAdmin()}
                            className="iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white text-[11px]"
                          >
                            <CloudUpload className="w-3.5 h-3.5" />
                            <span>
                              {syncingFormsToAdmin
                                ? 'Importing...'
                                : adminToken
                                ? 'Sync to Admin User Details Sheet'
                                : 'Copy JSON for Admin Import'}
                            </span>
                          </button>
                        </div>
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                          {formResponses.map((r) => (
                            <div key={r.responseId} className="p-3 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 dark:text-white break-words">
                                  {r.extractedName || r.respondentEmail || `Response ${r.responseId.slice(0, 8)}`}
                                  {r.extractedEmail ? ` (${r.extractedEmail})` : ''}
                                </div>
                                <div className="text-slate-600 dark:text-slate-300 mt-0.5 break-words">{r.answersSummary}</div>
                              </div>
                              <span className="font-mono text-[10px] text-slate-400 shrink-0">
                                {r.createTime ? new Date(r.createTime).toLocaleDateString() : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {activeService === 'drive' && (
                  <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      Browse Drive files directly or launch the interactive <strong>Google Picker</strong> dialog (OAuth-secured).
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleOpenGooglePicker()}
                      disabled={pickerOpening}
                      className="iois-btn bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>{pickerOpening ? 'Opening Picker...' : 'Open Google Picker'}</span>
                    </button>
                  </div>
                )}
              </div>

              {activeService === 'drive' && pickedFiles.length > 0 && (
                <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2 text-xs">
                  <div className="font-bold text-emerald-900 dark:text-emerald-200">
                    Selected via Google Picker ({pickedFiles.length})
                  </div>
                  <div className="divide-y divide-emerald-200/70 dark:divide-emerald-800/70">
                    {pickedFiles.map((pf) => (
                      <div key={pf.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white truncate">{pf.name}</div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">{pf.mimeType}</div>
                        </div>
                        {pf.url && (
                          <a
                            href={pf.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-semibold inline-flex items-center gap-1 shrink-0"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden text-xs">
                {driveFiles.map((f) => (
                  <div key={f.id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{f.name}</div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">{f.mimeType}</div>
                    </div>
                    {f.webViewLink && (
                      <a
                        href={f.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1 shrink-0"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
                {driveFiles.length === 0 && (
                  <div className="p-6 text-center text-slate-400">No accessible Drive files found yet.</div>
                )}
              </div>
            </div>
          )}

          {activeService === 'gmail' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {emails.map((m) => (
                  <div key={m.id} className="p-3.5 space-y-1">
                    <div className="font-bold text-slate-900 dark:text-white break-words">{m.subject}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{m.from}</div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{m.snippet}</div>
                  </div>
                ))}
                {emails.length === 0 && (
                  <div className="p-6 text-center text-slate-400">No recent Gmail messages loaded.</div>
                )}
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
                <div className="font-bold text-slate-900 dark:text-white">Compose Email (Confirmation Required)</div>
                <input
                  type="email"
                  value={mailTo}
                  onChange={(e) => setMailTo(e.target.value)}
                  placeholder="Recipient email"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                />
                <input
                  type="text"
                  value={mailSubject}
                  onChange={(e) => setMailSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                />
                <textarea
                  rows={3}
                  value={mailBody}
                  onChange={(e) => setMailBody(e.target.value)}
                  placeholder="Email message..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                />
                <button
                  type="button"
                  disabled={!mailTo || !mailSubject}
                  onClick={() =>
                    confirmAndRun({
                      title: `Send Email to ${mailTo}?`,
                      description: `Confirm sending Gmail message with subject "${mailSubject}" to ${mailTo}?`,
                      confirmLabel: 'Send Email',
                      execute: async (t) => {
                        const rawEmail = [
                          `To: ${mailTo}`,
                          `Subject: ${mailSubject}`,
                          'Content-Type: text/plain; charset=utf-8',
                          '',
                          mailBody,
                        ].join('\r\n');
                        const encoded = btoa(unescape(encodeURIComponent(rawEmail)))
                          .replace(/\+/g, '-')
                          .replace(/\//g, '_')
                          .replace(/=+$/, '');
                        await fetchJson(
                          'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
                          t,
                          { method: 'POST', body: JSON.stringify({ raw: encoded }) }
                        );
                        setMailTo('');
                        setMailSubject('');
                        setMailBody('');
                        setStatusMessage('Email dispatched via Gmail!');
                      },
                    })
                  }
                  className="w-full iois-btn bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send via Gmail</span>
                </button>
              </div>
            </div>
          )}

          {activeService === 'calendar' && (
            <div className="space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  placeholder="Event summary"
                />
                <button
                  type="button"
                  onClick={() =>
                    confirmAndRun({
                      title: 'Create Calendar Event?',
                      description: `Schedule "${eventTitle}" for 1 hour from now on your primary Google Calendar?`,
                      confirmLabel: 'Schedule Event',
                      execute: async (t) => {
                        const start = new Date(Date.now() + 3600000);
                        const end = new Date(start.getTime() + 3600000);
                        await fetchJson(
                          'https://www.googleapis.com/calendar/v3/calendars/primary/events',
                          t,
                          {
                            method: 'POST',
                            body: JSON.stringify({
                              summary: eventTitle,
                              start: { dateTime: start.toISOString() },
                              end: { dateTime: end.toISOString() },
                            }),
                          }
                        );
                        setStatusMessage(`Calendar event "${eventTitle}" created!`);
                      },
                    })
                  }
                  className="iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white"
                >
                  Add Event
                </button>
              </div>
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                {events.map((ev) => (
                  <div key={ev.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white break-words">{ev.summary}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0">{ev.start}</span>
                  </div>
                ))}
                {events.length === 0 && (
                  <div className="p-6 text-center text-slate-400">No upcoming calendar events found.</div>
                )}
              </div>
            </div>
          )}

          {activeService === 'tasks' && (
            <div className="space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  placeholder="New Google Task title..."
                />
                <button
                  type="button"
                  disabled={!newTaskTitle.trim()}
                  onClick={() =>
                    confirmAndRun({
                      title: 'Add Google Task?',
                      description: `Add task "${newTaskTitle}" to your default Google Tasks list?`,
                      confirmLabel: 'Add Task',
                      execute: async (t) => {
                        await fetchJson(
                          'https://tasks.googleapis.com/tasks/v1/lists/@default/tasks',
                          t,
                          { method: 'POST', body: JSON.stringify({ title: newTaskTitle }) }
                        );
                        setNewTaskTitle('');
                        setStatusMessage('Google Task added!');
                      },
                    })
                  }
                  className="iois-btn bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white"
                >
                  Create Task
                </button>
              </div>
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                {taskItems.map((tk) => (
                  <div key={tk.id} className="p-3.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white truncate">{tk.title}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0">{tk.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeService === 'chat' && (
            <div className="space-y-4 text-xs">
              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="font-bold text-slate-900 dark:text-white">Google Chat Spaces ({chatSpaces.length})</div>
                <select
                  value={chatSpaceName}
                  onChange={(e) => setChatSpaceName(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                >
                  {chatSpaces.map((sp) => (
                    <option key={sp.name} value={sp.name}>
                      {sp.displayName}
                    </option>
                  ))}
                </select>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={chatMsgText}
                    onChange={(e) => setChatMsgText(e.target.value)}
                    placeholder="Message to Google Chat space..."
                    className="flex-1 min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                  <button
                    type="button"
                    disabled={!chatSpaceName || !chatMsgText.trim()}
                    onClick={() =>
                      confirmAndRun({
                        title: 'Send Google Chat Message?',
                        description: `Post message "${chatMsgText}" to ${chatSpaceName}?`,
                        confirmLabel: 'Send Message',
                        execute: async (t) => {
                          await fetchJson(
                            `https://chat.googleapis.com/v1/${chatSpaceName}/messages`,
                            t,
                            { method: 'POST', body: JSON.stringify({ text: chatMsgText }) }
                          );
                          setChatMsgText('');
                          setStatusMessage('Sent message to Google Chat space!');
                        },
                      })
                    }
                    className="iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 disabled:opacity-50 text-white"
                  >
                    Post
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeService === 'meet' && (
            <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
              <div className="font-bold text-slate-900 dark:text-white text-sm">Instant Google Meet Space</div>
              <p className="text-slate-600 dark:text-slate-300">
                Create a live Google Meet room link for team payouts or creator onboarding sessions.
              </p>
              <button
                type="button"
                onClick={() =>
                  confirmAndRun({
                    title: 'Create Google Meet Space?',
                    description: 'Create a new Google Meet conference space under your Google account?',
                    confirmLabel: 'Create Meeting',
                    execute: async (t) => {
                      const space = await fetchJson(
                        'https://meet.googleapis.com/v2/spaces',
                        t,
                        { method: 'POST', body: JSON.stringify({}) }
                      );
                      setMeetLink(space.meetingUri || space.name);
                      setStatusMessage('Google Meet room created!');
                    },
                  })
                }
                className="iois-btn bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Create Instant Meet Link
              </button>
              {meetLink && (
                <div className="p-3 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-700 rounded-xl font-mono text-emerald-700 dark:text-emerald-300 break-all">
                  Meeting URI: {meetLink}
                </div>
              )}
            </div>
          )}

          {activeService === 'contacts' && (
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {contacts.map((c) => (
                <div key={c.resourceName} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white truncate">{c.name}</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400 truncate">{c.email}</span>
                </div>
              ))}
              {contacts.length === 0 && (
                <div className="p-6 text-center text-slate-400">No Google Contacts returned.</div>
              )}
            </div>
          )}

          {activeService === 'classroom' && (
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {courses.map((c) => (
                <div key={c.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white truncate">{c.name}</span>
                  <span className="text-slate-500 dark:text-slate-400 shrink-0">{c.section || 'Active Course'}</span>
                </div>
              ))}
              {courses.length === 0 && (
                <div className="p-6 text-center text-slate-400">No Google Classroom courses found.</div>
              )}
            </div>
          )}
        </div>
      )}

      </div>

      {/* Mandatory Explicit Confirmation Dialog for Mutating Workspace API Calls */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
          <div className="iois-card max-w-md w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{pendingAction.title}</h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 break-words">{pendingAction.description}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="iois-btn bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void executePendingAction()}
                className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                {pendingAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
