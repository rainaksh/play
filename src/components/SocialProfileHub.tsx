import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCheck,
  CheckCircle2,
  Crown,
  Edit3,
  Globe,
  Heart,
  ImagePlus,
  MessageCircle,
  Paperclip,
  Plus,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DirectChatMessage,
  FriendRecord,
  FriendRelationshipTag,
  GlobalChatMessage,
  GuildFamilyRecord,
  MomentPost,
  StoryItem,
  UserProfile,
} from '../types';
import { LiveApi } from '../lib/realtimeClient';
import { getAvatarFrameClass } from '../utils/avatarStudio';
import { soundEngine } from '../utils/sound';

const RELATIONSHIP_TAGS: FriendRelationshipTag[] = [
  'CP Partner',
  'Bestie',
  'Squad Bro',
  'Mentor',
  'Guild Mate',
];

const GUILD_EMBLEMS = ['🔥', '🛡️', '👑', '⚡', '🐉', '💎'];

interface SocialProfileHubProps {
  user: UserProfile;
  bio: string;
  city: string;
  coverGradient: string;
  equippedRingName: string | null;
  onUpdateProfileDetails: (updates: {
    name: string;
    bio: string;
    city: string;
    coverGradient: string;
    freeFireUid?: string;
    pubgBgmiId?: string;
    wePlayId?: string;
  }) => void;
  onUpdateAvatar: (newAvatarUrl: string) => void;
  friends: FriendRecord[];
  onAcceptFriend: (id: string) => void;
  onAddFriend: (id: string) => void;
  onDeleteFriend: (id: string) => void;
  onSetFriendTag?: (friendId: string, tag: FriendRelationshipTag | '') => Promise<void>;
  moments: MomentPost[];
  onCreateMoment: (
    post: Omit<MomentPost, 'id' | 'createdAt' | 'likes' | 'likedByMe' | 'comments'>
  ) => void;
  onToggleLikeMoment: (postId: string) => void;
  onCommentMoment: (postId: string, text: string) => void;
  onDeleteMoment: (postId: string) => void;
  stories: StoryItem[];
  onCreateStory: (payload: {
    caption: string;
    bgGradient: string;
    imageUrl?: string;
  }) => Promise<void>;
  directMessages: DirectChatMessage[];
  onSendDirectMessage: (
    toUid: string,
    text: string,
    attachmentUrl?: string,
    attachmentName?: string
  ) => Promise<void>;
  globalChatMessages?: GlobalChatMessage[];
  onSendGlobalChat?: (
    text: string,
    attachmentUrl?: string,
    attachmentName?: string
  ) => Promise<void>;
  guilds?: GuildFamilyRecord[];
  onRefreshGuilds?: () => Promise<void>;
  onOpenGiftForFriend: (friend: FriendRecord) => void;
}

const COVER_OPTIONS = [
  'from-slate-900 via-emerald-900 to-slate-900',
  'from-indigo-900 via-slate-900 to-emerald-800',
  'from-rose-900 via-slate-900 to-amber-900',
  'from-sky-900 via-slate-900 to-indigo-900',
];

const STORY_GRADIENTS = [
  'from-emerald-600 via-teal-700 to-slate-900',
  'from-rose-600 via-pink-700 to-indigo-900',
  'from-amber-500 via-orange-600 to-rose-800',
  'from-sky-600 via-blue-700 to-slate-900',
];

export const SocialProfileHub: React.FC<SocialProfileHubProps> = ({
  user,
  bio,
  city,
  coverGradient,
  equippedRingName,
  onUpdateProfileDetails,
  onUpdateAvatar,
  friends,
  onAcceptFriend,
  onAddFriend,
  onDeleteFriend,
  onSetFriendTag,
  moments,
  onCreateMoment,
  onToggleLikeMoment,
  onCommentMoment,
  onDeleteMoment,
  stories,
  onCreateStory,
  directMessages,
  onSendDirectMessage,
  globalChatMessages = [],
  onSendGlobalChat,
  guilds = [],
  onRefreshGuilds,
  onOpenGiftForFriend,
}) => {
  const [subTab, setSubTab] = useState<'feed' | 'friends' | 'guild' | 'chat'>('feed');
  const [chatChannel, setChatChannel] = useState<'global' | 'dm'>('dm');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState(user.name);
  const [editBio, setEditBio] = useState(bio);
  const [editCity, setEditCity] = useState(city);
  const [editCover, setEditCover] = useState(coverGradient);
  const [editFreeFireUid, setEditFreeFireUid] = useState(user.freeFireUid || '');
  const [editPubgBgmiId, setEditPubgBgmiId] = useState(user.pubgBgmiId || '');
  const [editWePlayId, setEditWePlayId] = useState(user.wePlayId || '');
  const [avatarNotice, setAvatarNotice] = useState<string | null>(null);

  // Moments Composer
  const [postText, setPostText] = useState('');
  const [postMood, setPostMood] = useState('Feeling Happy 😊');
  const [postImage, setPostImage] = useState<string | undefined>(undefined);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [friendToDelete, setFriendToDelete] = useState<FriendRecord | null>(null);

  // Stories (24h)
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [storyCaption, setStoryCaption] = useState('');
  const [storyGradient, setStoryGradient] = useState(STORY_GRADIENTS[0]);
  const [activeStory, setActiveStory] = useState<StoryItem | null>(null);

  // Live Player Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<FriendRecord[] | null>(null);
  const [searchingPlayers, setSearchingPlayers] = useState(false);

  // Global & 1:1 Direct Chat + File Attachment Sharing
  const [selectedChatPartnerId, setSelectedChatPartnerId] = useState<string | null>(null);
  const [dmInput, setDmInput] = useState('');
  const [globalInput, setGlobalInput] = useState('');
  const [chatAttachment, setChatAttachment] = useState<{ url: string; name: string } | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatFileInputRef = useRef<HTMLInputElement | null>(null);

  // Family / Guild State
  const [localGuilds, setLocalGuilds] = useState<GuildFamilyRecord[]>(guilds);
  const [guildNameInput, setGuildNameInput] = useState('');
  const [guildTagInput, setGuildTagInput] = useState('');
  const [guildEmblemInput, setGuildEmblemInput] = useState(GUILD_EMBLEMS[0]);
  const [guildMottoInput, setGuildMottoInput] = useState('');
  const [guildMessages, setGuildMessages] = useState<GlobalChatMessage[]>([]);
  const [guildChatInput, setGuildChatInput] = useState('');
  const [guildFeedback, setGuildFeedback] = useState<string | null>(null);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const momentImgRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLocalGuilds(guilds);
  }, [guilds]);

  const myGuild = useMemo(
    () =>
      localGuilds.find(
        (g) => g.id === user.familyId || g.memberUids.includes(user.id)
      ) || null,
    [localGuilds, user.familyId, user.id]
  );

  useEffect(() => {
    if (subTab === 'guild') {
      LiveApi.getGuilds()
        .then((res) => setLocalGuilds(res.guilds || []))
        .catch(() => {});
    }
  }, [subTab]);

  useEffect(() => {
    if (subTab === 'guild' && myGuild) {
      LiveApi.getGuildChat(myGuild.id)
        .then((res) => setGuildMessages(res.messages || []))
        .catch(() => {});
    }
  }, [subTab, myGuild]);

  const confirmedFriends = friends.filter((f) => f.relationship === 'friend');
  const incomingRequests = friends.filter((f) => f.relationship === 'incoming_request');
  const outgoingRequests = friends.filter((f) => f.relationship === 'outgoing_request');
  const suggestedPlayers = friends.filter((f) => f.relationship === 'suggested');

  // Auto-select first available partner when switching to WhatsApp chat tab
  useEffect(() => {
    if (subTab === 'chat' && !selectedChatPartnerId) {
      const first = confirmedFriends[0] || friends[0];
      if (first) setSelectedChatPartnerId(first.id);
    }
  }, [subTab, selectedChatPartnerId, confirmedFriends, friends]);

  // Live Telegram-style player directory search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(() => {
      setSearchingPlayers(true);
      LiveApi.searchPlayers(user.id, q)
        .then((res) => setSearchResults(res.players || []))
        .catch(() => setSearchResults([]))
        .finally(() => setSearchingPlayers(false));
    }, 260);
    return () => clearTimeout(timer);
  }, [searchQuery, user.id]);

  const chatPartners = useMemo(() => {
    const map = new Map<string, FriendRecord>();
    friends.forEach((f) => map.set(f.id, f));
    return Array.from(map.values());
  }, [friends]);

  const activePartner = useMemo(
    () => chatPartners.find((p) => p.id === selectedChatPartnerId) || null,
    [chatPartners, selectedChatPartnerId]
  );

  const activeThreadMessages = useMemo(() => {
    if (!selectedChatPartnerId) return [];
    return directMessages.filter(
      (m) =>
        (m.fromUid === user.id && m.toUid === selectedChatPartnerId) ||
        (m.fromUid === selectedChatPartnerId && m.toUid === user.id)
    );
  }, [directMessages, user.id, selectedChatPartnerId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThreadMessages.length, selectedChatPartnerId]);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 160;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const size = Math.min(img.width, img.height);
        ctx.drawImage(
          img,
          (img.width - size) / 2,
          (img.height - size) / 2,
          size,
          size,
          0,
          0,
          160,
          160
        );
        onUpdateAvatar(canvas.toDataURL('image/jpeg', 0.84));
        setAvatarNotice('Profile photo updated & synced live!');
        soundEngine.playChime();
        setTimeout(() => setAvatarNotice(null), 3500);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleMomentImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 640;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPostImage(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handlePublishMoment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim() && !postImage) return;
    onCreateMoment({
      authorId: user.id,
      authorShortId: user.shortUserId,
      authorName: user.name,
      authorAvatar: user.avatarUrl,
      content: postText.trim(),
      mood: postMood,
      imageUrl: postImage,
    });
    setPostText('');
    setPostImage(undefined);
    soundEngine.playChime();
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfileDetails({
      name: editName.trim() || user.name,
      bio: editBio.trim(),
      city: editCity.trim(),
      coverGradient: editCover,
      freeFireUid: editFreeFireUid.trim(),
      pubgBgmiId: editPubgBgmiId.trim(),
      wePlayId: editWePlayId.trim(),
    });
    setIsEditingProfile(false);
    soundEngine.playChime();
  };

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyCaption.trim()) return;
    await onCreateStory({
      caption: storyCaption.trim(),
      bgGradient: storyGradient,
    });
    setStoryCaption('');
    setStoryComposerOpen(false);
    soundEngine.playChime();
  };

  const handleChatFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxW = 480;
          const scale = Math.min(1, maxW / img.width);
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setChatAttachment({ url: canvas.toDataURL('image/jpeg', 0.78), name: file.name });
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    } else if (file.size <= 350_000) {
      const reader = new FileReader();
      reader.onload = () => {
        setChatAttachment({ url: String(reader.result || ''), name: file.name });
      };
      reader.readAsDataURL(file);
    } else {
      setChatAttachment({ url: '', name: `${file.name} (${Math.round(file.size / 1024)}KB)` });
    }
    e.target.value = '';
  };

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChatPartnerId || (!dmInput.trim() && !chatAttachment)) return;
    const txt = dmInput.trim() || `Shared ${chatAttachment?.name || 'attachment'}`;
    const att = chatAttachment;
    setDmInput('');
    setChatAttachment(null);
    soundEngine.playMessage();
    await onSendDirectMessage(selectedChatPartnerId, txt, att?.url || undefined, att?.name);
  };

  const handleSendGlobal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalInput.trim() && !chatAttachment) return;
    const txt = globalInput.trim() || `Shared ${chatAttachment?.name || 'attachment'}`;
    const att = chatAttachment;
    setGlobalInput('');
    setChatAttachment(null);
    soundEngine.playMessage();
    if (onSendGlobalChat) {
      await onSendGlobalChat(txt, att?.url || undefined, att?.name);
    } else {
      await LiveApi.sendGlobalChat({
        userId: user.id,
        shortUserId: user.shortUserId,
        username: user.username,
        senderName: user.name,
        senderAvatar: user.avatarUrl,
        text: txt,
        attachmentUrl: att?.url || undefined,
        attachmentName: att?.name,
      }).catch(() => {});
    }
  };

  const handleCreateGuild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guildNameInput.trim()) return;
    setGuildFeedback(null);
    try {
      const res = await LiveApi.createGuild({
        ownerUid: user.id,
        name: guildNameInput.trim(),
        tag: guildTagInput.trim() || guildNameInput.trim().slice(0, 4).toUpperCase(),
        emblem: guildEmblemInput,
        motto: guildMottoInput.trim(),
      });
      setGuildNameInput('');
      setGuildTagInput('');
      setGuildMottoInput('');
      setGuildFeedback(`Created Family/Guild "${res.guild.name}"!`);
      const fresh = await LiveApi.getGuilds();
      setLocalGuilds(fresh.guilds || []);
      await onRefreshGuilds?.();
      soundEngine.playCashSound();
    } catch (err) {
      setGuildFeedback(err instanceof Error ? err.message : 'Unable to create guild.');
    }
  };

  const handleJoinGuild = async (guildId: string) => {
    try {
      await LiveApi.joinGuild(guildId, user.id);
      const fresh = await LiveApi.getGuilds();
      setLocalGuilds(fresh.guilds || []);
      await onRefreshGuilds?.();
      soundEngine.playChime();
      setGuildFeedback('Joined Guild!');
    } catch (err) {
      setGuildFeedback(err instanceof Error ? err.message : 'Unable to join guild.');
    }
  };

  const handleLeaveGuild = async (guildId: string) => {
    try {
      await LiveApi.leaveGuild(guildId, user.id);
      const fresh = await LiveApi.getGuilds();
      setLocalGuilds(fresh.guilds || []);
      await onRefreshGuilds?.();
      soundEngine.playClick();
      setGuildFeedback('Left Guild.');
    } catch {
      // ignore
    }
  };

  const handleSendGuildChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myGuild || (!guildChatInput.trim() && !chatAttachment)) return;
    const txt = guildChatInput.trim() || `Shared ${chatAttachment?.name || 'attachment'}`;
    const att = chatAttachment;
    setGuildChatInput('');
    setChatAttachment(null);
    soundEngine.playMessage();
    try {
      const res = await LiveApi.sendGuildChat(myGuild.id, {
        userId: user.id,
        senderName: user.name,
        senderAvatar: user.avatarUrl,
        text: txt,
        attachmentUrl: att?.url || undefined,
        attachmentName: att?.name,
      });
      setGuildMessages((prev) => [...prev.filter((m) => m.id !== res.message.id), res.message]);
    } catch {
      // ignore
    }
  };

  const openChatWith = (player: FriendRecord) => {
    soundEngine.playClick();
    setChatChannel('dm');
    setSelectedChatPartnerId(player.id);
    setSubTab('chat');
  };

  const displayedDirectory = searchResults !== null ? searchResults : suggestedPlayers;

  return (
    <div className="space-y-5 overflow-x-hidden">
      {/* Cover + Avatar Header Card */}
      <div className="iois-card overflow-hidden">
        <div className={`h-32 sm:h-40 bg-gradient-to-r ${coverGradient} relative`}>
          <div className="absolute bottom-3 right-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditName(user.name);
                setEditBio(bio);
                setEditCity(city);
                setEditCover(coverGradient);
                setEditFreeFireUid(user.freeFireUid || '');
                setEditPubgBgmiId(user.pubgBgmiId || '');
                setEditWePlayId(user.wePlayId || '');
                setIsEditingProfile(true);
              }}
              className="iois-btn bg-white/95 dark:bg-slate-900/90 hover:bg-white text-slate-900 dark:text-white border border-slate-200/80 dark:border-slate-700 shadow-sm"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Profile</span>
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-6 pb-5 -mt-12 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
            <div className="relative w-24 h-24 shrink-0">
              <img
                src={user.avatarUrl}
                alt={user.name}
                className={`w-24 h-24 rounded-2xl object-cover shadow-md bg-slate-100 dark:bg-slate-800 ${getAvatarFrameClass(
                  user.avatarFrame
                )}`}
              />
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                title="Change profile photo"
                className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white border-2 border-white dark:border-slate-900 flex items-center justify-center shadow-sm"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>

            <div className="pt-2 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white truncate">{user.name}</h2>
                {user.isEmailVerified && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified
                  </span>
                )}
                {equippedRingName && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-300">
                    <Crown className="w-3.5 h-3.5" /> {equippedRingName}
                  </span>
                )}
                {myGuild && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                    <span>{myGuild.emblem}</span>
                    <span>[{myGuild.tag}] {myGuild.name}</span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
                <span className="font-bold text-slate-900 dark:text-white">{user.shortUserId}</span>
                <span>·</span>
                <span>Room {user.fixedRoomId}</span>
                {user.username && (
                  <>
                    <span>·</span>
                    <span>@{user.username}</span>
                  </>
                )}
                <span>·</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  LVL {user.level} ({user.xp.toLocaleString()} XP)
                </span>
                <span>·</span>
                <span className="font-bold text-rose-600 dark:text-rose-400">
                  ♥ {user.charmPoints.toLocaleString()} Charms
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 break-words">{bio}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {city} · {user.gamesWon} Wins / {user.gamesPlayed} Matches · {confirmedFriends.length} Friends · {moments.length} Moments
              </p>
              {(user.freeFireUid || user.pubgBgmiId || user.wePlayId) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">
                  {user.freeFireUid && <span>FF UID: {user.freeFireUid}</span>}
                  {user.pubgBgmiId && <span>BGMI: {user.pubgBgmiId}</span>}
                  {user.wePlayId && <span>IOIS: {user.wePlayId}</span>}
                </div>
              )}
            </div>
          </div>

          {/* Single-Line Scrollable Subnav */}
          <div className="iois-tab-strip-light scrollbar-none max-w-full self-start lg:self-end shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSubTab('feed');
              }}
              className={`iois-tab-btn ${
                subTab === 'feed'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Moments
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSubTab('friends');
              }}
              className={`iois-tab-btn ${
                subTab === 'friends'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Friends ({confirmedFriends.length})</span>
              {incomingRequests.length > 0 && (
                <span className="bg-rose-500 text-white text-[10px] px-1.5 rounded-full">
                  {incomingRequests.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSubTab('guild');
              }}
              className={`iois-tab-btn ${
                subTab === 'guild'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Family / Guild</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSubTab('chat');
              }}
              className={`iois-tab-btn ${
                subTab === 'chat'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Chat &amp; Global</span>
            </button>
          </div>
        </div>

        {avatarNotice && (
          <div className="mx-4 sm:mx-6 mb-4 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{avatarNotice}</span>
          </div>
        )}
      </div>

      {/* Edit Profile Panel */}
      {isEditingProfile && (
        <form
          onSubmit={handleSaveProfile}
          className="iois-card p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Edit Facebook-Style Profile</h3>
            <button
              type="button"
              onClick={() => setIsEditingProfile(false)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Display Name:</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">City / Location:</label>
              <input
                type="text"
                value={editCity}
                onChange={(e) => setEditCity(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Profile Bio:</label>
            <textarea
              rows={2}
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Free Fire UID:
              </label>
              <input
                type="text"
                value={editFreeFireUid}
                onChange={(e) => setEditFreeFireUid(e.target.value)}
                placeholder="e.g. 1849203812"
                maxLength={32}
                className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                BGMI / PUBG ID:
              </label>
              <input
                type="text"
                value={editPubgBgmiId}
                onChange={(e) => setEditPubgBgmiId(e.target.value)}
                placeholder="e.g. 5120394857"
                maxLength={32}
                className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ioisplay Alt Tag:
              </label>
              <input
                type="text"
                value={editWePlayId}
                onChange={(e) => setEditWePlayId(e.target.value)}
                placeholder="e.g. IOI992014"
                maxLength={32}
                className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Cover Theme:</label>
            <div className="flex flex-wrap gap-2">
              {COVER_OPTIONS.map((grad) => (
                <button
                  key={grad}
                  type="button"
                  onClick={() => setEditCover(grad)}
                  className={`h-8 w-14 sm:w-16 rounded-lg bg-gradient-to-r ${grad} border-2 ${
                    editCover === grad ? 'border-emerald-500 scale-105' : 'border-transparent'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditingProfile(false)}
              className="iois-btn bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              Save Profile Changes
            </button>
          </div>
        </form>
      )}

      {/* TAB 1: Facebook Stories + Moments Timeline */}
      {subTab === 'feed' && (
        <div className="space-y-5">
          {/* 24-Hour Stories Strip */}
          <div className="iois-card p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                24-Hour Live Stories ({stories.length})
              </h3>
              <button
                type="button"
                onClick={() => setStoryComposerOpen((o) => !o)}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Story</span>
              </button>
            </div>

            {storyComposerOpen && (
              <form
                onSubmit={handlePublishStory}
                className="mb-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row gap-2 text-xs"
              >
                <input
                  type="text"
                  required
                  value={storyCaption}
                  onChange={(e) => setStoryCaption(e.target.value)}
                  placeholder="Share a quick 24h status or game highlight..."
                  className="flex-1 min-w-0 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  {STORY_GRADIENTS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setStoryGradient(g)}
                      className={`w-6 h-6 rounded-full bg-gradient-to-br ${g} border-2 ${
                        storyGradient === g ? 'border-slate-900 dark:border-white scale-110' : 'border-white dark:border-slate-700'
                      }`}
                    />
                  ))}
                  <button
                    type="submit"
                    className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    Share Story
                  </button>
                </div>
              </form>
            )}

            <div className="flex items-center gap-3 overflow-x-auto scrollbar-none pb-1">
              <button
                type="button"
                onClick={() => setStoryComposerOpen(true)}
                className="w-24 h-36 rounded-2xl border-2 border-dashed border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 flex flex-col items-center justify-center gap-2 shrink-0 text-emerald-800 dark:text-emerald-300 p-2 text-center"
              >
                <span className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                  <Plus className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-bold">Your Story</span>
              </button>

              {stories.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setActiveStory(st)}
                  className={`w-24 h-36 rounded-2xl bg-gradient-to-br ${st.bgGradient} text-white p-2.5 flex flex-col justify-between text-left shrink-0 shadow-sm hover:scale-[1.02] transition-transform`}
                >
                  <img
                    src={st.authorId === user.id ? user.avatarUrl : st.authorAvatar}
                    alt={st.authorName}
                    className="w-8 h-8 rounded-full object-cover border-2 border-emerald-400"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold line-clamp-2 opacity-90">
                      {st.caption}
                    </div>
                    <div className="text-[10px] font-bold truncate mt-1">
                      {st.authorName.split(' ')[0]}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Left Quick Friends Card */}
            <div className="iois-card p-5 space-y-4 h-fit">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Friends ({confirmedFriends.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setSubTab('friends')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  Find Players
                </button>
              </div>
              {confirmedFriends.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center space-y-2">
                  <p>No friends connected yet.</p>
                  <button
                    type="button"
                    onClick={() => setSubTab('friends')}
                    className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    Search Live Players
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {confirmedFriends.slice(0, 6).map((f) => (
                    <div
                      key={f.id}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center space-y-1.5 min-w-0"
                    >
                      <img
                        src={f.avatarUrl}
                        alt={f.name}
                        className="w-12 h-12 rounded-xl object-cover mx-auto"
                      />
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{f.name}</div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => openChatWith(f)}
                          className="flex-1 py-1 text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 hover:bg-emerald-200 text-emerald-900 dark:text-emerald-300 rounded-lg"
                        >
                          Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenGiftForFriend(f)}
                          className="flex-1 py-1 text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 text-amber-900 dark:text-amber-300 rounded-lg"
                        >
                          Gift
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Moments Composer + Timeline */}
            <div className="lg:col-span-2 space-y-4 min-w-0">
              <form
                onSubmit={handlePublishMoment}
                className="iois-card p-4 sm:p-5 space-y-3"
              >
                <div className="flex gap-3">
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <textarea
                    rows={2}
                    value={postText}
                    onChange={(e) => setPostText(e.target.value)}
                    placeholder={`What's on your mind, ${user.name.split(' ')[0]}? Share a live Moment...`}
                    className="flex-1 min-w-0 px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                  />
                </div>

                {postImage && (
                  <div className="relative inline-block">
                    <img
                      src={postImage}
                      alt="Attachment preview"
                      className="max-h-48 rounded-xl border border-slate-200 dark:border-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => setPostImage(undefined)}
                      className="absolute top-2 right-2 p-1 bg-slate-900/80 text-white rounded-full"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <input
                      ref={momentImgRef}
                      type="file"
                      accept="image/*"
                      onChange={handleMomentImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => momentImgRef.current?.click()}
                      className="iois-btn bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Photo</span>
                    </button>

                    <select
                      value={postMood}
                      onChange={(e) => setPostMood(e.target.value)}
                      className="px-2.5 py-2 text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200"
                    >
                      <option>Feeling Happy 😊</option>
                      <option>Winning Coins 🏆</option>
                      <option>Voice Lounge Vibe 🎤</option>
                      <option>Celebrating Combo 🔥</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    Post Moment
                  </button>
                </div>
              </form>

              {moments.length === 0 && (
                <div className="iois-card p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No moments posted yet. Publish the first live highlight above!
                </div>
              )}

              {moments.map((post) => (
                <div
                  key={post.id}
                  className="iois-card p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={post.authorId === user.id ? user.avatarUrl : post.authorAvatar}
                        alt={post.authorName}
                        className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {post.authorName}{' '}
                          {post.authorShortId && (
                            <span className="font-mono text-[10px] text-slate-400">
                              ({post.authorShortId})
                            </span>
                          )}{' '}
                          <span className="font-normal text-slate-500 dark:text-slate-400">· {post.mood}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {new Date(post.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    {post.authorId === user.id && (
                      <button
                        type="button"
                        onClick={() => onDeleteMoment(post.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg shrink-0"
                        title="Delete Moment"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {post.content && (
                    <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line break-words">
                      {post.content}
                    </p>
                  )}

                  {post.imageUrl && (
                    <img
                      src={post.imageUrl}
                      alt="Moment media"
                      className="w-full max-h-80 object-cover rounded-xl border border-slate-100 dark:border-slate-800"
                    />
                  )}

                  <div className="flex items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => onToggleLikeMoment(post.id)}
                      className={`flex items-center gap-1.5 font-semibold px-3 py-1.5 rounded-lg transition-colors ${
                        post.likedByMe
                          ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${post.likedByMe ? 'fill-rose-600' : ''}`} />
                      <span>Like ({post.likes})</span>
                    </button>
                    <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium">
                      <MessageCircle className="w-4 h-4" />
                      <span>{post.comments.length} Comments</span>
                    </span>
                  </div>

                  {post.comments.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {post.comments.map((c) => (
                        <div
                          key={c.id}
                          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-700 dark:text-slate-200 break-words"
                        >
                          <span className="font-bold text-slate-900 dark:text-white">{c.authorName}: </span>
                          <span>{c.text}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = (commentDrafts[post.id] || '').trim();
                      if (!text) return;
                      onCommentMoment(post.id, text);
                      setCommentDrafts((d) => ({ ...d, [post.id]: '' }));
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={commentDrafts[post.id] || ''}
                      onChange={(e) =>
                        setCommentDrafts((d) => ({ ...d, [post.id]: e.target.value }))
                      }
                      placeholder="Write a comment..."
                      className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white rounded-xl shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Telegram-style Search + Facebook Add / Confirm / Delete Friends */}
      {subTab === 'friends' && (
        <div className="space-y-5">
          {/* Live Search Bar */}
          <div className="iois-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search real players by @username, PLAYERRK01 ID, name, or city..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium shrink-0">
              {searchingPlayers
                ? 'Searching directory...'
                : `${friends.length} registered players visible`}
            </span>
          </div>

          {incomingRequests.length > 0 && (
            <div className="iois-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Friend Requests ({incomingRequests.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/60 flex items-center justify-between gap-3 min-w-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={req.avatarUrl}
                        alt={req.name}
                        className="w-12 h-12 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{req.name}</div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {req.shortUserId || req.id}
                          {req.username ? ` · @${req.username}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onAcceptFriend(req.id);
                          soundEngine.playChime();
                        }}
                        className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Confirm</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFriendToDelete(req)}
                        className="iois-btn bg-slate-100 dark:bg-slate-700 hover:bg-rose-50 hover:text-rose-700 text-slate-700 dark:text-slate-200"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Confirmed Friends */}
          <div className="iois-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              All Friends ({confirmedFriends.length})
            </h3>
            {confirmedFriends.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No confirmed friends yet. Send a request to players below or share your invite ID {user.shortUserId}.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {confirmedFriends.map((f) => (
                  <div
                    key={f.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <img
                            src={f.avatarUrl}
                            alt={f.name}
                            className={`w-12 h-12 rounded-xl object-cover ${getAvatarFrameClass(
                              f.avatarFrame
                            )}`}
                          />
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                              f.status === 'online' || f.status === 'in_room'
                                ? 'bg-emerald-500'
                                : 'bg-slate-300'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1">
                            <span>{f.name}</span>
                            {f.ringEquipped && <Crown className="w-3 h-3 text-amber-500 shrink-0" />}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            {f.shortUserId || ''} {f.username ? `· @${f.username}` : ''}
                          </div>
                          {f.relationshipTag && (
                            <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                              <Sparkles className="w-2.5 h-2.5" />
                              {f.relationshipTag}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openChatWith(f)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-100 hover:bg-emerald-200 text-emerald-900 rounded-lg"
                        >
                          Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenGiftForFriend(f)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg"
                        >
                          Gift
                        </button>
                        <button
                          type="button"
                          onClick={() => setFriendToDelete(f)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg inline-flex items-center gap-1"
                        >
                          <UserMinus className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>

                    {/* Friend Relationship Tag Picker */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Relationship Tag:</span>
                      <select
                        value={f.relationshipTag || ''}
                        onChange={async (e) => {
                          const tag = e.target.value as FriendRelationshipTag | '';
                          if (onSetFriendTag) {
                            await onSetFriendTag(f.id, tag);
                          } else {
                            await LiveApi.setFriendRelationshipTag(user.id, f.id, tag).catch(() => {});
                          }
                          soundEngine.playClick();
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold"
                      >
                        <option value="">None (Friend)</option>
                        {RELATIONSHIP_TAGS.map((tag) => (
                          <option key={tag} value={tag}>
                            {tag}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending Sent Requests */}
          {outgoingRequests.length > 0 && (
            <div className="iois-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Sent Requests ({outgoingRequests.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {outgoingRequests.map((s) => (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/60 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={s.avatarUrl}
                        alt={s.name}
                        className="w-10 h-10 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{s.name}</div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">Request Pending</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteFriend(s.id)}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 dark:bg-slate-700 hover:bg-rose-50 text-slate-700 dark:text-slate-200 hover:text-rose-700 rounded-lg shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Discover Registered Players */}
          <div className="iois-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {searchResults !== null ? 'Search Results' : 'Live Registered Players'}
            </h3>
            {displayedDirectory.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                {searchResults !== null
                  ? 'No registered players matched your search.'
                  : 'Invite friends with your ID or open a second browser session to connect live!'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {displayedDirectory.map((s) => (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/60 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={s.avatarUrl}
                          alt={s.name}
                          className="w-11 h-11 rounded-xl object-cover"
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-slate-900 ${
                            s.status === 'online' ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{s.name}</div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {s.shortUserId || ''}
                          {s.username ? ` · @${s.username}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{s.bio}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openChatWith(s)}
                        className="p-2 bg-slate-100 dark:bg-slate-700 hover:bg-emerald-50 text-slate-700 dark:text-slate-200 hover:text-emerald-700 rounded-lg"
                        title="Direct Message"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                      {s.relationship === 'suggested' && (
                        <button
                          type="button"
                          onClick={() => {
                            onAddFriend(s.id);
                            soundEngine.playChime();
                          }}
                          className="iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2.5: FAMILY / GUILD SYSTEM */}
      {subTab === 'guild' && (
        <div className="space-y-5">
          {guildFeedback && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-semibold">
              {guildFeedback}
            </div>
          )}

          {myGuild ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 iois-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-2xl shrink-0">
                      {myGuild.emblem}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        [{myGuild.tag}] {myGuild.name}
                      </div>
                      <div className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                        Level {myGuild.level} Guild · {myGuild.memberUids.length} Members
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLeaveGuild(myGuild.id)}
                    className="iois-btn bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-100"
                  >
                    Leave Guild
                  </button>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 break-words">{myGuild.motto}</p>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Guild Treasury XP</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {myGuild.xp.toLocaleString()} XP
                  </span>
                </div>
              </div>

              <div className="lg:col-span-7 iois-card overflow-hidden flex flex-col min-h-[360px]">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-indigo-500" />
                    <span>{myGuild.emblem} {myGuild.name} · Family Chat</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Live Guild Sync
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[280px]">
                  {guildMessages.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-400">
                      Say hi to your guildmates! Coordinate tournaments &amp; party rooms here.
                    </div>
                  ) : (
                    guildMessages.map((msg) => {
                      const isMine = (msg.userId || msg.senderUid) === user.id;
                      return (
                        <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-xs shadow-xs ${
                              isMine
                                ? 'bg-indigo-600 text-white rounded-br-sm'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                            }`}
                          >
                            {!isMine && (
                              <div className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 mb-0.5">
                                {msg.senderName} ({msg.shortUserId || msg.senderShortId || ''})
                              </div>
                            )}
                            <p className="leading-relaxed">{msg.text}</p>
                            {msg.attachmentUrl && msg.attachmentUrl.startsWith('data:image/') && (
                              <img
                                src={msg.attachmentUrl}
                                alt={msg.attachmentName || 'Shared'}
                                className="mt-2 max-h-40 rounded-lg border border-white/20"
                              />
                            )}
                            {msg.attachmentName && !msg.attachmentUrl?.startsWith('data:image/') && (
                              <div className="mt-1 px-2 py-1 rounded bg-black/15 text-[10px] font-mono">
                                📎 {msg.attachmentName}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form
                  onSubmit={handleSendGuildChat}
                  className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => chatFileInputRef.current?.click()}
                    title="Attach image or file"
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={guildChatInput}
                    onChange={(e) => setGuildChatInput(e.target.value)}
                    placeholder={`Message [${myGuild.tag}] squad...`}
                    className="flex-1 px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 dark:text-white rounded-xl focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold text-xs flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Create Guild Form */}
              <form
                onSubmit={handleCreateGuild}
                className="lg:col-span-5 iois-card p-5 space-y-3 text-xs"
              >
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-600" />
                  <span>Create a Family / Guild</span>
                </h3>
                <input
                  type="text"
                  required
                  value={guildNameInput}
                  onChange={(e) => setGuildNameInput(e.target.value)}
                  placeholder="Guild Name (e.g. Royal Strikers)"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={guildTagInput}
                    onChange={(e) => setGuildTagInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
                    placeholder="Tag (e.g. ROYAL)"
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                  <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
                    {GUILD_EMBLEMS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setGuildEmblemInput(em)}
                        className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center border shrink-0 ${
                          guildEmblemInput === em
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  value={guildMottoInput}
                  onChange={(e) => setGuildMottoInput(e.target.value)}
                  placeholder="Guild motto or squad rule..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                />
                <button
                  type="submit"
                  className="w-full iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  Create Guild (Free)
                </button>
              </form>

              {/* Browse & Join Guilds */}
              <div className="lg:col-span-7 iois-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Active Families &amp; Guilds ({localGuilds.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {localGuilds.map((g) => (
                    <div
                      key={g.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="text-2xl leading-none">{g.emblem}</span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            [{g.tag}] {g.name}
                          </div>
                          <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                            LVL {g.level} · {g.memberUids.length} Members
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                            {g.motto}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleJoinGuild(g.id)}
                        className="w-full py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white text-xs font-bold transition-colors"
                      >
                        Join Family
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Hidden shared chat attachment input */}
      <input
        ref={chatFileInputRef}
        type="file"
        onChange={handleChatFilePick}
        className="hidden"
      />

      {/* TAB 3: Global Chat + 1:1 Direct Messaging with File Sharing */}
      {subTab === 'chat' && (
        <div className="iois-card overflow-hidden grid grid-cols-1 md:grid-cols-3 min-h-[500px]">
          {/* Conversations List + Global Channel */}
          <div className="border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-2.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">ioisplay Live Chat</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Global Arena Chat &amp; 1:1 Messaging</p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-200/70 dark:bg-slate-900 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setChatChannel('global')}
                  className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors ${
                    chatChannel === 'global'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Global ({globalChatMessages.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChatChannel('dm')}
                  className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors ${
                    chatChannel === 'dm'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Direct ({directMessages.length})</span>
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px]">
              {chatPartners.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No other registered players yet. Share your invite link or try Global Chat!
                </div>
              ) : (
                chatPartners.map((partner) => {
                  const thread = directMessages.filter(
                    (m) =>
                      (m.fromUid === user.id && m.toUid === partner.id) ||
                      (m.fromUid === partner.id && m.toUid === user.id)
                  );
                  const lastMsg = thread[thread.length - 1];
                  const selected = chatChannel === 'dm' && selectedChatPartnerId === partner.id;
                  return (
                    <button
                      key={partner.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setChatChannel('dm');
                        setSelectedChatPartnerId(partner.id);
                      }}
                      className={`w-full p-3.5 flex items-center gap-3 text-left transition-colors ${
                        selected
                          ? 'bg-emerald-50 dark:bg-emerald-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <img
                          src={partner.avatarUrl}
                          alt={partner.name}
                          className={`w-11 h-11 rounded-xl object-cover ${getAvatarFrameClass(
                            partner.avatarFrame
                          )}`}
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                            partner.status === 'online' ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {partner.name}
                          </span>
                          {lastMsg && (
                            <span className="text-[10px] text-slate-400">
                              {new Date(lastMsg.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {lastMsg ? lastMsg.text : `${partner.shortUserId || ''} · Tap to message`}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Pane: Global Chat OR 1:1 DM Thread */}
          <div className="md:col-span-2 flex flex-col bg-slate-50/70 dark:bg-slate-950/50">
            {chatChannel === 'global' ? (
              <>
                <div className="p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                      <Globe className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">ioisplay Global Arena Chat</div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                        Real-time WebSocket Channel · File &amp; Photo Sharing Ready
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[360px]">
                  {globalChatMessages.length === 0 ? (
                    <div className="py-16 text-center text-xs text-slate-400">
                      Global Chat is live! Share a squad invite, screenshot, or say hello.
                    </div>
                  ) : (
                    globalChatMessages.map((msg) => {
                      const isMine = (msg.userId || msg.senderUid) === user.id;
                      return (
                        <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-xs shadow-xs ${
                              isMine
                                ? 'bg-emerald-600 text-white rounded-br-sm'
                                : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                            }`}
                          >
                            {!isMine && (
                              <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mb-0.5">
                                {msg.senderName} ({msg.shortUserId || msg.senderShortId || ''})
                              </div>
                            )}
                            <p className="leading-relaxed">{msg.text}</p>
                            {msg.attachmentUrl && msg.attachmentUrl.startsWith('data:image/') && (
                              <img
                                src={msg.attachmentUrl}
                                alt={msg.attachmentName || 'Attachment'}
                                className="mt-2 max-h-44 rounded-lg border border-white/20"
                              />
                            )}
                            {msg.attachmentName && !msg.attachmentUrl?.startsWith('data:image/') && (
                              <div className="mt-1 px-2 py-1 rounded bg-black/15 text-[10px] font-mono">
                                📎 {msg.attachmentName}
                              </div>
                            )}
                            <div
                              className={`text-[9px] mt-1 flex items-center justify-end gap-1 ${
                                isMine ? 'text-emerald-100' : 'text-slate-400'
                              }`}
                            >
                              <span>
                                {new Date(msg.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {chatAttachment && (
                  <div className="mx-3 mb-2 p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs">
                    <span className="truncate font-mono text-emerald-800 dark:text-emerald-300">
                      📎 {chatAttachment.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setChatAttachment(null)}
                      className="text-rose-600 font-bold ml-2"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <form
                  onSubmit={handleSendGlobal}
                  className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex gap-2"
                >
                  <button
                    type="button"
                    onClick={() => chatFileInputRef.current?.click()}
                    title="Attach image or file"
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={globalInput}
                    onChange={(e) => setGlobalInput(e.target.value)}
                    placeholder="Broadcast to ioisplay Global Chat..."
                    className="flex-1 px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 dark:text-white rounded-xl focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-xs flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            ) : activePartner ? (
              <>
                <div className="p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img
                      src={activePartner.avatarUrl}
                      alt={activePartner.name}
                      className={`w-10 h-10 rounded-xl object-cover ${getAvatarFrameClass(
                        activePartner.avatarFrame
                      )}`}
                    />
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <span>{activePartner.name}</span>
                        {activePartner.relationshipTag && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                            {activePartner.relationshipTag}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                        {activePartner.status === 'online' ? 'Online Now' : 'Offline'} ·{' '}
                        {activePartner.shortUserId}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenGiftForFriend(activePartner)}
                    className="px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl"
                  >
                    Send Gift
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[360px]">
                  {activeThreadMessages.length === 0 ? (
                    <div className="py-16 text-center text-xs text-slate-400">
                      Say hello to {activePartner.name}! Messages &amp; attachments deliver live over WebSocket.
                    </div>
                  ) : (
                    activeThreadMessages.map((msg) => {
                      const isMine = msg.fromUid === user.id;
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[78%] px-3.5 py-2 rounded-2xl text-xs shadow-xs ${
                              isMine
                                ? 'bg-emerald-600 text-white rounded-br-sm'
                                : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                            }`}
                          >
                            <p className="leading-relaxed">{msg.text}</p>
                            {msg.attachmentUrl && msg.attachmentUrl.startsWith('data:image/') && (
                              <img
                                src={msg.attachmentUrl}
                                alt={msg.attachmentName || 'Shared'}
                                className="mt-2 max-h-44 rounded-lg border border-white/20"
                              />
                            )}
                            {msg.attachmentName && !msg.attachmentUrl?.startsWith('data:image/') && (
                              <div className="mt-1 px-2 py-1 rounded bg-black/15 text-[10px] font-mono">
                                📎 {msg.attachmentName}
                              </div>
                            )}
                            <div
                              className={`text-[9px] mt-1 flex items-center justify-end gap-1 ${
                                isMine ? 'text-emerald-100' : 'text-slate-400'
                              }`}
                            >
                              <span>
                                {new Date(msg.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              {isMine && <CheckCheck className="w-3 h-3" />}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {chatAttachment && (
                  <div className="mx-3 mb-2 p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs">
                    <span className="truncate font-mono text-emerald-800 dark:text-emerald-300">
                      📎 {chatAttachment.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setChatAttachment(null)}
                      className="text-rose-600 font-bold ml-2"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <form
                  onSubmit={handleSendDm}
                  className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex gap-2"
                >
                  <button
                    type="button"
                    onClick={() => chatFileInputRef.current?.click()}
                    title="Attach image or file"
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={dmInput}
                    onChange={(e) => setDmInput(e.target.value)}
                    placeholder={`Message ${activePartner.name}...`}
                    className="flex-1 px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 dark:text-white rounded-xl focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-xs flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-400">
                Select a player on the left to start chatting live, or switch to Global Chat.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Story Full Viewer Modal */}
      {activeStory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85"
          onClick={() => setActiveStory(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`max-w-sm w-full h-[460px] rounded-3xl bg-gradient-to-br ${activeStory.bgGradient} text-white p-6 flex flex-col justify-between shadow-2xl border border-white/20`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src={activeStory.authorId === user.id ? user.avatarUrl : activeStory.authorAvatar}
                  alt={activeStory.authorName}
                  className="w-10 h-10 rounded-full object-cover border-2 border-emerald-400"
                />
                <div>
                  <div className="text-sm font-bold">{activeStory.authorName}</div>
                  <div className="text-[11px] opacity-80">
                    {new Date(activeStory.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveStory(null)}
                className="p-1.5 bg-white/15 hover:bg-white/25 rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="my-auto text-center text-lg font-extrabold leading-relaxed px-2">
              {activeStory.caption}
            </div>

            <div className="text-center text-[11px] opacity-75">
              Live 24-Hour Story · Auto-expires in 24h
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Deleting / Unfriending */}
      {friendToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="iois-card max-w-sm w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden p-5 shadow-2xl space-y-4">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Remove {friendToDelete.name}?
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Are you sure you want to remove {friendToDelete.name} from your friends list?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFriendToDelete(null)}
                className="iois-btn bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteFriend(friendToDelete.id);
                  setFriendToDelete(null);
                }}
                className="iois-btn bg-rose-600 hover:bg-rose-500 text-white"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
