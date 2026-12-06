import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Eraser,
  Gamepad2,
  Gift,
  Hand,
  Heart,
  Mic,
  MicOff,
  Palette,
  Radio,
  Send,
  Sliders,
  Sparkles,
  Swords,
  Users,
  Volume2,
} from 'lucide-react';
import { ThreeEmotionalInteractionEngine } from '../lib/threeEmotionalInteraction';
import {
  AvatarEmoteAction,
  AvatarMood,
  BodyJointPose,
  FriendRecord,
  LiveRoomSeat,
  UserProfile,
} from '../types';
import { LiveApi, realtimeHub, type RoomChatMessage } from '../lib/realtimeClient';
import { soundEngine } from '../utils/sound';

interface SketchPrompt {
  id: string;
  word: string;
  hint: string;
  category: string;
}

const INITIAL_SKETCH_PROMPT: SketchPrompt = {
  id: 'sp_live_init',
  word: 'Rocket',
  hint: 'Draw it freshly — zero repeat validation active',
  category: 'Live Sketch',
};

const MOOD_BUTTON_CONFIG: { id: AvatarMood; label: string; activeClass: string }[] = [
  { id: 'happy', label: 'Happy', activeClass: 'bg-emerald-600 text-white font-bold ring-2 ring-emerald-400/50' },
  { id: 'love', label: 'Love', activeClass: 'bg-rose-600 text-white font-bold ring-2 ring-rose-400/50' },
  { id: 'excited', label: 'Excited', activeClass: 'bg-amber-500 text-slate-950 font-bold ring-2 ring-amber-300/60' },
  { id: 'cool', label: 'Cool', activeClass: 'bg-sky-500 text-white font-bold ring-2 ring-sky-300/50' },
  { id: 'fiery', label: 'Fiery', activeClass: 'bg-orange-600 text-white font-bold ring-2 ring-orange-400/50' },
];

interface VoiceRoom3DProps {
  user: UserProfile;
  coinsBalance: number;
  equippedRingName: string | null;
  equippedRingHex: number | null;
  friends: FriendRecord[];
  isMusicPlaying: boolean;
  musicBpm: number;
  voice3dEnabled?: boolean;
  arenaGamingEnabled?: boolean;
  lastGiftBurst?: {
    id: string;
    icon: string;
    name: string;
    senderName: string;
    comboCount?: number;
  } | null;
  onOpenGiftModal: (recipient?: FriendRecord) => void;
  onAwardProgress: (params: {
    coins: number;
    xp: number;
    charms: number;
    won?: boolean;
    matchPlayed?: boolean;
    gameMode: string;
  }) => void;
  onOpenMultiplayerArena?: () => void;
  onLogModuleUse?: (module: string, action: string, details: string) => void;
  onVoiceTimeTick?: (secondsDelta: number) => void;
}

export const VoiceRoom3D: React.FC<VoiceRoom3DProps> = ({
  user,
  coinsBalance,
  equippedRingName,
  equippedRingHex,
  friends,
  isMusicPlaying,
  musicBpm,
  voice3dEnabled = true,
  arenaGamingEnabled = true,
  lastGiftBurst,
  onOpenGiftModal,
  onAwardProgress,
  onOpenMultiplayerArena,
  onLogModuleUse,
  onVoiceTimeTick,
}) => {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThreeEmotionalInteractionEngine | null>(null);

  // Real-time WebSocket room & seats state
  const [activeRoomId, setActiveRoomId] = useState<string>('GLOBAL');
  const [roomIdInput, setRoomIdInput] = useState<string>('');
  const activeRoomRef = useRef<string>('GLOBAL');
  activeRoomRef.current = activeRoomId;
  const voiceTickRef = useRef(onVoiceTimeTick);
  voiceTickRef.current = onVoiceTimeTick;

  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      voiceTickRef.current?.(5);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const [mySeat, setMySeat] = useState<number>(1);
  const [micMuted, setMicMuted] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(18);
  const [micMode, setMicMode] = useState<'hardware' | 'simulated'>('simulated');
  const [liveSeats, setLiveSeats] = useState<LiveRoomSeat[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<number>(1);
  const [roomTab, setRoomTab] = useState<'stage' | 'sketch'>('stage');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [showBodyControls, setShowBodyControls] = useState<boolean>(false);
  const [ultraHdMode, setUltraHdMode] = useState<boolean>(true);
  const [stageGiftBanner, setStageGiftBanner] = useState<{
    icon: string;
    name: string;
    senderName: string;
    comboCount?: number;
  } | null>(null);

  // 3D Emotional & Dual-Player Pose State
  const [activeEmote, setActiveEmote] = useState<AvatarEmoteAction>('idle');
  const [p1Mood, setP1Mood] = useState<AvatarMood>('happy');
  const [p2Mood, setP2Mood] = useState<AvatarMood>('love');
  const [poseTarget, setPoseTarget] = useState<'p1' | 'p2' | 'both'>('p1');
  const DEFAULT_POSE: BodyJointPose = {
    headYaw: 0,
    headPitch: 0,
    leftArmRaise: 0.15,
    rightArmRaise: 0.15,
    leftElbowBend: 0.25,
    rightElbowBend: 0.25,
    torsoLean: 0,
    legStance: 0.08,
  };
  const [pose, setPose] = useState<BodyJointPose>(DEFAULT_POSE);
  const [p2Pose, setP2Pose] = useState<BodyJointPose>(DEFAULT_POSE);

  const [chatMessages, setChatMessages] = useState<RoomChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');

  // Sketch & Guess state (Live API non-repeating words + server drawing deduplication)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastDrawPtRef = useRef<{ x: number; y: number } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState('#0f172a');
  const [brushSize, setBrushSize] = useState(5);
  const [usedPromptWords, setUsedPromptWords] = useState<string[]>([]);
  const usedPromptWordsRef = useRef<string[]>([]);
  const [usedCanvasFingerprints, setUsedCanvasFingerprints] = useState<string[]>([]);
  const [currentPrompt, setCurrentPrompt] = useState<SketchPrompt>(INITIAL_SKETCH_PROMPT);
  const [guessInput, setGuessInput] = useState('');
  const [sketchFeedback, setSketchFeedback] = useState<string | null>(null);
  const [strokeCount, setStrokeCount] = useState(0);
  const [promptLoading, setPromptLoading] = useState(false);

  // Real Web Audio Microphone Level Meter (graceful fallback if unavailable)
  useEffect(() => {
    if (micMuted) {
      setMicLevel(0);
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let audioCtx: AudioContext | null = null;
    let mediaStream: MediaStream | null = null;

    const startSimulatedMeter = () => {
      setMicMode('simulated');
      const tick = (now: number) => {
        if (cancelled) return;
        const wave = 22 + Math.sin(now * 0.008) * 14 + Math.cos(now * 0.019) * 10;
        setMicLevel(Math.max(8, Math.min(88, Math.round(wave))));
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    };

    const initMicrophone = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        startSimulatedMeter();
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStream = stream;
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        setMicMode('hardware');

        const sample = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          setMicLevel(Math.min(100, Math.max(6, Math.round((avg / 128) * 100))));
          rafId = requestAnimationFrame(sample);
        };
        rafId = requestAnimationFrame(sample);
      } catch {
        if (!cancelled) {
          startSimulatedMeter();
        }
      }
    };

    void initMicrophone();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
      }
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close().catch(() => {});
      }
    };
  }, [micMuted]);

  // Subscribe to WebSocket Hub
  useEffect(() => {
    const unsub = realtimeHub.subscribe((msg) => {
      if (msg.type === 'room:state') {
        const snap = msg.payload as {
          roomId?: string;
          seats: LiveRoomSeat[];
          chatMessages: RoomChatMessage[];
          onlineUsers: number;
        };
        const snapRoom = (snap.roomId || 'GLOBAL').toUpperCase();
        setOnlineUsers(snap.onlineUsers || 1);
        if (snapRoom !== activeRoomRef.current) return;
        setLiveSeats(snap.seats || []);
        if (Array.isArray(snap.chatMessages)) {
          setChatMessages(snap.chatMessages);
        }
      } else if (msg.type === 'stage:emote') {
        const p = msg.payload as { action: AvatarEmoteAction; userId?: string };
        if (p?.action) {
          setActiveEmote(p.action);
          engineRef.current?.triggerInteraction(p.action);
          if (p.userId && p.userId !== user.id) {
            soundEngine.playEmoteCue(p.action);
          }
        }
      } else if (msg.type === 'stage:mood') {
        const p = msg.payload as { p1Mood: AvatarMood; p2Mood: AvatarMood };
        if (p?.p1Mood) setP1Mood(p.p1Mood);
        if (p?.p2Mood) setP2Mood(p.p2Mood);
      } else if (msg.type === 'stage:pose') {
        const p = msg.payload as {
          enabled: boolean;
          pose: BodyJointPose;
          p2Pose?: BodyJointPose;
          target?: 'p1' | 'p2' | 'both';
        };
        if (p?.pose) {
          setShowBodyControls(Boolean(p.enabled));
          setPose(p.pose);
          if (p.p2Pose) setP2Pose(p.p2Pose);
          if (p.target) setPoseTarget(p.target);
        }
      } else if (msg.type === 'sketch:stroke') {
        const p = msg.payload as {
          x1: number;
          y1: number;
          x2: number;
          y2: number;
          color: string;
          size: number;
        };
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx && p) {
          ctx.beginPath();
          ctx.moveTo(p.x1, p.y1);
          ctx.lineTo(p.x2, p.y2);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();
        }
      } else if (msg.type === 'sketch:clear') {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      }
    });

    // Join room & claim initial seat on server with player level & charm points
    realtimeHub.send('room:join', { roomId: activeRoomId });
    realtimeHub.send('room:seat_claim', {
      roomId: activeRoomId,
      seatNumber: mySeat,
      userId: user.id,
      shortUserId: user.shortUserId,
      username: user.username,
      occupantName: user.name.split(' ')[0],
      avatarUrl: user.avatarUrl,
      micMuted,
      ringName: equippedRingName,
      level: user.level,
      charmPoints: user.charmPoints,
    });

    return () => {
      unsub();
    };
  }, [activeRoomId, user.id, user.shortUserId, user.username, user.level, user.charmPoints]);

  // Initialize Three.js 3D Emotional Interaction Engine when stage tab is visible
  useEffect(() => {
    if (roomTab !== 'stage') return;
    const container = stageContainerRef.current;
    if (!container) return;

    const engine = new ThreeEmotionalInteractionEngine(
      container,
      {
        id: 'player1',
        primaryColor: 0x059669,
        accentColor: 0x34d399,
        skinColor: 0xf6c5a8,
        ringColor: equippedRingHex,
      },
      {
        id: 'player2',
        primaryColor: 0xe11d48,
        accentColor: 0xf472b6,
        skinColor: 0xf9d1b8,
        ringColor: 0xfbbf24,
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [roomTab]);

  useEffect(() => {
    engineRef.current?.updatePlayerRingColor('player1', equippedRingHex);
  }, [equippedRingHex]);

  useEffect(() => {
    engineRef.current?.setMoods(p1Mood, p2Mood);
  }, [p1Mood, p2Mood]);

  useEffect(() => {
    engineRef.current?.setMusicSync(isMusicPlaying, musicBpm);
  }, [isMusicPlaying, musicBpm]);

  useEffect(() => {
    engineRef.current?.setManualPose(showBodyControls, pose, p2Pose, poseTarget);
  }, [showBodyControls, pose, p2Pose, poseTarget]);

  useEffect(() => {
    engineRef.current?.setUltraHdMode(ultraHdMode);
  }, [ultraHdMode, roomTab]);

  useEffect(() => {
    if (!lastGiftBurst) return;
    engineRef.current?.triggerGiftBurst(0xfbbf24);
    setStageGiftBanner(lastGiftBurst);
    const timer = setTimeout(() => setStageGiftBanner(null), 3500);
    return () => clearTimeout(timer);
  }, [lastGiftBurst?.id]);

  useEffect(() => {
    if (roomTab === 'sketch' && usedPromptWordsRef.current.length === 0) {
      void pickNextUniquePrompt();
    }
  }, [roomTab]);

  const handleEmote = (action: AvatarEmoteAction, label: string) => {
    setShowBodyControls(false);
    setActiveEmote(action);
    engineRef.current?.triggerInteraction(action);
    soundEngine.playEmoteCue(action);
    realtimeHub.send('stage:emote', { action, userId: user.id });
    realtimeHub.send('room:chat', {
      roomId: activeRoomId,
      sender: 'Stage Action',
      text: `${user.name} triggered "${label}" live on 3D Stage!`,
    });
    onLogModuleUse?.('voice3d', `3D Emote: ${label}`, `Triggered ${action} on 3D stage`);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    realtimeHub.send('room:chat', {
      roomId: activeRoomId,
      sender: user.username ? `@${user.username}` : user.name,
      shortUserId: user.shortUserId,
      text: chatInput.trim(),
    });
    setChatInput('');
  };

  const handleClaimSeat = (seatNum: number) => {
    setMySeat(seatNum);
    soundEngine.playChime();
    realtimeHub.send('room:seat_claim', {
      roomId: activeRoomId,
      seatNumber: seatNum,
      userId: user.id,
      shortUserId: user.shortUserId,
      username: user.username,
      occupantName: user.name.split(' ')[0],
      avatarUrl: user.avatarUrl,
      micMuted,
      ringName: equippedRingName,
      level: user.level,
      charmPoints: user.charmPoints,
    });
    onLogModuleUse?.('voice3d', 'Seat Claimed', `Joined Voice Seat #${seatNum} in ${activeRoomId}`);
  };

  const toggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    realtimeHub.send('room:seat_mic', {
      roomId: activeRoomId,
      seatNumber: mySeat,
      userId: user.id,
      micMuted: next,
    });
  };

  const switchVoiceRoom = (nextId: string) => {
    const clean = nextId.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;
    setActiveRoomId(clean);
    soundEngine.playChime();
    onLogModuleUse?.('voice3d', 'Switched Fixed Voice Room', `Entered Room ${clean}`);
  };

  // Drawing helpers (Synced + No-Repeat Server Validation)
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pt = getCanvasPoint(e);
    lastDrawPtRef.current = pt;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.strokeStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    setIsDrawing(true);
    setStrokeCount((s) => s + 1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    const prev = lastDrawPtRef.current || pt;
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    realtimeHub.send('sketch:stroke', {
      x1: prev.x,
      y1: prev.y,
      x2: pt.x,
      y2: pt.y,
      color: brushColor,
      size: brushSize,
    });
    lastDrawPtRef.current = pt;
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
    lastDrawPtRef.current = null;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    setStrokeCount(0);
    realtimeHub.send('sketch:clear', {});
  };

  const computeCanvasFingerprint = (): string => {
    const canvas = canvasRef.current;
    if (!canvas) return '';
    const thumb = document.createElement('canvas');
    thumb.width = 16;
    thumb.height = 16;
    const tctx = thumb.getContext('2d');
    if (!tctx) return '';
    tctx.fillStyle = '#ffffff';
    tctx.fillRect(0, 0, 16, 16);
    tctx.drawImage(canvas, 0, 0, 16, 16);
    const data = tctx.getImageData(0, 0, 16, 16).data;
    let sig = '';
    for (let i = 0; i < data.length; i += 4) {
      const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
      sig += lum < 235 ? '1' : '0';
    }
    return sig;
  };

  const pickNextUniquePrompt = async () => {
    setPromptLoading(true);
    try {
      const data = await LiveApi.getSketchPrompt(usedPromptWordsRef.current);
      const word = data.word || 'Starship';
      setCurrentPrompt({
        id: `sp_${Date.now()}`,
        word,
        hint: `Draw "${word}" creatively (${data.source === 'live_word_api' ? 'Live Word API' : 'Unique Server Pool'})`,
        category: data.source === 'live_word_api' ? 'Live Word API' : 'Unique Word',
      });
      const updated = [...usedPromptWordsRef.current.slice(-80), word];
      usedPromptWordsRef.current = updated;
      setUsedPromptWords(updated);
      clearCanvas();
      setGuessInput('');
      setSketchFeedback(`Fresh non-repeating prompt loaded: "${word}"`);
    } catch {
      setSketchFeedback('Could not load next prompt; try again.');
    } finally {
      setPromptLoading(false);
    }
  };

  const handleSubmitSketchRound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (strokeCount < 2) {
      setSketchFeedback('Please draw on the canvas before submitting.');
      return;
    }
    const fingerprint = computeCanvasFingerprint();
    if (usedCanvasFingerprints.includes(fingerprint)) {
      setSketchFeedback(
        'Duplicate drawing detected! Ek hi drawing repeat nahi hona chahiye — draw something fresh.'
      );
      return;
    }

    const guessedWord = guessInput.trim().toLowerCase();
    if (guessedWord && guessedWord !== currentPrompt.word.toLowerCase()) {
      setSketchFeedback(`Almost! Hint: ${currentPrompt.hint} (Word: ${currentPrompt.word})`);
      return;
    }

    try {
      await LiveApi.verifyUniqueSketch({
        fingerprint,
        word: currentPrompt.word,
        userId: user.id,
      });
      setUsedCanvasFingerprints((prev) => [...prev, fingerprint]);
      onAwardProgress({
        coins: 45,
        xp: 65,
        charms: 15,
        won: true,
        matchPlayed: true,
        gameMode: `Sketch & Guess: ${currentPrompt.word}`,
      });
      soundEngine.playCashSound();
      await pickNextUniquePrompt();
    } catch (err) {
      setSketchFeedback(
        err instanceof Error ? err.message : 'Duplicate drawing rejected by server.'
      );
    }
  };

  const seatMap = new Map<number, LiveRoomSeat>();
  liveSeats.forEach((s) => seatMap.set(s.seatNumber, s));

  const seats = [1, 2, 3, 4, 5, 6].map((num) => {
    const live = seatMap.get(num);
    if (live) {
      return {
        seatNumber: num,
        occupantName: live.occupantName,
        avatarUrl: live.avatarUrl,
        isMe: live.userId === user.id,
        isSpeaking: !live.micMuted,
        ringName: live.ringName,
        shortUserId: live.shortUserId,
        level: live.level || (live.userId === user.id ? user.level : 1),
        charmPoints: live.charmPoints ?? (live.userId === user.id ? user.charmPoints : 0),
      };
    }
    if (num === mySeat) {
      return {
        seatNumber: num,
        occupantName: user.name.split(' ')[0],
        avatarUrl: user.avatarUrl,
        isMe: true,
        isSpeaking: !micMuted,
        ringName: equippedRingName || undefined,
        shortUserId: user.shortUserId,
        level: user.level,
        charmPoints: user.charmPoints,
      };
    }
    return { seatNumber: num, occupantName: null };
  });

  return (
    <div className="space-y-4 sm:space-y-5 max-w-full overflow-x-hidden">
      {/* Unified Party Stage Header */}
      <div className="iois-hero-bar p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 max-w-full overflow-hidden">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
            <Users className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
                Live 3D Voice Party &amp; Stage
              </h2>
              <span className="text-[11px] font-mono text-emerald-300 font-bold whitespace-nowrap">
                {onlineUsers} Online
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 tabular-nums truncate">
              Active Room {activeRoomId} · Fixed Room {user.fixedRoomId} · Stage{' '}
              {String(Math.floor((user.voiceRoomSeconds || 0) / 60)).padStart(2, '0')}:
              {String((user.voiceRoomSeconds || 0) % 60).padStart(2, '0')}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <button
                type="button"
                onClick={() => switchVoiceRoom('GLOBAL')}
                className={`iois-btn text-[11px] ${
                  activeRoomId === 'GLOBAL'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                Global Stage
              </button>
              <button
                type="button"
                onClick={() => switchVoiceRoom(user.fixedRoomId)}
                className={`iois-btn font-mono text-[11px] ${
                  activeRoomId === user.fixedRoomId
                    ? 'bg-sky-600 text-white'
                    : 'bg-white/10 text-sky-300 hover:bg-white/20'
                }`}
              >
                <Radio className="w-3 h-3" />
                <span>My Room ({user.fixedRoomId})</span>
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (roomIdInput.trim()) {
                    switchVoiceRoom(roomIdInput);
                    setRoomIdInput('');
                  }
                }}
                className="flex items-center gap-1"
              >
                <input
                  type="text"
                  value={roomIdInput}
                  onChange={(e) => setRoomIdInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 8))}
                  placeholder="Room ID"
                  className="px-2.5 py-1.5 text-[11px] font-mono bg-slate-900/80 border border-white/15 rounded-xl text-white w-28 sm:w-32 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  className="iois-btn text-[11px] bg-white/15 hover:bg-white/25 text-white"
                >
                  Join
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15 text-xs whitespace-nowrap">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-mono font-bold text-white">
              {coinsBalance.toLocaleString()}
            </span>
          </div>

          {/* Live Mic Button + Audio Level Bar */}
          <button
            type="button"
            onClick={toggleMic}
            className={`iois-btn ${
              micMuted
                ? 'bg-rose-600/25 text-rose-200 border border-rose-500/40'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
            title={micMode === 'hardware' ? 'Live Hardware Microphone' : 'Simulated Voice Activity'}
          >
            {micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span>{micMuted ? 'Muted' : 'Mic Live'}</span>
            {!micMuted && (
              <span className="w-8 h-1.5 bg-emerald-950/60 rounded-full overflow-hidden inline-flex">
                <span
                  className="bg-emerald-200 transition-all duration-75 rounded-full"
                  style={{ width: `${micLevel}%` }}
                />
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenGiftModal(friends[0])}
            className="iois-btn bg-amber-500 hover:bg-amber-400 text-slate-950"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Gift Combo</span>
          </button>

          {onOpenMultiplayerArena && arenaGamingEnabled && (
            <button
              type="button"
              onClick={onOpenMultiplayerArena}
              className="iois-btn bg-sky-600 hover:bg-sky-500 text-white"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Arena</span>
            </button>
          )}

          {voice3dEnabled && (
            <div className="iois-tab-strip scrollbar-none">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setRoomTab('stage');
                }}
                className={`iois-tab-btn ${
                  roomTab === 'stage' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                3D Stage
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setRoomTab('sketch');
                }}
                className={`iois-tab-btn ${
                  roomTab === 'sketch' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                Sketch
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Live WebSocket 6-Seat Voice Strip with Level & Charms */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 sm:gap-3">
        {seats.map((seat) => (
          <button
            key={seat.seatNumber}
            type="button"
            onClick={() => {
              if (!seat.occupantName || seat.isMe) {
                handleClaimSeat(seat.seatNumber);
              } else {
                const matched = friends.find((f) =>
                  f.name.toLowerCase().startsWith((seat.occupantName || '').toLowerCase())
                );
                onOpenGiftModal(matched);
              }
            }}
            className={`iois-card p-2.5 sm:p-3 text-center transition-all flex flex-col items-center gap-1.5 min-w-0 ${
              seat.isMe
                ? 'border-emerald-500 ring-2 ring-emerald-500/30'
                : seat.occupantName
                ? 'hover:border-emerald-400'
                : 'border-dashed opacity-90 hover:border-emerald-400'
            }`}
          >
            <div className="relative">
              {seat.avatarUrl ? (
                <img
                  src={seat.avatarUrl}
                  alt={seat.occupantName || 'Seat'}
                  className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl object-cover border-2 ${
                    seat.isSpeaking ? 'border-emerald-500' : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
              ) : (
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-slate-200/80 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 text-xs font-bold">
                  #{seat.seatNumber}
                </div>
              )}
              {seat.ringName && (
                <span
                  title={seat.ringName}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow-xs"
                >
                  <Crown className="w-3 h-3" />
                </span>
              )}
              {seat.occupantName && (
                <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded bg-slate-900 text-white text-[9px] font-mono font-bold whitespace-nowrap">
                  L{seat.level || 1}
                </span>
              )}
            </div>

            <div className="text-[11px] sm:text-xs font-bold text-slate-900 dark:text-white truncate max-w-full mt-0.5">
              {seat.occupantName || `Seat ${seat.seatNumber}`}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 whitespace-nowrap">
              {seat.occupantName ? (
                <>
                  <Volume2 className="w-3 h-3 text-emerald-500" />
                  <span>{seat.isSpeaking ? 'Live' : 'Muted'}</span>
                  <span className="text-rose-500 font-mono">♥{seat.charmPoints ?? 0}</span>
                </>
              ) : (
                <span>Tap to sit</span>
              )}
            </div>
          </button>
        ))}
      </div>

      {/* Tab 1: 3D Stage */}
      {roomTab === 'stage' && voice3dEnabled && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-lg flex flex-col">
            <div className="relative h-[340px] sm:h-[440px] w-full">
              <div ref={stageContainerRef} className="w-full h-full" />

              <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                <div className="bg-slate-950/95 border border-slate-700 text-white px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 pointer-events-auto">
                  <span>{user.name.split(' ')[0]} · Studio Partner</span>
                  <span className="text-emerald-400 font-mono uppercase text-[10px]">
                    [{isMusicPlaying && activeEmote === 'idle' ? 'DANCE SYNC' : activeEmote}]
                  </span>
                </div>

                <div className="flex items-center gap-2 pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => setUltraHdMode((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                      ultraHdMode
                        ? 'bg-sky-600 border-sky-400 text-white'
                        : 'bg-slate-950/95 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {ultraHdMode ? '4K UHD ON' : 'HD Standard'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowBodyControls((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
                      showBodyControls
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-slate-950/95 border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Body Pose</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDockCollapsed((c) => !c)}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-950/95 border border-slate-700 text-slate-200 hover:bg-slate-800 flex items-center gap-1"
                  >
                    {dockCollapsed ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    <span>{dockCollapsed ? 'Controls' : 'Hide'}</span>
                  </button>
                </div>
              </div>

              {stageGiftBanner && (
                <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-2xl bg-amber-500 text-slate-950 text-xs font-extrabold shadow-xl flex items-center gap-2 animate-bounce">
                  <span className="text-base">{stageGiftBanner.icon}</span>
                  <span>
                    {stageGiftBanner.senderName} sent {stageGiftBanner.name}
                    {stageGiftBanner.comboCount && stageGiftBanner.comboCount > 1
                      ? ` (${stageGiftBanner.comboCount}x COMBO · 10% Coins Back!)`
                      : '!'}
                  </span>
                </div>
              )}

              {/* Floating Emote Palette UI Overlay (Broadcasts 3D Three.js Reactions + Unique Audio Cues) */}
              <div
                aria-label="Floating Emote Palette"
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[96%] bg-slate-950/95 border border-slate-700/90 rounded-2xl px-2.5 py-2 shadow-2xl flex items-center gap-1.5 overflow-x-auto"
              >
                <button
                  type="button"
                  onClick={() => handleEmote('wave', 'Wave Hello')}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-xl border transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    activeEmote === 'wave'
                      ? 'bg-emerald-600 border-emerald-400 text-white glow'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <Hand className="w-3.5 h-3.5" />
                  <span>Wave</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEmote('hug', 'Warm Hug')}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-xl border transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    activeEmote === 'hug'
                      ? 'bg-rose-600 border-rose-400 text-white glow'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5" />
                  <span>Hug</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEmote('high_five', 'High-Five')}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-xl border transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    activeEmote === 'high_five'
                      ? 'bg-amber-600 border-amber-400 text-white glow-amber'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <span>🙌 High-Five</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEmote('kiss', 'Sweet Kiss')}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-xl border transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    activeEmote === 'kiss'
                      ? 'bg-pink-600 border-pink-400 text-white glow'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Kiss</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEmote('spar', 'Playful Fight / Spar')}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-xl border transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    activeEmote === 'spar'
                      ? 'bg-sky-600 border-sky-400 text-white glow'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>Spar</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEmote('dance', 'Party Dance')}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-xl border transition-all whitespace-nowrap shrink-0 ${
                    activeEmote === 'dance'
                      ? 'bg-emerald-600 border-emerald-400 text-white glow'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  🕺 Dance
                </button>
              </div>
            </div>

            {!dockCollapsed && (
              <div className="bg-slate-950 border-t border-slate-800 p-4 space-y-4">

                {/* All 5 Mood FX Controls for Both Players */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 text-slate-300">
                    <span className="font-semibold text-slate-400">Your Mood FX:</span>
                    {MOOD_BUTTON_CONFIG.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setP1Mood(m.id);
                          realtimeHub.send('stage:mood', { p1Mood: m.id, p2Mood });
                        }}
                        className={`px-2 py-1 rounded-lg transition-all ${
                          p1Mood === m.id
                            ? m.activeClass
                            : 'bg-slate-900 text-slate-400 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-slate-300">
                    <span className="font-semibold text-slate-400">Partner FX:</span>
                    {MOOD_BUTTON_CONFIG.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setP2Mood(m.id);
                          realtimeHub.send('stage:mood', { p1Mood, p2Mood: m.id });
                        }}
                        className={`px-2 py-1 rounded-lg transition-all ${
                          p2Mood === m.id
                            ? m.activeClass
                            : 'bg-slate-900 text-slate-400 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {showBodyControls && (() => {
                  const activePoseObj = poseTarget === 'p2' ? p2Pose : pose;
                  const applyPosePreset = (preset: BodyJointPose) => {
                    if (poseTarget === 'p1') {
                      setPose(preset);
                      realtimeHub.send('stage:pose', { enabled: true, pose: preset, p2Pose, target: 'p1' });
                    } else if (poseTarget === 'p2') {
                      setP2Pose(preset);
                      realtimeHub.send('stage:pose', { enabled: true, pose, p2Pose: preset, target: 'p2' });
                    } else {
                      setPose(preset);
                      setP2Pose(preset);
                      realtimeHub.send('stage:pose', { enabled: true, pose: preset, p2Pose: preset, target: 'both' });
                    }
                  };
                  return (
                    <div className="pt-3 border-t border-slate-800 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-400 font-semibold">Control Target:</span>
                          {(
                            [
                              { id: 'p1', label: 'Player 1 (You)' },
                              { id: 'p2', label: 'Partner (P2)' },
                              { id: 'both', label: 'Both Avatars' },
                            ] as const
                          ).map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setPoseTarget(t.id);
                                realtimeHub.send('stage:pose', {
                                  enabled: true,
                                  pose,
                                  p2Pose,
                                  target: t.id,
                                });
                              }}
                              className={`px-2.5 py-1 rounded-lg font-bold ${
                                poseTarget === t.id
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              applyPosePreset({
                                headYaw: 0.25,
                                headPitch: -0.15,
                                leftArmRaise: 1.2,
                                rightArmRaise: 1.2,
                                leftElbowBend: 0.9,
                                rightElbowBend: 0.9,
                                torsoLean: 0.28,
                                legStance: 0.12,
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-rose-900/60 hover:bg-rose-800 text-rose-200 font-semibold"
                          >
                            Kiss / Hug Lean
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              applyPosePreset({
                                headYaw: 0.1,
                                headPitch: -0.1,
                                leftArmRaise: 1.5,
                                rightArmRaise: 1.7,
                                leftElbowBend: 1.3,
                                rightElbowBend: 1.1,
                                torsoLean: 0.24,
                                legStance: 0.35,
                              })
                            }
                            className="px-2 py-1 rounded-lg bg-sky-900/60 hover:bg-sky-800 text-sky-200 font-semibold"
                          >
                            Fight Guard
                          </button>
                          <button
                            type="button"
                            onClick={() => applyPosePreset(DEFAULT_POSE)}
                            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
                          >
                            Reset Pose
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] text-slate-300">
                        {(
                          [
                            { key: 'headYaw', label: 'Head Yaw', min: -1.1, max: 1.1, step: 0.1 },
                            { key: 'headPitch', label: 'Head Tilt', min: -0.6, max: 0.6, step: 0.05 },
                            { key: 'leftArmRaise', label: 'L Shoulder', min: -0.3, max: 2.8, step: 0.1 },
                            { key: 'rightArmRaise', label: 'R Shoulder', min: -0.3, max: 2.8, step: 0.1 },
                            { key: 'leftElbowBend', label: 'L Elbow', min: 0, max: 2.0, step: 0.1 },
                            { key: 'rightElbowBend', label: 'R Elbow', min: 0, max: 2.0, step: 0.1 },
                            { key: 'torsoLean', label: 'Torso Lean', min: -0.4, max: 0.6, step: 0.05 },
                            { key: 'legStance', label: 'Leg Stance', min: -0.4, max: 0.6, step: 0.05 },
                          ] as {
                            key: keyof BodyJointPose;
                            label: string;
                            min: number;
                            max: number;
                            step: number;
                          }[]
                        ).map((ctrl) => (
                          <label key={ctrl.key} className="space-y-1">
                            <span>
                              {ctrl.label} ({activePoseObj[ctrl.key].toFixed(1)})
                            </span>
                            <input
                              type="range"
                              min={ctrl.min}
                              max={ctrl.max}
                              step={ctrl.step}
                              value={activePoseObj[ctrl.key]}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setActiveEmote('idle');
                                if (poseTarget === 'p1') {
                                  const nextP1 = { ...pose, [ctrl.key]: val };
                                  setPose(nextP1);
                                  realtimeHub.send('stage:pose', {
                                    enabled: true,
                                    pose: nextP1,
                                    p2Pose,
                                    target: 'p1',
                                  });
                                } else if (poseTarget === 'p2') {
                                  const nextP2 = { ...p2Pose, [ctrl.key]: val };
                                  setP2Pose(nextP2);
                                  realtimeHub.send('stage:pose', {
                                    enabled: true,
                                    pose,
                                    p2Pose: nextP2,
                                    target: 'p2',
                                  });
                                } else {
                                  const nextBoth = { ...pose, [ctrl.key]: val };
                                  setPose(nextBoth);
                                  setP2Pose(nextBoth);
                                  realtimeHub.send('stage:pose', {
                                    enabled: true,
                                    pose: nextBoth,
                                    p2Pose: nextBoth,
                                    target: 'both',
                                  });
                                }
                              }}
                              className="w-full accent-emerald-500"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Real-Time Room Chat */}
          <div className="iois-card p-4 sm:p-5 flex flex-col h-[360px] lg:h-[520px] min-w-0">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">Live Voice Room Chat</h3>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                WebSocket Live
              </span>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-2 text-xs pr-1">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700 break-words"
                >
                  <span className="font-bold text-slate-900 dark:text-white">{msg.sender}: </span>
                  <span className="text-slate-700 dark:text-slate-200">{msg.text}</span>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendChat} className="pt-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Broadcast message to room..."
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:outline-none"
              />
              <button
                type="submit"
                className="iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white"
                aria-label="Send message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Tab 2: Synchronized No-Repeat Sketch & Guess */}
      {roomTab === 'sketch' && voice3dEnabled && (
        <div className="iois-card p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Palette className="w-5 h-5 text-emerald-600 shrink-0" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  Live Multiplayer Sketch &amp; Guess
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Strokes sync live via WebSocket (+45 Coins, +65 XP, +15 Charms).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700 text-xs font-bold text-emerald-900 dark:text-emerald-200 whitespace-nowrap">
                Draw: {currentPrompt.word} ({currentPrompt.category})
              </span>
              <button
                type="button"
                disabled={promptLoading}
                onClick={() => void pickNextUniquePrompt()}
                className="iois-btn bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 disabled:opacity-60"
              >
                {promptLoading ? 'Loading...' : 'Next Word'}
              </button>
            </div>
          </div>

          {sketchFeedback && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
              {sketchFeedback}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {['#0f172a', '#059669', '#e11d48', '#2563eb', '#d97706', '#7c3aed'].map(
                    (c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setBrushColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full border-2 ${
                          brushColor === c ? 'border-slate-900 scale-110' : 'border-white'
                        }`}
                        aria-label={`Color ${c}`}
                      />
                    )
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span>Brush:</span>
                  <input
                    type="range"
                    min={2}
                    max={14}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="accent-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              <canvas
                ref={canvasRef}
                width={640}
                height={340}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="w-full h-[260px] sm:h-[320px] bg-white rounded-2xl border-2 border-slate-200 cursor-crosshair touch-none"
              />
            </div>

            <form
              onSubmit={handleSubmitSketchRound}
              className="bg-slate-50 dark:bg-slate-800/80 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3 text-xs">
                <div className="font-bold text-slate-900 dark:text-white text-sm">Round Details</div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="text-slate-500 dark:text-slate-400">Hint:</div>
                  <div className="font-semibold text-slate-900 dark:text-white">{currentPrompt.hint}</div>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="text-slate-500 dark:text-slate-400">Server-Verified Drawings:</div>
                  <div className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    {usedCanvasFingerprints.length} Unique
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Confirm Answer Word:
                  </label>
                  <input
                    type="text"
                    value={guessInput}
                    onChange={(e) => setGuessInput(e.target.value)}
                    placeholder={`Type "${currentPrompt.word}"`}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="iois-btn w-full bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Submit Unique Drawing
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
