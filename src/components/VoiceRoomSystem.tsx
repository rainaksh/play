import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Crown,
  DoorOpen,
  Eraser,
  Gift,
  Headphones,
  Heart,
  Lock,
  MessageCircle,
  Mic,
  MicOff,
  Music,
  Pause,
  Pencil,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Settings,
  Shield,
  Sparkles,
  Unlock,
  UserMinus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import stageMidnightBg from '../assets/images/voice_party_stage_1796489929679.jpg';
import type {
  LiveRoomSeat,
  ServerUserRecord,
  UserProfile,
  VoiceRoomCategory,
  VoiceRoomGiftEvent,
  VoiceRoomSummary,
  VoiceRoomTheme,
} from '../types';
import { LiveApi, realtimeHub, type RoomSnapshot } from '../lib/realtimeClient';
import { getAvatarFrameClass } from '../utils/avatarStudio';
import { soundEngine } from '../utils/sound';
import { resolvePlayerAvatar } from '../services/storage';

interface VoiceRoomSystemProps {
  user: UserProfile;
  coinsBalance: number;
  playerToken: string | null;
  initialRoomId?: string | null;
  onApplyServerUser: (serverUser: ServerUserRecord, token?: string) => void;
  onNotify: (
    title: string,
    message: string,
    type?: 'game' | 'reward' | 'social' | 'security' | 'campaign',
    opts?: { silent?: boolean }
  ) => void;
  onOpenGoldShop: () => void;
}

interface GiftCatalogEntry {
  id: string;
  name: string;
  icon: string;
  costCoins: number;
  charmBoost: number;
  badgeColor: string;
}

interface FloatingEmote {
  id: string;
  emoji: string;
  sender: string;
  leftPct: number;
}

interface OnlineTrackItem {
  id: string;
  title: string;
  artist: string;
  previewUrl: string;
  artworkUrl?: string;
}

const VOICE_GIFT_CATALOG: GiftCatalogEntry[] = [
  { id: 'rose', name: 'Red Rose', icon: '🌹', costCoins: 10, charmBoost: 15, badgeColor: 'from-rose-500 to-pink-500' },
  { id: 'mic_glow', name: 'Golden Mic', icon: '🎤', costCoins: 30, charmBoost: 45, badgeColor: 'from-amber-400 to-orange-500' },
  { id: 'perfume', name: 'Crystal Perfume', icon: '💎', costCoins: 60, charmBoost: 95, badgeColor: 'from-cyan-400 to-sky-500' },
  { id: 'crown', name: 'Party Crown', icon: '👑', costCoins: 150, charmBoost: 240, badgeColor: 'from-yellow-400 to-amber-500' },
  { id: 'supercar', name: 'Neon Supercar', icon: '🏎️', costCoins: 500, charmBoost: 850, badgeColor: 'from-emerald-400 to-teal-500' },
  { id: 'yacht', name: 'Royal Yacht', icon: '🛥️', costCoins: 1200, charmBoost: 2100, badgeColor: 'from-indigo-500 to-violet-600' },
];

const QUICK_REACTIONS = ['👏', '🔥', '😂', '❤️', '👑', '🎉', '🎤', '💎'];

const QUICK_CHAT_CHIPS = [
  'Hi everyone! 👋',
  'Open mic anyone? 🎤',
  'Great vibes! 🔥',
  'GG squad! 👑',
];

const CATEGORIES: Array<'All' | VoiceRoomCategory> = [
  'All',
  'Party Chat',
  'KTV Music',
  'Gaming Squad',
  'PK & Gifts',
  'Draw & Guess',
];

const THEME_OPTIONS: Array<{ id: VoiceRoomTheme; label: string; dot: string }> = [
  { id: 'sky', label: 'WePlay Sky', dot: 'bg-sky-400' },
  { id: 'sunset', label: 'KTV Rose', dot: 'bg-rose-400' },
  { id: 'emerald', label: 'Jade Lounge', dot: 'bg-emerald-400' },
  { id: 'midnight', label: 'Neon Stage', dot: 'bg-slate-800' },
];

const SKETCH_COLORS = ['#0f172a', '#ef4444', '#10b981', '#0ea5e9', '#f59e0b', '#a855f7', '#ffffff'];

export const VoiceRoomSystem: React.FC<VoiceRoomSystemProps> = ({
  user,
  coinsBalance,
  playerToken,
  initialRoomId,
  onApplyServerUser,
  onNotify,
  onOpenGoldShop,
}) => {
  const [rooms, setRooms] = useState<VoiceRoomSummary[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<'All' | VoiceRoomCategory>('All');
  const [showMobileRooms, setShowMobileRooms] = useState(false);

  const [currentRoomId, setCurrentRoomId] = useState<string>(() => {
    const clean = initialRoomId?.trim().toUpperCase();
    return clean && /^[A-Z0-9]{2,12}$/.test(clean) ? clean : 'GLOBAL';
  });
  const [snapshot, setSnapshot] = useState<RoomSnapshot>({
    roomId: 'GLOBAL',
    title: 'Global Party Lounge',
    category: 'Party Chat',
    announcement: 'Welcome to the Global WePlay Party Room! Hop on any open mic seat (0–8) or send gifts.',
    hostUid: 'system',
    hostName: 'RGN Host',
    theme: 'sky',
    lockedSeats: [],
    listenerCount: 1,
    seats: [],
    chatMessages: [],
    onlineUsers: 1,
    leaderboard: [],
  });

  const [roomIdInput, setRoomIdInput] = useState('');
  const [copiedRoomId, setCopiedRoomId] = useState(false);

  // Mic & WebAudio VAD state
  const [micMuted, setMicMuted] = useState(false);
  const [micPermissionState, setMicPermissionState] = useState<'idle' | 'active' | 'denied'>('idle');
  const [micStatusNote, setMicStatusNote] = useState<string | null>(null);
  const [localSpeaking, setLocalSpeaking] = useState(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadRafRef = useRef<number | null>(null);
  const lastSpeakingSentRef = useRef<boolean>(false);

  // Stage overlays & modals
  const [floatingEmotes, setFloatingEmotes] = useState<FloatingEmote[]>([]);
  const [activeGiftBanner, setActiveGiftBanner] = useState<VoiceRoomGiftEvent | null>(null);
  const [selectedSeatNum, setSelectedSeatNum] = useState<number | null>(null);
  const [showGiftDrawer, setShowGiftDrawer] = useState(false);
  const [giftTargetSeat, setGiftTargetSeat] = useState<LiveRoomSeat | null>(null);
  const [giftComboCount, setGiftComboCount] = useState(1);
  const [giftSending, setGiftSending] = useState(false);

  // Create / Host & Room Settings modal
  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  const [newRoomId, setNewRoomId] = useState('');
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomCategory, setNewRoomCategory] = useState<VoiceRoomCategory>('Party Chat');
  const [newRoomAnnouncement, setNewRoomAnnouncement] = useState('');
  const [newRoomTheme, setNewRoomTheme] = useState<VoiceRoomTheme>('sky');
  const [roomFormBusy, setRoomFormBusy] = useState(false);

  const [showRoomSettings, setShowRoomSettings] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editAnnouncement, setEditAnnouncement] = useState('');
  const [editCategory, setEditCategory] = useState<VoiceRoomCategory>('Party Chat');
  const [editTheme, setEditTheme] = useState<VoiceRoomTheme>('sky');

  // Right stage tabs: Chat / KTV Music / Draw & Guess
  const [rightTab, setRightTab] = useState<'chat' | 'music' | 'draw'>('chat');
  const [chatInput, setChatInput] = useState('');
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // KTV & DJ Music state
  const [musicQuery, setMusicQuery] = useState('bollywood party');
  const [musicResults, setMusicResults] = useState<OnlineTrackItem[]>([]);
  const [musicLoading, setMusicLoading] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<OnlineTrackItem | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.55);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Draw & Guess Canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [brushColor, setBrushColor] = useState('#0f172a');
  const [brushSize, setBrushSize] = useState(4);
  const [secretWord, setSecretWord] = useState<string | null>(null);
  const [wordCategory, setWordCategory] = useState<string | null>(null);
  const [usedWords, setUsedWords] = useState<string[]>([]);

  const mySeat = useMemo(
    () => snapshot.seats.find((s) => s.userId === user.id) || null,
    [snapshot.seats, user.id]
  );

  const canModerate = useMemo(() => {
    if (user.role === 'admin') return true;
    if (snapshot.hostUid && snapshot.hostUid === user.id) return true;
    if (user.fixedRoomId && user.fixedRoomId.toUpperCase() === currentRoomId) return true;
    return false;
  }, [user.role, user.id, user.fixedRoomId, snapshot.hostUid, currentRoomId]);

  const activeTheme: VoiceRoomTheme = snapshot.theme || 'sky';

  const loadRoomsDirectory = useCallback(async () => {
    try {
      const res = await LiveApi.getVoiceRooms();
      setRooms(res.rooms || []);
    } catch {
      // Non-blocking fallback
    } finally {
      setRoomsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialRoomId && /^[A-Z0-9]{2,12}$/.test(initialRoomId.trim().toUpperCase())) {
      setCurrentRoomId(initialRoomId.trim().toUpperCase());
    }
  }, [initialRoomId]);

  const spawnFloatingEmote = useCallback((emoji: string, sender: string) => {
    const id = `em_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const leftPct = 14 + Math.round(Math.random() * 72);
    setFloatingEmotes((prev) => [...prev.slice(-14), { id, emoji, sender, leftPct }]);
    window.setTimeout(() => {
      setFloatingEmotes((prev) => prev.filter((item) => item.id !== id));
    }, 2400);
  }, []);

  const drawSegment = useCallback(
    (x0: number, y0: number, x1: number, y1: number, color: string, size: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();
    },
    []
  );

  const playerTokenRef = useRef(playerToken);
  playerTokenRef.current = playerToken;
  const loadRoomsDirectoryRef = useRef(loadRoomsDirectory);
  loadRoomsDirectoryRef.current = loadRoomsDirectory;
  const spawnFloatingEmoteRef = useRef(spawnFloatingEmote);
  spawnFloatingEmoteRef.current = spawnFloatingEmote;
  const drawSegmentRef = useRef(drawSegment);
  drawSegmentRef.current = drawSegment;
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const onApplyServerUserRef = useRef(onApplyServerUser);
  onApplyServerUserRef.current = onApplyServerUser;
  const voiceSecondsRef = useRef(user.voiceRoomSeconds || 0);
  voiceSecondsRef.current = user.voiceRoomSeconds || 0;

  // Sync rooms directory & subscribe to live room WebSocket events
  useEffect(() => {
    void loadRoomsDirectoryRef.current();
    realtimeHub.identify(user.id, playerTokenRef.current);
    realtimeHub.send('room:join', { roomId: currentRoomId });

    const unsub = realtimeHub.subscribe((msg) => {
      if (msg.type === 'room:state' && msg.payload) {
        const snap = msg.payload as RoomSnapshot;
        if (!snap.roomId || snap.roomId === currentRoomId) {
          setSnapshot(snap);
        }
      } else if (msg.type === 'room:list' && msg.payload) {
        const p = msg.payload as { rooms?: VoiceRoomSummary[] };
        if (Array.isArray(p.rooms)) {
          setRooms(p.rooms);
        }
      } else if (msg.type === 'room:gift_event' && msg.payload) {
        const evt = msg.payload as VoiceRoomGiftEvent;
        if (evt.roomId === currentRoomId) {
          setActiveGiftBanner(evt);
          soundEngine.playCashSound();
          window.setTimeout(() => {
            setActiveGiftBanner((curr) => (curr?.id === evt.id ? null : curr));
          }, 4200);
        }
      } else if (msg.type === 'stage:emote' && msg.payload) {
        const p = msg.payload as { roomId?: string; emoji?: string; sender?: string };
        if ((!p.roomId || p.roomId === currentRoomId) && p.emoji) {
          spawnFloatingEmoteRef.current(p.emoji, p.sender || 'Player');
        }
      } else if (msg.type === 'sketch:stroke' && msg.payload) {
        const p = msg.payload as {
          roomId?: string;
          x0: number;
          y0: number;
          x1: number;
          y1: number;
          color: string;
          size: number;
        };
        if (!p.roomId || p.roomId === currentRoomId) {
          drawSegmentRef.current(p.x0, p.y0, p.x1, p.y1, p.color, p.size);
        }
      } else if (msg.type === 'sketch:clear' && msg.payload) {
        const p = msg.payload as { roomId?: string };
        if (!p.roomId || p.roomId === currentRoomId) {
          const canvas = canvasRef.current;
          if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx?.clearRect(0, 0, canvas.width, canvas.height);
          }
        }
      } else if (msg.type === 'room:error' && msg.payload) {
        const p = msg.payload as { error?: string };
        if (p.error) {
          onNotifyRef.current('Voice Room', p.error, 'social');
        }
      }
    });

    return () => {
      unsub();
    };
  }, [currentRoomId, user.id]);

  // Auto-scroll room chat when new messages arrive
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [snapshot.chatMessages.length]);

  const isSeatedOnMic = Boolean(mySeat);
  // Sync voiceRoomSeconds progression every 30s while seated on mic
  useEffect(() => {
    if (!isSeatedOnMic) return;
    const interval = window.setInterval(() => {
      const nextSeconds = voiceSecondsRef.current + 30;
      void LiveApi.syncProgression(user.id, { voiceRoomSeconds: nextSeconds })
        .then((res) => {
          if (res.user) onApplyServerUserRef.current(res.user);
        })
        .catch(() => {});
    }, 30000);
    return () => window.clearInterval(interval);
  }, [isSeatedOnMic, user.id]);

  // Clean up mic stream & audio player on unmount
  const stopMicCapture = useCallback(() => {
    if (vadRafRef.current) {
      cancelAnimationFrame(vadRafRef.current);
      vadRafRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setLocalSpeaking(false);
    setMicPermissionState('idle');
  }, []);

  useEffect(() => {
    return () => {
      stopMicCapture();
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
    };
  }, [stopMicCapture]);

  // Real microphone capture + voice activity level detector when seated and unmuted
  const startMicCapture = useCallback(
    async (seatNum: number) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setMicPermissionState('denied');
        setMicStatusNote('Browser microphone unavailable — seat voice active in listen mode.');
        return;
      }
      try {
        stopMicCapture();
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        localStreamRef.current = stream;
        setMicPermissionState('active');
        setMicStatusNote(null);

        const AudioContextCtor =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioContextCtor) {
          const ctx = new AudioContextCtor();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);

          let quietFrames = 0;
          const loop = () => {
            if (!localStreamRef.current) return;
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i += 1) sum += dataArray[i];
            const avg = sum / dataArray.length;
            const speakingNow = avg > 16;
            if (speakingNow) {
              quietFrames = 0;
              setLocalSpeaking(true);
              if (!lastSpeakingSentRef.current) {
                lastSpeakingSentRef.current = true;
                realtimeHub.send('room:seat_speaking', {
                  roomId: currentRoomId,
                  seatNumber: seatNum,
                  userId: user.id,
                  speaking: true,
                });
              }
            } else {
              quietFrames += 1;
              if (quietFrames > 14) {
                setLocalSpeaking(false);
                if (lastSpeakingSentRef.current) {
                  lastSpeakingSentRef.current = false;
                  realtimeHub.send('room:seat_speaking', {
                    roomId: currentRoomId,
                    seatNumber: seatNum,
                    userId: user.id,
                    speaking: false,
                  });
                }
              }
            }
            vadRafRef.current = requestAnimationFrame(loop);
          };
          vadRafRef.current = requestAnimationFrame(loop);
        }
      } catch {
        setMicPermissionState('denied');
        setMicStatusNote('Mic permission declined — you can stay on stage muted or allow mic in browser.');
      }
    },
    [currentRoomId, stopMicCapture, user.id]
  );

  useEffect(() => {
    if (!mySeat || mySeat.micMuted) {
      stopMicCapture();
      lastSpeakingSentRef.current = false;
    }
  }, [mySeat, stopMicCapture]);

  const handleJoinRoom = (targetRoomId: string) => {
    const clean = targetRoomId.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (clean.length < 2) {
      onNotify('Invalid Room ID', 'Enter 2–12 letters or digits (e.g. GLOBAL, KTV01, or your Room ID).', 'social');
      return;
    }
    soundEngine.playClick();
    stopMicCapture();
    setSelectedSeatNum(null);
    setCurrentRoomId(clean);
    setShowMobileRooms(false);
    setRoomIdInput('');
  };

  const handleClaimSeat = (seatNum: number) => {
    soundEngine.playClick();
    if (snapshot.lockedSeats?.includes(seatNum) && !canModerate) {
      onNotify('Seat Locked', `Mic #${seatNum} is locked by the room host.`, 'social');
      return;
    }
    const existing = snapshot.seats.find((s) => s.seatNumber === seatNum);
    if (existing && existing.userId !== user.id) {
      setSelectedSeatNum(seatNum);
      return;
    }
    setMicMuted(false);
    realtimeHub.send('room:seat_claim', {
      roomId: currentRoomId,
      seatNumber: seatNum,
      userId: user.id,
      shortUserId: user.shortUserId,
      username: user.username,
      occupantName: user.name,
      avatarUrl: user.avatarUrl,
      avatarFrame: user.avatarFrame,
      micMuted: false,
      level: user.level,
      charmPoints: user.charmPoints,
    });
    setSelectedSeatNum(null);
    void startMicCapture(seatNum);
  };

  const handleLeaveSeat = () => {
    soundEngine.playClick();
    stopMicCapture();
    realtimeHub.send('room:seat_leave', {
      roomId: currentRoomId,
      userId: user.id,
    });
    setSelectedSeatNum(null);
  };

  const handleToggleMyMic = () => {
    if (!mySeat) {
      // Auto-claim first open seat if listener taps Mic button
      const openSeat = [1, 2, 3, 4, 5, 6, 7, 8, 0].find(
        (n) =>
          !snapshot.seats.some((s) => s.seatNumber === n) &&
          !(snapshot.lockedSeats || []).includes(n)
      );
      if (openSeat !== undefined) {
        handleClaimSeat(openSeat);
      } else {
        onNotify('Stage Full', 'All 9 mic seats are currently full.', 'social');
      }
      return;
    }
    soundEngine.playClick();
    const nextMuted = !mySeat.micMuted;
    setMicMuted(nextMuted);
    realtimeHub.send('room:seat_mic', {
      roomId: currentRoomId,
      seatNumber: mySeat.seatNumber,
      userId: user.id,
      micMuted: nextMuted,
    });
    if (!nextMuted) {
      void startMicCapture(mySeat.seatNumber);
    } else {
      stopMicCapture();
    }
  };

  const handleToggleLockSeat = (seatNum: number) => {
    if (!canModerate) return;
    soundEngine.playClick();
    const currentlyLocked = snapshot.lockedSeats?.includes(seatNum) || false;
    realtimeHub.send('room:lock_seat', {
      roomId: currentRoomId,
      seatNumber: seatNum,
      userId: user.id,
      locked: !currentlyLocked,
    });
    setSelectedSeatNum(null);
  };

  const handleKickSeat = (seatNum: number) => {
    if (!canModerate) return;
    soundEngine.playClick();
    realtimeHub.send('room:kick_seat', {
      roomId: currentRoomId,
      seatNumber: seatNum,
      userId: user.id,
    });
    setSelectedSeatNum(null);
  };

  const handleSendChat = (textOverride?: string) => {
    const clean = (textOverride ?? chatInput).trim();
    if (!clean) return;
    soundEngine.playClick();
    realtimeHub.send('room:chat', {
      roomId: currentRoomId,
      sender: user.name,
      shortUserId: user.shortUserId,
      text: clean,
    });
    if (!textOverride) setChatInput('');
  };

  const handleSendEmote = (emoji: string) => {
    soundEngine.playClick();
    spawnFloatingEmote(emoji, user.name);
    realtimeHub.send('stage:emote', {
      roomId: currentRoomId,
      emoji,
      sender: user.name,
    });
  };

  const handleSendGift = async (gift: GiftCatalogEntry) => {
    const totalCost = gift.costCoins * giftComboCount;
    if (coinsBalance < totalCost) {
      onNotify('Not Enough Gold Coins', `Need ${totalCost} Gold Coins to send ${gift.name}. Top up in Gold Shop!`, 'reward');
      onOpenGoldShop();
      return;
    }
    const targetName = giftTargetSeat?.occupantName || snapshot.hostName || 'Party Stage';
    const targetUid = giftTargetSeat?.userId || (snapshot.hostUid !== 'system' ? snapshot.hostUid : undefined);
    setGiftSending(true);
    try {
      const res = await LiveApi.sendVirtualGift({
        fromUid: user.id,
        toUid: targetUid,
        toName: targetName,
        giftId: gift.id,
        giftName: gift.name,
        giftIcon: gift.icon,
        costCoins: gift.costCoins,
        charmBoost: gift.charmBoost,
        comboCount: giftComboCount,
      });
      if (res.user) {
        onApplyServerUser(res.user);
      }
      realtimeHub.send('room:gift_event', {
        roomId: currentRoomId,
        fromUid: user.id,
        fromName: user.name,
        toUid: targetUid,
        toName: targetName,
        giftId: gift.id,
        giftName: gift.name,
        giftIcon: gift.icon,
        costCoins: totalCost,
        comboCount: giftComboCount,
      });
      soundEngine.playCashSound();
      setShowGiftDrawer(false);
    } catch (err) {
      onNotify('Gift Failed', err instanceof Error ? err.message : 'Unable to send gift right now.', 'security');
    } finally {
      setGiftSending(false);
    }
  };

  const handleCreateRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const desiredTitle = newRoomTitle.trim() || `${user.name}'s Voice Party`;
    setRoomFormBusy(true);
    try {
      const res = await LiveApi.createVoiceRoom({
        roomId: newRoomId.trim().toUpperCase() || user.fixedRoomId,
        title: desiredTitle,
        category: newRoomCategory,
        announcement: newRoomAnnouncement.trim() || undefined,
        theme: newRoomTheme,
        userId: user.id,
        token: playerToken,
      });
      if (res.rooms) setRooms(res.rooms);
      if (res.room?.roomId) {
        setCurrentRoomId(res.room.roomId);
      }
      setShowCreateRoomModal(false);
      setNewRoomId('');
      setNewRoomTitle('');
      setNewRoomAnnouncement('');
      soundEngine.playChime();
      onNotify('Voice Room Live!', `Your party room ${res.room?.roomId || ''} is ready.`, 'social');
    } catch (err) {
      onNotify('Create Room Failed', err instanceof Error ? err.message : 'Could not create room.', 'security');
    } finally {
      setRoomFormBusy(false);
    }
  };

  const handleSaveRoomSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canModerate) return;
    realtimeHub.send('room:update_meta', {
      roomId: currentRoomId,
      userId: user.id,
      title: editTitle.trim() || snapshot.title,
      announcement: editAnnouncement.trim() || snapshot.announcement,
      category: editCategory,
      theme: editTheme,
    });
    setShowRoomSettings(false);
    soundEngine.playClick();
  };

  // Music search & player controls
  const handleSearchMusic = useCallback(async (queryText: string) => {
    setMusicLoading(true);
    try {
      const res = await LiveApi.searchMusicOnline(queryText);
      const tracks = (res.tracks || [])
        .filter((t) => Boolean(t.url))
        .map((t) => ({
          id: t.id,
          title: t.title,
          artist: t.artist,
          previewUrl: String(t.url),
          artworkUrl: t.artworkUrl,
        }));
      setMusicResults(tracks);
    } catch {
      setMusicResults([]);
    } finally {
      setMusicLoading(false);
    }
  }, []);

  useEffect(() => {
    if (rightTab === 'music' && musicResults.length === 0 && !musicLoading) {
      void handleSearchMusic(musicQuery);
    }
  }, [rightTab, musicResults.length, musicLoading, handleSearchMusic, musicQuery]);

  const handlePlayTrack = (track: OnlineTrackItem) => {
    soundEngine.playClick();
    if (currentTrack?.id === track.id && isMusicPlaying) {
      audioPlayerRef.current?.pause();
      setIsMusicPlaying(false);
      return;
    }
    setCurrentTrack(track);
    setIsMusicPlaying(true);
    window.setTimeout(() => {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.volume = musicVolume;
        void audioPlayerRef.current.play().catch(() => {
          setIsMusicPlaying(false);
        });
      }
    }, 30);
  };

  // Canvas Pointer Handlers for Draw & Guess
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (!pt) return;
    isDrawingRef.current = true;
    lastPointRef.current = pt;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const pt = getCanvasPoint(e);
    if (!pt) return;
    const prev = lastPointRef.current;
    drawSegment(prev.x, prev.y, pt.x, pt.y, brushColor, brushSize);
    realtimeHub.send('sketch:stroke', {
      roomId: currentRoomId,
      x0: Math.round(prev.x),
      y0: Math.round(prev.y),
      x1: Math.round(pt.x),
      y1: Math.round(pt.y),
      color: brushColor,
      size: brushSize,
    });
    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    realtimeHub.send('sketch:clear', { roomId: currentRoomId });
  };

  const handleFetchSketchWord = async () => {
    try {
      const res = await LiveApi.getSketchPrompt(usedWords);
      setSecretWord(res.word);
      setWordCategory(res.source === 'live_word_api' ? 'Live Word' : 'Stage Word');
      setUsedWords((prev) => [...prev.slice(-15), res.word]);
    } catch {
      onNotify('Word Prompt', 'Could not load prompt right now.', 'game');
    }
  };

  const filteredRooms = useMemo(() => {
    if (activeCategory === 'All') return rooms;
    return rooms.filter((r) => r.category === activeCategory);
  }, [rooms, activeCategory]);

  const hostSeatData = snapshot.seats.find((s) => s.seatNumber === 0) || null;
  const partySeatsGrid = [1, 2, 3, 4, 5, 6, 7, 8].map((seatNum) => ({
    seatNum,
    occupant: snapshot.seats.find((s) => s.seatNumber === seatNum) || null,
    locked: snapshot.lockedSeats?.includes(seatNum) || false,
  }));

  const stageThemeClass =
    activeTheme === 'sunset'
      ? 'from-rose-500 via-pink-500 to-orange-400 text-white'
      : activeTheme === 'emerald'
      ? 'from-emerald-500 via-teal-500 to-cyan-600 text-white'
      : activeTheme === 'midnight'
      ? 'from-slate-900 via-slate-950 to-slate-900 text-white'
      : 'from-sky-400 via-cyan-500 to-blue-600 text-white';

  const selectedSeatOccupant =
    selectedSeatNum !== null
      ? snapshot.seats.find((s) => s.seatNumber === selectedSeatNum) || null
      : null;
  const selectedSeatLocked =
    selectedSeatNum !== null ? Boolean(snapshot.lockedSeats?.includes(selectedSeatNum)) : false;

  const renderSeatTile = (seatNum: number, occupant: LiveRoomSeat | null, isLocked: boolean, isThrone = false) => {
    const isMe = occupant?.userId === user.id;
    const isSpeaking = Boolean(occupant && !occupant.micMuted && (occupant.speaking || (isMe && localSpeaking)));
    const seatSizeClass = isThrone ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-14 h-14 sm:w-16 sm:h-16';
    const frameClass = occupant?.avatarFrame ? getAvatarFrameClass(occupant.avatarFrame) : '';

    return (
      <button
        key={seatNum}
        type="button"
        onClick={() => {
          if (occupant) {
            setSelectedSeatNum(seatNum);
          } else if (isLocked && !canModerate) {
            onNotify('Seat Locked', `Mic #${seatNum} is locked by the room host.`, 'social');
          } else if (isLocked && canModerate) {
            setSelectedSeatNum(seatNum);
          } else {
            handleClaimSeat(seatNum);
          }
        }}
        className={`group flex flex-col items-center gap-1.5 min-h-[44px] focus-visible:outline-none ${
          isThrone ? 'px-4 py-1' : 'p-1'
        }`}
      >
        <div className="relative">
          {isSpeaking && (
            <span
              aria-hidden="true"
              className="absolute -inset-1.5 rounded-full border-2 border-emerald-300 animate-ping opacity-75 pointer-events-none"
            />
          )}

          <div
            className={`${seatSizeClass} rounded-full flex items-center justify-center relative transition-transform group-hover:scale-105 ${
              occupant
                ? `bg-white/25 backdrop-blur-md border-2 ${
                    isSpeaking
                      ? 'border-emerald-300 shadow-[0_0_20px_rgba(110,231,183,0.75)]'
                      : isMe
                      ? 'border-amber-300 shadow-lg'
                      : 'border-white/60 shadow-md'
                  } ${frameClass}`
                : isLocked
                ? 'bg-slate-900/40 border-2 border-white/25 text-white/75'
                : 'bg-white/15 hover:bg-white/25 border-2 border-dashed border-white/45 text-white/90'
            }`}
          >
            {occupant ? (
              <img
                src={resolvePlayerAvatar(occupant.avatarUrl)}
                alt={occupant.occupantName}
                referrerPolicy="no-referrer"
                className="w-full h-full rounded-full object-cover select-none"
              />
            ) : isLocked ? (
              <Lock className="w-5 h-5" />
            ) : (
              <Plus className="w-5 h-5 opacity-85" />
            )}

            {/* Throne Crown badge */}
            {isThrone && (
              <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black uppercase tracking-wider shadow flex items-center gap-0.5 whitespace-nowrap">
                <Crown className="w-2.5 h-2.5" />
                <span>Host</span>
              </span>
            )}

            {/* Seat number or Mute indicator */}
            {occupant ? (
              <span
                className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-2 border-white flex items-center justify-center shadow ${
                  occupant.micMuted
                    ? 'bg-rose-500 text-white'
                    : isSpeaking
                    ? 'bg-emerald-500 text-white'
                    : 'bg-sky-500 text-white'
                }`}
              >
                {occupant.micMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
              </span>
            ) : (
              !isThrone && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-slate-950/55 text-white text-[9px] font-bold tabular-nums">
                  {seatNum}
                </span>
              )
            )}
          </div>
        </div>

        <div className="text-center max-w-[82px] sm:max-w-[96px]">
          <div className="text-[11px] sm:text-xs font-extrabold text-white truncate drop-shadow-sm">
            {occupant ? occupant.occupantName : isLocked ? 'Locked' : isThrone ? 'Host Seat' : `Mic ${seatNum}`}
          </div>
          {occupant && (
            <div className="text-[9px] font-semibold text-white/85 tabular-nums truncate">
              Lv.{occupant.level || 1} · {occupant.charmPoints || 0}★
            </div>
          )}
        </div>
      </button>
    );
  };

  return (
    <section className="space-y-4">
      {/* Hidden audio tag for KTV / DJ playback */}
      <audio
        ref={audioPlayerRef}
        src={currentTrack?.previewUrl || undefined}
        onEnded={() => setIsMusicPlaying(false)}
        onPause={() => setIsMusicPlaying(false)}
        onPlay={() => setIsMusicPlaying(true)}
      />

      {/* Top WePlay Voice Room Navigation & Quick Join Header */}
      <div className="iois-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-400 via-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-md shrink-0">
            <Radio className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                WePlay Voice Room
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{snapshot.onlineUsers} Online</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Your Fixed Room ID: <strong className="font-mono text-slate-800 dark:text-slate-200">{user.fixedRoomId}</strong> · 9 Live Party Mics, KTV &amp; Draw Stage
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Room ID Switcher */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleJoinRoom(roomIdInput);
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={roomIdInput}
              onChange={(e) => setRoomIdInput(e.target.value)}
              placeholder="Room ID..."
              aria-label="Enter Voice Room ID"
              maxLength={12}
              className="w-24 sm:w-28 min-h-[38px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono uppercase text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="min-h-[38px] px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors"
            >
              Join
            </button>
          </form>

          <button
            type="button"
            onClick={() => handleJoinRoom(user.fixedRoomId || 'GLOBAL')}
            className="min-h-[38px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            <DoorOpen className="w-3.5 h-3.5" />
            <span>My Room</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNewRoomId(user.fixedRoomId || '');
              setNewRoomTitle(`${user.name}'s Voice Party`);
              setShowCreateRoomModal(true);
            }}
            className="min-h-[38px] px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-extrabold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Host Room</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMobileRooms((p) => !p)}
            className="lg:hidden min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            <Users className="w-3.5 h-3.5 text-sky-500" />
            <span>Rooms ({rooms.length})</span>
          </button>

          <button
            type="button"
            onClick={onOpenGoldShop}
            className="min-h-[38px] px-3 rounded-xl bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-extrabold tabular-nums whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            <Coins className="w-3.5 h-3.5 text-amber-500" />
            <span>{coinsBalance.toLocaleString()}</span>
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Main 3-Column WePlay Party Layout (Left Rooms Directory · Center 9-Mic Stage · Right Chat/Music/Draw) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Rail: Live Voice Rooms Directory */}
        <aside
          className={`lg:col-span-3 iois-card p-3.5 space-y-3 ${
            showMobileRooms ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Headphones className="w-4 h-4 text-sky-500" />
              <span>Live Party Rooms</span>
            </h2>
            <button
              type="button"
              onClick={() => void loadRoomsDirectory()}
              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-sky-600"
              aria-label="Refresh voice rooms"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${roomsLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Category Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                  activeCategory === cat
                    ? 'bg-sky-500 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Active Rooms List */}
          <div className="space-y-2 max-h-[470px] overflow-y-auto pr-0.5">
            {filteredRooms.map((room) => {
              const isCurrent = room.roomId === currentRoomId;
              return (
                <button
                  key={room.roomId}
                  type="button"
                  onClick={() => handleJoinRoom(room.roomId)}
                  className={`w-full p-2.5 rounded-2xl border text-left transition-all flex items-center justify-between gap-2.5 min-h-[56px] ${
                    isCurrent
                      ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-400 dark:border-sky-600 shadow-xs'
                      : 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700 hover:border-sky-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {room.title}
                      </span>
                      {room.isOfficial && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[9px] font-black uppercase shrink-0">
                          Hot
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="font-mono font-bold">ID: {room.roomId}</span>
                      <span>·</span>
                      <span className="truncate">{room.category}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-[11px] font-black text-emerald-600 dark:text-emerald-400">
                      {room.occupiedSeats}/{room.maxSeats} Mics
                    </div>
                    <div className="text-[10px] text-slate-400">{room.listenerCount} Here</div>
                  </div>
                </button>
              );
            })}

            {!roomsLoading && filteredRooms.length === 0 && (
              <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                No active rooms in {activeCategory} yet. Tap Host Room to open one!
              </div>
            )}
          </div>
        </aside>

        {/* Center: WePlay 9-Seat Live Party Stage */}
        <div className="lg:col-span-5 space-y-3">
          <div
            className={`relative rounded-3xl overflow-hidden shadow-xl border border-white/25 bg-gradient-to-br ${stageThemeClass}`}
          >
            {/* Optional 3D Midnight Stage Artwork Backdrop */}
            {activeTheme === 'midnight' && (
              <>
                <img
                  src={stageMidnightBg}
                  alt="Midnight Party Stage"
                  className="absolute inset-0 w-full h-full object-cover opacity-45 pointer-events-none select-none"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/55 to-slate-950/90 pointer-events-none"
                />
              </>
            )}

            {/* Floating Live Emotes Overlay */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
              {floatingEmotes.map((em) => (
                <div
                  key={em.id}
                  style={{ left: `${em.leftPct}%` }}
                  className="absolute bottom-20 flex flex-col items-center animate-bounce drop-shadow-lg"
                >
                  <span className="text-3xl">{em.emoji}</span>
                  <span className="px-1.5 py-0.5 rounded-full bg-slate-950/70 text-white text-[9px] font-bold">
                    {em.sender}
                  </span>
                </div>
              ))}
            </div>

            {/* Stage Header: Room Title, Host, Room ID Copy & Controls */}
            <div className="relative z-10 p-4 border-b border-white/15 bg-slate-950/15 backdrop-blur-sm flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-white/20 text-white text-[10px] font-extrabold uppercase tracking-wider">
                    {snapshot.category || 'Party Chat'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(currentRoomId);
                      setCopiedRoomId(true);
                      window.setTimeout(() => setCopiedRoomId(false), 1500);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/30 hover:bg-slate-950/45 text-[10px] font-mono font-bold text-white"
                  >
                    <span>ID: {currentRoomId}</span>
                    {copiedRoomId ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
                <h2 className="text-base sm:text-lg font-black text-white mt-1 truncate">
                  {snapshot.title || `Voice Room ${currentRoomId}`}
                </h2>
                <p className="text-[11px] text-white/85 line-clamp-1">
                  {snapshot.announcement}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2.5 py-1 rounded-xl bg-slate-950/30 text-white text-[11px] font-extrabold tabular-nums">
                  {snapshot.listenerCount || 1} In Room
                </span>
                {canModerate && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditTitle(snapshot.title || '');
                      setEditAnnouncement(snapshot.announcement || '');
                      setEditCategory(snapshot.category || 'Party Chat');
                      setEditTheme(snapshot.theme || 'sky');
                      setShowRoomSettings(true);
                    }}
                    aria-label="Room settings"
                    className="p-2 rounded-xl bg-slate-950/30 hover:bg-slate-950/50 text-white"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Live Gift Combo Celebration Strip */}
            {activeGiftBanner && (
              <div className="relative z-20 mx-4 mt-3 p-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-rose-500 to-fuchsia-600 text-white shadow-lg border border-white/40 flex items-center justify-between gap-3 animate-in slide-in-from-top-3 duration-200">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-2xl shrink-0">{activeGiftBanner.giftIcon}</span>
                  <div className="min-w-0 text-xs">
                    <div className="font-black truncate">
                      {activeGiftBanner.fromName} sent {activeGiftBanner.giftName}!
                    </div>
                    <div className="text-[10px] text-white/90 truncate">
                      To {activeGiftBanner.toName} · +{activeGiftBanner.costCoins} Charm Boost
                    </div>
                  </div>
                </div>
                {activeGiftBanner.comboCount > 1 && (
                  <span className="px-2.5 py-1 rounded-xl bg-white text-rose-600 text-xs font-black shrink-0 tabular-nums">
                    ×{activeGiftBanner.comboCount}
                  </span>
                )}
              </div>
            )}

            {/* Mic Permission Feedback Note (Graceful Fallback) */}
            {micStatusNote && (
              <div className="relative z-10 mx-4 mt-2 px-3 py-1.5 rounded-xl bg-slate-950/45 text-white/95 text-[11px] font-medium flex items-center justify-between gap-2">
                <span>{micStatusNote}</span>
                <button
                  type="button"
                  onClick={() => setMicStatusNote(null)}
                  className="text-white/75 hover:text-white"
                  aria-label="Dismiss mic note"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* 9-Seat Stage Grid: Host Throne #0 + 2x4 Mics #1-#8 */}
            <div className="relative z-10 px-3 sm:px-5 pt-4 pb-5 space-y-4">
              {/* Centered Host Seat #0 */}
              <div className="flex justify-center">
                {renderSeatTile(
                  0,
                  hostSeatData,
                  snapshot.lockedSeats?.includes(0) || false,
                  true
                )}
              </div>

              {/* 4x2 Party Mic Grid (#1 - #8) */}
              <div className="grid grid-cols-4 gap-2 sm:gap-3 justify-items-center">
                {partySeatsGrid.map(({ seatNum, occupant, locked }) =>
                  renderSeatTile(seatNum, occupant, locked, false)
                )}
              </div>
            </div>

            {/* Bottom WePlay Party Control Dock */}
            <div className="relative z-10 px-3 sm:px-4 py-3 bg-slate-950/30 backdrop-blur-md border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {mySeat ? (
                  <>
                    <button
                      type="button"
                      onClick={handleToggleMyMic}
                      className={`min-h-[44px] px-3.5 rounded-2xl font-extrabold text-xs inline-flex items-center gap-1.5 shadow transition-colors whitespace-nowrap shrink-0 ${
                        mySeat.micMuted
                          ? 'bg-rose-500 hover:bg-rose-400 text-white'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-white'
                      }`}
                    >
                      {mySeat.micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      <span>{mySeat.micMuted ? 'Mic Muted' : micPermissionState === 'active' ? 'Mic Live' : 'Mic On'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLeaveSeat}
                      className="min-h-[44px] px-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      Step Down
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleToggleMyMic}
                    className="min-h-[44px] px-4 rounded-2xl bg-white text-slate-950 hover:bg-sky-50 font-black text-xs inline-flex items-center gap-1.5 shadow-md whitespace-nowrap shrink-0"
                  >
                    <Mic className="w-4 h-4 text-sky-600" />
                    <span>Take Open Mic</span>
                  </button>
                )}
              </div>

              {/* Quick Floating Emotes Strip */}
              <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
                {QUICK_REACTIONS.slice(0, 5).map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleSendEmote(emoji)}
                    className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 text-base flex items-center justify-center transition-transform active:scale-110 shrink-0"
                    aria-label={`React ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setGiftTargetSeat(snapshot.seats.find((s) => s.userId !== user.id) || hostSeatData);
                  setGiftComboCount(1);
                  setShowGiftDrawer(true);
                }}
                className="min-h-[44px] px-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white font-black text-xs inline-flex items-center gap-1.5 shadow-md whitespace-nowrap shrink-0"
              >
                <Gift className="w-4 h-4" />
                <span>Send Gift</span>
              </button>
            </div>
          </div>

          {/* Room Emotes Full Strip */}
          <div className="iois-card p-2.5 flex items-center justify-between gap-2 overflow-x-auto scrollbar-none">
            <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 whitespace-nowrap pl-1">
              Quick Stage Emotes:
            </span>
            <div className="flex items-center gap-1.5">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleSendEmote(emoji)}
                  className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-base flex items-center justify-center transition-transform hover:scale-105 shrink-0"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Panel: Room Chat · KTV Music · Draw & Guess */}
        <div className="lg:col-span-4 iois-card overflow-hidden flex flex-col">
          {/* 3-Tab Header */}
          <div className="p-2 border-b border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-1.5 bg-slate-50 dark:bg-slate-900/60">
            {[
              { id: 'chat' as const, label: 'Room Chat', icon: MessageCircle },
              { id: 'music' as const, label: 'KTV Music', icon: Music },
              { id: 'draw' as const, label: 'Draw & Guess', icon: Pencil },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = rightTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRightTab(tab.id)}
                  className={`min-h-[40px] px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-sky-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab 1: Real-Time Room Chat */}
          {rightTab === 'chat' && (
            <div className="p-3.5 flex flex-col gap-3 h-[475px]">
              <div
                ref={chatScrollRef}
                className="flex-1 overflow-y-auto space-y-2 pr-1"
              >
                {snapshot.chatMessages.map((msg) => {
                  const isGift = msg.kind === 'gift';
                  const isSystem = msg.kind === 'system';
                  return (
                    <div
                      key={msg.id}
                      className={`px-3 py-2 rounded-2xl text-xs ${
                        isGift
                          ? 'bg-gradient-to-r from-rose-50 to-amber-50 dark:from-rose-950/60 dark:to-amber-950/50 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100'
                          : isSystem
                          ? 'bg-sky-50 dark:bg-sky-950/50 border border-sky-200/80 dark:border-sky-800 text-sky-900 dark:text-sky-100'
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      <span className="font-extrabold text-sky-700 dark:text-sky-300 mr-1.5">
                        {msg.sender}:
                      </span>
                      <span className="break-words">{msg.text}</span>
                    </div>
                  );
                })}
              </div>

              {/* Quick Chat Phrases */}
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {QUICK_CHAT_CHIPS.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => handleSendChat(phrase)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-[11px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
                  >
                    {phrase}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Say something to the room..."
                  maxLength={240}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="min-h-[44px] px-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-extrabold text-xs inline-flex items-center gap-1 shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}

          {/* Tab 2: KTV & DJ Music Player */}
          {rightTab === 'music' && (
            <div className="p-3.5 flex flex-col gap-3 h-[475px]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (musicQuery.trim()) void handleSearchMusic(musicQuery.trim());
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={musicQuery}
                    onChange={(e) => setMusicQuery(e.target.value)}
                    placeholder="Search KTV / DJ songs..."
                    className="w-full min-h-[40px] pl-8 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={musicLoading}
                  className="min-h-[40px] px-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold whitespace-nowrap shrink-0"
                >
                  {musicLoading ? '...' : 'Search'}
                </button>
              </form>

              {currentTrack && (
                <div className="p-3 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 text-white flex items-center justify-between gap-2.5 shadow-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {currentTrack.artworkUrl ? (
                      <img
                        src={currentTrack.artworkUrl}
                        alt={currentTrack.title}
                        className="w-10 h-10 rounded-xl object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <Music className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-black truncate">{currentTrack.title}</div>
                      <div className="text-[10px] text-white/85 truncate">{currentTrack.artist}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePlayTrack(currentTrack)}
                    className="w-9 h-9 rounded-full bg-white text-rose-600 flex items-center justify-center shrink-0 shadow"
                    aria-label={isMusicPlaying ? 'Pause track' : 'Play track'}
                  >
                    {isMusicPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2 px-1 text-xs text-slate-600 dark:text-slate-300">
                <Volume2 className="w-4 h-4 text-sky-500 shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={musicVolume}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setMusicVolume(next);
                    if (audioPlayerRef.current) audioPlayerRef.current.volume = next;
                  }}
                  className="flex-1 accent-sky-500"
                  aria-label="Music volume"
                />
                <span className="text-[11px] font-mono tabular-nums w-9 text-right">
                  {Math.round(musicVolume * 100)}%
                </span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
                {musicResults.map((track) => {
                  const playingThis = currentTrack?.id === track.id && isMusicPlaying;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handlePlayTrack(track)}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors min-h-[52px] ${
                        currentTrack?.id === track.id
                          ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:border-rose-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {track.artworkUrl ? (
                          <img
                            src={track.artworkUrl}
                            alt={track.title}
                            className="w-9 h-9 rounded-lg object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0">
                            <Music className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                            {track.title}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {track.artist}
                          </div>
                        </div>
                      </div>
                      <span className="w-8 h-8 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0">
                        {playingThis ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                      </span>
                    </button>
                  );
                })}
                {!musicLoading && musicResults.length === 0 && (
                  <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    Search any song or artist above to play live 30s KTV previews.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Shared Draw & Guess Board */}
          {rightTab === 'draw' && (
            <div className="p-3.5 flex flex-col gap-2.5 h-[475px]">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => void handleFetchSketchWord()}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{secretWord ? 'New Word' : 'Get Secret Word'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>

              {secretWord && (
                <div className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-xs flex items-center justify-between">
                  <span className="font-bold text-amber-900 dark:text-amber-200">
                    Draw: <strong className="uppercase">{secretWord}</strong>
                  </span>
                  {wordCategory && (
                    <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      {wordCategory}
                    </span>
                  )}
                </div>
              )}

              <div className="flex-1 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white overflow-hidden touch-none">
                <canvas
                  ref={canvasRef}
                  width={420}
                  height={300}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="w-full h-full cursor-crosshair block"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {SKETCH_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBrushColor(c)}
                      style={{ backgroundColor: c }}
                      aria-label={`Color ${c}`}
                      className={`w-6 h-6 rounded-full border-2 ${
                        brushColor === c
                          ? 'border-sky-500 scale-110 shadow'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1 text-[11px] font-bold">
                  {[2, 5, 10].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setBrushSize(sz)}
                      className={`px-2 py-1 rounded-lg ${
                        brushSize === sz
                          ? 'bg-sky-500 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sz === 2 ? 'S' : sz === 5 ? 'M' : 'L'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Seat Action Modal */}
      {selectedSeatNum !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  {selectedSeatNum === 0 ? 'Host Throne Seat' : `Party Mic #${selectedSeatNum}`}
                </div>
                <h3 className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                  {selectedSeatOccupant ? selectedSeatOccupant.occupantName : 'Open Mic Seat'}
                </h3>
                {selectedSeatOccupant && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {selectedSeatOccupant.shortUserId} · Lv.{selectedSeatOccupant.level || 1} · {selectedSeatOccupant.charmPoints || 0} Charm
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedSeatNum(null)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
                aria-label="Close seat options"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {selectedSeatOccupant?.userId === user.id ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      handleToggleMyMic();
                      setSelectedSeatNum(null);
                    }}
                    className="w-full min-h-[44px] rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-extrabold text-xs flex items-center justify-center gap-2"
                  >
                    {selectedSeatOccupant.micMuted ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                    <span>{selectedSeatOccupant.micMuted ? 'Unmute My Mic' : 'Mute My Mic'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLeaveSeat}
                    className="w-full min-h-[44px] rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold text-xs"
                  >
                    Step Down to Audience
                  </button>
                </>
              ) : selectedSeatOccupant ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setGiftTargetSeat(selectedSeatOccupant);
                      setGiftComboCount(1);
                      setSelectedSeatNum(null);
                      setShowGiftDrawer(true);
                    }}
                    className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 text-white font-extrabold text-xs flex items-center justify-center gap-2"
                  >
                    <Gift className="w-4 h-4" />
                    <span>Send Gift to {selectedSeatOccupant.occupantName}</span>
                  </button>
                  {canModerate && (
                    <button
                      type="button"
                      onClick={() => handleKickSeat(selectedSeatNum)}
                      className="w-full min-h-[44px] rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold text-xs flex items-center justify-center gap-2"
                    >
                      <UserMinus className="w-4 h-4" />
                      <span>Move Player to Audience</span>
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleClaimSeat(selectedSeatNum)}
                  className="w-full min-h-[44px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-2"
                >
                  <Mic className="w-4 h-4" />
                  <span>Hop on Mic #{selectedSeatNum}</span>
                </button>
              )}

              {canModerate && (
                <button
                  type="button"
                  onClick={() => handleToggleLockSeat(selectedSeatNum)}
                  className="w-full min-h-[44px] rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-2"
                >
                  {selectedSeatLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  <span>{selectedSeatLocked ? 'Unlock Mic Seat' : 'Lock Mic Seat'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Send Gift Drawer Modal */}
      {showGiftDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full border border-rose-200 dark:border-rose-800 shadow-2xl overflow-hidden">
            <div className="p-4 bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black flex items-center gap-1.5">
                  <Heart className="w-4 h-4 fill-white" />
                  <span>Send Party Gift</span>
                </h3>
                <p className="text-[11px] text-white/90">
                  To: <strong>{giftTargetSeat?.occupantName || snapshot.hostName || 'Room Stage'}</strong> · Balance: <strong className="tabular-nums">{coinsBalance.toLocaleString()} Gold</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGiftDrawer(false)}
                className="p-1.5 rounded-full bg-white/20 text-white"
                aria-label="Close gift drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Target selector if multiple users seated */}
              {snapshot.seats.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                  {snapshot.seats.map((s) => (
                    <button
                      key={s.seatNumber}
                      type="button"
                      onClick={() => setGiftTargetSeat(s)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 border ${
                        giftTargetSeat?.userId === s.userId
                          ? 'bg-rose-500 text-white border-rose-500'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-transparent'
                      }`}
                    >
                      #{s.seatNumber} {s.occupantName}
                    </button>
                  ))}
                </div>
              )}

              {/* Combo Multiplier */}
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-300">Combo Quantity:</span>
                <div className="flex items-center gap-1.5">
                  {[1, 5, 10].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setGiftComboCount(q)}
                      className={`px-2.5 py-1 rounded-lg font-extrabold tabular-nums ${
                        giftComboCount === q
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      ×{q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {VOICE_GIFT_CATALOG.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    disabled={giftSending}
                    onClick={() => void handleSendGift(g)}
                    className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-rose-400 bg-slate-50/80 dark:bg-slate-800/70 flex flex-col items-center gap-1 text-center transition-all disabled:opacity-60"
                  >
                    <span className="text-3xl">{g.icon}</span>
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {g.name}
                    </span>
                    <span className="text-[11px] font-black text-amber-600 dark:text-amber-400 tabular-nums">
                      {(g.costCoins * giftComboCount).toLocaleString()} Gold
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Host / Create Room Modal */}
      {showCreateRoomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <form
            onSubmit={handleCreateRoomSubmit}
            className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Radio className="w-4 h-4 text-sky-500" />
                <span>Host New Voice Party Room</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateRoomModal(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Room ID (2–12 letters/numbers)
                </label>
                <input
                  type="text"
                  value={newRoomId}
                  onChange={(e) => setNewRoomId(e.target.value.toUpperCase())}
                  placeholder={user.fixedRoomId || 'PARTY1'}
                  maxLength={12}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono uppercase text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Room Title
                </label>
                <input
                  type="text"
                  required
                  value={newRoomTitle}
                  onChange={(e) => setNewRoomTitle(e.target.value)}
                  placeholder="Chill Squad & KTV Stage"
                  maxLength={60}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.filter((c): c is VoiceRoomCategory => c !== 'All').map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setNewRoomCategory(cat)}
                      className={`px-2.5 py-1.5 rounded-lg font-bold ${
                        newRoomCategory === cat
                          ? 'bg-sky-500 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Stage Theme
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {THEME_OPTIONS.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setNewRoomTheme(th.id)}
                      className={`p-2 rounded-xl border flex items-center gap-2 font-bold ${
                        newRoomTheme === th.id
                          ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className={`w-3.5 h-3.5 rounded-full ${th.dot}`} />
                      <span>{th.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Welcome Notice
                </label>
                <input
                  type="text"
                  value={newRoomAnnouncement}
                  onChange={(e) => setNewRoomAnnouncement(e.target.value)}
                  placeholder="Be kind, grab a mic & have fun!"
                  maxLength={180}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={roomFormBusy}
              className="w-full min-h-[44px] rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-black text-xs shadow-md disabled:opacity-60"
            >
              {roomFormBusy ? 'Launching Room...' : 'Launch Voice Room'}
            </button>
          </form>
        </div>
      )}

      {/* Room Host Settings Modal */}
      {showRoomSettings && canModerate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <form
            onSubmit={handleSaveRoomSettings}
            className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-sky-500" />
                <span>Room Settings ({currentRoomId})</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowRoomSettings(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Room Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  maxLength={60}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Announcement
                </label>
                <input
                  type="text"
                  value={editAnnouncement}
                  onChange={(e) => setEditAnnouncement(e.target.value)}
                  maxLength={180}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Stage Theme
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {THEME_OPTIONS.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setEditTheme(th.id)}
                      className={`p-2 rounded-xl border flex items-center gap-2 font-bold ${
                        editTheme === th.id
                          ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className={`w-3.5 h-3.5 rounded-full ${th.dot}`} />
                      <span>{th.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-md"
            >
              Save Room Changes
            </button>
          </form>
        </div>
      )}
    </section>
  );
};
