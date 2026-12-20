import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Bot,
  Clock,
  Coins,
  Copy,
  Crosshair,
  Dice5,
  Gamepad2,
  Grid,
  Heart,
  KeyRound,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Star,
  Swords,
  Target,
  Timer,
  Trophy,
  Unlock,
  Users,
  Zap,
} from 'lucide-react';
import {
  ArenaLeaderboardEntry,
  ArenaTriviaQuestion,
  Connect4GameState,
  CustomTournament,
  LudoGameState,
  MultiplayerGameRoomState,
  MultiplayerRoomSummary,
  SquadChatMessage,
  TicTacToeGameState,
  UserProfile,
} from '../types';
import { LiveApi, realtimeHub } from '../lib/realtimeClient';
import { soundEngine } from '../utils/sound';
import {
  MissionClaimPayload,
  MissionControl,
  countClaimableMissions,
} from './MissionControl';
import { KbcIoisChampionGame } from './KbcIoisChampionGame';
import { Crown } from 'lucide-react';

export type ArenaGameTab =
  | 'kbc'
  | 'tournaments'
  | 'missions'
  | 'connect4'
  | 'ludo'
  | 'tictactoe'
  | 'trivia'
  | 'reflex'
  | 'highlow'
  | 'luckywheel';

interface GamingArenaProps {
  user: UserProfile;
  coinsBalance?: number;
  musicBpm?: number;
  requestedTab?: ArenaGameTab | null;
  onOpenGoldShop?: () => void;
  onAwardProgress: (params: {
    coins: number;
    xp: number;
    charms: number;
    won?: boolean;
    matchPlayed?: boolean;
    gameMode: string;
  }) => void;
  onClaimMission: (payload: MissionClaimPayload) => void;
}

const LUDO_SAFE_TILES = new Set([0, 6, 12, 18, 24, 30]);

function cryptoRandomInt(min: number, max: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return min + (arr[0] % (max - min));
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const GamingArena: React.FC<GamingArenaProps> = ({
  user,
  coinsBalance = 0,
  musicBpm = 110,
  requestedTab,
  onOpenGoldShop,
  onAwardProgress,
  onClaimMission,
}) => {
  const [arenaTab, setArenaTab] = useState<ArenaGameTab>(requestedTab || 'tournaments');

  useEffect(() => {
    if (requestedTab) {
      setArenaTab(requestedTab);
    }
  }, [requestedTab]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [arenaTab]);
  const [onlineUsers, setOnlineUsers] = useState(1);
  const [leaderboard, setLeaderboard] = useState<ArenaLeaderboardEntry[]>([]);
  const [openRooms, setOpenRooms] = useState<MultiplayerRoomSummary[]>([]);

  // Custom Room Tournaments (Free Fire, BGMI/PUBG, WePlay)
  const [tournaments, setTournaments] = useState<CustomTournament[]>([]);
  const [gameFilter, setGameFilter] = useState<'all' | 'free_fire' | 'bgmi_pubg' | 'weplay_party'>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showCreateTournament, setShowCreateTournament] = useState(false);
  const [trnGame, setTrnGame] = useState<'free_fire' | 'bgmi_pubg' | 'weplay_party'>('free_fire');
  const [trnTitle, setTrnTitle] = useState('');
  const [trnMode, setTrnMode] = useState<'Solo' | 'Duo' | 'Squad'>('Squad');
  const [trnMap, setTrnMap] = useState('Bermuda');
  const [trnSlots, setTrnSlots] = useState(48);
  const [trnDelayMin, setTrnDelayMin] = useState(15);
  const [trnPrizeCoins, setTrnPrizeCoins] = useState(500);
  const [trnRoomId, setTrnRoomId] = useState('');
  const [trnRoomPass, setTrnRoomPass] = useState('');
  const [trnError, setTrnError] = useState<string | null>(null);
  const [trnCreating, setTrnCreating] = useState(false);
  const [joinUidDrafts, setJoinUidDrafts] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const revealedFetchSetRef = useRef<Set<string>>(new Set());

  // Live Squad Finder Community Chat
  const [squadChat, setSquadChat] = useState<SquadChatMessage[]>([]);
  const [chatGameTag, setChatGameTag] = useState('Free Fire');
  const [chatDraft, setChatDraft] = useState('');
  const squadChatBoxRef = useRef<HTMLDivElement | null>(null);

  // Multiplayer room states (REST + Live WebSocket synced)
  const [connect4Room, setConnect4Room] = useState<Connect4GameState | null>(null);
  const [ludoRoom, setLudoRoom] = useState<LudoGameState | null>(null);
  const [tttRoom, setTttRoom] = useState<TicTacToeGameState | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const awardedRoomsRef = useRef<Set<string>>(new Set());

  // Live OpenTDB Trivia state
  const [triviaQuestions, setTriviaQuestions] = useState<ArenaTriviaQuestion[]>([]);
  const [triviaSource, setTriviaSource] = useState<'live_opentdb' | 'curated'>(
    'live_opentdb'
  );
  const [triviaIdx, setTriviaIdx] = useState(0);
  const [triviaLoading, setTriviaLoading] = useState(false);
  const [triviaAnswered, setTriviaAnswered] = useState<string | null>(null);
  const [triviaStreak, setTriviaStreak] = useState(0);

  // Reflex Duel & BPM Rhythm state
  const [subReflexMode, setSubReflexMode] = useState<'reflex' | 'rhythm'>('reflex');
  const [reflexPhase, setReflexPhase] = useState<'idle' | 'waiting' | 'ready' | 'done'>(
    'idle'
  );
  const [reflexMs, setReflexMs] = useState<number | null>(null);
  const reflexStartRef = useRef<number>(0);
  const reflexTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [rhythmActive, setRhythmActive] = useState(false);
  const [rhythmOffsetMs, setRhythmOffsetMs] = useState<number | null>(null);
  const [rhythmScore, setRhythmScore] = useState(0);
  const lastBeatRef = useRef<number>(performance.now());

  // Oh My Card (High-Low Streak Duel) state
  const CARD_SUITS = ['♠', '♥', '♦', '♣'] as const;
  const [hlCard, setHlCard] = useState<{ rank: number; suit: string }>(() => ({
    rank: cryptoRandomInt(2, 14),
    suit: ['♠', '♥', '♦', '♣'][cryptoRandomInt(0, 4)],
  }));
  const [hlStreak, setHlStreak] = useState(0);
  const [hlBankedCoins, setHlBankedCoins] = useState(0);
  const [hlStake, setHlStake] = useState<number>(20);
  const [hlFeedback, setHlFeedback] = useState<string>(
    'Predict whether the next card will be Higher or Lower!'
  );

  // Jackpot Spin & Dice Roll state
  const [dicePair, setDicePair] = useState<[number, number]>([6, 6]);
  const [diceRolling, setDiceRolling] = useState(false);
  const [diceStake, setDiceStake] = useState<number>(25);
  const [diceResultMsg, setDiceResultMsg] = useState<string>(
    'Pick High (8–12), Lucky 7, or Low (2–6) and roll!'
  );
  const [dicePick, setDicePick] = useState<'low' | 'seven' | 'high'>('high');

  // WebSocket subscription for live rooms & leaderboard
  useEffect(() => {
    const unsub = realtimeHub.subscribe((msg) => {
      if (msg.type === 'room:state') {
        const snap = msg.payload as {
          onlineUsers?: number;
          leaderboard?: ArenaLeaderboardEntry[];
          gameRooms?: MultiplayerRoomSummary[];
        };
        if (typeof snap.onlineUsers === 'number') setOnlineUsers(snap.onlineUsers);
        if (Array.isArray(snap.leaderboard)) setLeaderboard(snap.leaderboard);
        if (Array.isArray(snap.gameRooms)) setOpenRooms(snap.gameRooms);
      } else if (msg.type === 'game:list') {
        setOpenRooms((msg.payload as MultiplayerRoomSummary[]) || []);
      } else if (msg.type === 'game:error') {
        const err = msg.payload as { error?: string };
        setRoomError(err?.error || 'Room error occurred.');
      } else if (msg.type === 'game:state') {
        const room = msg.payload as MultiplayerGameRoomState;
        const belongsToMe = room.players.some((p) => p.userId === user.id);
        if (room.gameType === 'connect4') {
          setConnect4Room((prev) =>
            prev?.roomId === room.roomId || belongsToMe ? room : prev
          );
        } else if (room.gameType === 'ludo') {
          setLudoRoom((prev) =>
            prev?.roomId === room.roomId || belongsToMe ? room : prev
          );
        } else if (room.gameType === 'tictactoe') {
          setTttRoom((prev) =>
            prev?.roomId === room.roomId || belongsToMe ? room : prev
          );
        }

        // Award local UI progression when a finished match concludes for the current player
        if (room.status === 'finished') {
          const rewardKey = `${room.roomId}_${room.updatedAt}`;
          const mySlot = room.players.findIndex((p) => p.userId === user.id);
          if (mySlot !== -1 && !awardedRoomsRef.current.has(rewardKey)) {
            awardedRoomsRef.current.add(rewardKey);
            const isWin = room.winnerSlot === mySlot;
            const isDraw = room.winnerSlot === -1;
            if (isWin) {
              soundEngine.playCashSound();
              try {
                confetti({ particleCount: 70, spread: 75, origin: { y: 0.65 } });
              } catch {
                // silent
              }
            }
            const rewardSet =
              room.gameType === 'tictactoe'
                ? {
                    coins: isWin ? 40 : isDraw ? 0 : -15,
                    xp: isWin ? 55 : 20,
                    charms: isWin ? 14 : 4,
                    label: 'Tic-Tac-Toe Live',
                  }
                : room.gameType === 'connect4'
                ? {
                    coins: isWin ? 80 : isDraw ? 0 : -25,
                    xp: isWin ? 120 : 35,
                    charms: isWin ? 25 : 8,
                    label: 'Connect-4 Duel',
                  }
                : {
                    coins: isWin ? 80 : isDraw ? 0 : -25,
                    xp: isWin ? 120 : 35,
                    charms: isWin ? 25 : 8,
                    label: 'Ludo Sprint Party',
                  };
            onAwardProgress({
              coins: rewardSet.coins,
              xp: rewardSet.xp,
              charms: rewardSet.charms,
              won: isWin,
              matchPlayed: true,
              gameMode: rewardSet.label,
            });
          }
        }
      } else if (msg.type === 'tournaments:update') {
        void LiveApi.getTournaments(user.id)
          .then((res) => setTournaments(res.tournaments || []))
          .catch(() => {});
      } else if (msg.type === 'arena:chat' && msg.payload) {
        const chatMsg = msg.payload as SquadChatMessage;
        setSquadChat((prev) =>
          prev.some((m) => m.id === chatMsg.id) ? prev : [...prev.slice(-79), chatMsg]
        );
      }
    });

    LiveApi.getGameRooms()
      .then((res) => setOpenRooms(res.rooms || []))
      .catch(() => {});

    LiveApi.getArenaLeaderboard()
      .then((res) => setLeaderboard(res.leaderboard))
      .catch(() => {});

    LiveApi.getTournaments(user.id)
      .then((res) => setTournaments(res.tournaments || []))
      .catch(() => {});

    LiveApi.getArenaChat()
      .then((res) => setSquadChat(res.messages || []))
      .catch(() => {});

    return () => {
      unsub();
    };
  }, [user.id]);

  // Live 1-second timer only while viewing tournaments or waiting on a locked joined room reveal
  const hasLockedJoinedTournament = useMemo(
    () =>
      tournaments.some(
        (t) => t.roomLocked && t.joinedPlayers.some((p) => p.userId === user.id)
      ),
    [tournaments, user.id]
  );

  useEffect(() => {
    if (arenaTab !== 'tournaments' && !hasLockedJoinedTournament) return;
    const timer = setInterval(() => {
      const ts = Date.now();
      setNowMs(ts);
      const needsRefresh = tournaments.some(
        (t) =>
          t.roomLocked &&
          t.joinedPlayers.some((p) => p.userId === user.id) &&
          ts >= new Date(t.revealAt).getTime() &&
          !revealedFetchSetRef.current.has(t.id)
      );
      if (needsRefresh) {
        tournaments.forEach((t) => {
          if (t.roomLocked && ts >= new Date(t.revealAt).getTime()) {
            revealedFetchSetRef.current.add(t.id);
          }
        });
        void LiveApi.getTournaments(user.id)
          .then((res) => setTournaments(res.tournaments || []))
          .catch(() => {});
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [arenaTab, hasLockedJoinedTournament, tournaments, user.id]);

  useEffect(() => {
    const box = squadChatBoxRef.current;
    if (box) {
      box.scrollTop = box.scrollHeight;
    }
  }, [squadChat.length]);

  // Auto-load Live Trivia when switching to Trivia tab
  const loadLiveTrivia = async () => {
    setTriviaLoading(true);
    try {
      const data = await LiveApi.getLiveTrivia();
      setTriviaQuestions(data.questions);
      setTriviaSource(data.source);
      setTriviaIdx(0);
      setTriviaAnswered(null);
    } catch {
      // ignore
    } finally {
      setTriviaLoading(false);
    }
  };

  useEffect(() => {
    if (arenaTab === 'trivia' && triviaQuestions.length === 0) {
      void loadLiveTrivia();
    }
  }, [arenaTab]);

  // Rhythm ticker
  useEffect(() => {
    if (!rhythmActive) return;
    const intervalMs = Math.round(60000 / Math.max(60, Math.min(180, musicBpm)));
    lastBeatRef.current = performance.now();
    const timer = setInterval(() => {
      lastBeatRef.current = performance.now();
      soundEngine.playChime();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [rhythmActive, musicBpm]);

  const applyRoomStateLocally = (room: MultiplayerGameRoomState) => {
    if (room.gameType === 'connect4') {
      setConnect4Room(room);
      setArenaTab('connect4');
    } else if (room.gameType === 'ludo') {
      setLudoRoom(room);
      setArenaTab('ludo');
    } else if (room.gameType === 'tictactoe') {
      setTttRoom(room);
      setArenaTab('tictactoe');
    }
  };

  // Multiplayer Actions (Live REST API + instant WebSocket broadcast sync)
  const createRoom = async (
    gameType: 'connect4' | 'ludo' | 'tictactoe',
    withBot: boolean,
    preferredRoomId?: string
  ) => {
    setRoomError(null);
    soundEngine.playChime();
    try {
      const res = await LiveApi.createGameRoom({
        gameType,
        withBot,
        botCount: gameType === 'ludo' ? 3 : 1,
        roomId: preferredRoomId,
        userId: user.id,
        shortUserId: user.shortUserId,
        userName: user.name.split(' ')[0],
      });
      applyRoomStateLocally(res.room);
      setOpenRooms(res.rooms || []);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Unable to create live game room.');
    }
  };

  const joinRoomByCode = async (
    code: string,
    targetTab?: 'connect4' | 'ludo' | 'tictactoe'
  ) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setRoomError(null);
    if (targetTab) setArenaTab(targetTab);
    soundEngine.playChime();
    try {
      const res = await LiveApi.joinGameRoom(clean, {
        userId: user.id,
        shortUserId: user.shortUserId,
        userName: user.name.split(' ')[0],
      });
      applyRoomStateLocally(res.room);
      setOpenRooms(res.rooms || []);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : `Unable to join room ${clean}.`);
    }
  };

  const handleRoomMove = async (
    roomId: string,
    movePayload: { col?: number; index?: number }
  ) => {
    setRoomError(null);
    try {
      const res = await LiveApi.submitGameMove(roomId, {
        userId: user.id,
        ...movePayload,
      });
      applyRoomStateLocally(res.room);
      soundEngine.playClick();
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Move could not be submitted.');
    }
  };

  const handleRoomRematch = async (roomId: string) => {
    setRoomError(null);
    try {
      const res = await LiveApi.rematchGameRoom(roomId, { userId: user.id });
      applyRoomStateLocally(res.room);
      soundEngine.playChime();
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Unable to start rematch.');
    }
  };

  // Trivia handler
  const handleAnswerTrivia = (selected: string) => {
    if (triviaAnswered || !triviaQuestions[triviaIdx]) return;
    setTriviaAnswered(selected);
    const q = triviaQuestions[triviaIdx];
    const isCorrect = selected === q.correctAnswer;
    if (isCorrect) {
      const nextStreak = triviaStreak + 1;
      setTriviaStreak(nextStreak);
      const pts = 25 + nextStreak * 10;
      onAwardProgress({
        coins: 20 + nextStreak * 5,
        xp: 35 + nextStreak * 10,
        charms: 6,
        won: true,
        matchPlayed: true,
        gameMode: 'Live Trivia Battle',
      });
      realtimeHub.send('arena:score', {
        userId: user.id,
        shortUserId: user.shortUserId,
        username: user.username,
        userName: user.name,
        points: pts,
        gameMode: 'Live Trivia Battle',
      });
      soundEngine.playCashSound();
    } else {
      setTriviaStreak(0);
      onAwardProgress({
        coins: -15,
        xp: 10,
        charms: 2,
        won: false,
        matchPlayed: true,
        gameMode: 'Live Trivia Battle',
      });
    }
  };

  // Reflex handlers
  const startReflexDuel = () => {
    if (reflexTimerRef.current) clearTimeout(reflexTimerRef.current);
    setReflexMs(null);
    setReflexPhase('waiting');
    const waitMs = cryptoRandomInt(1200, 3400);
    reflexTimerRef.current = setTimeout(() => {
      reflexStartRef.current = performance.now();
      setReflexPhase('ready');
    }, waitMs);
  };

  const handleReflexTap = () => {
    if (reflexPhase === 'waiting') {
      if (reflexTimerRef.current) clearTimeout(reflexTimerRef.current);
      setReflexPhase('idle');
      setReflexMs(-1);
      onAwardProgress({
        coins: -10,
        xp: 5,
        charms: 0,
        won: false,
        matchPlayed: true,
        gameMode: 'Reflex Duel (False Start)',
      });
      return;
    }
    if (reflexPhase === 'ready') {
      const elapsed = Math.round(performance.now() - reflexStartRef.current);
      setReflexMs(elapsed);
      setReflexPhase('done');
      const bonusCoins = elapsed < 260 ? 35 : elapsed < 400 ? 20 : elapsed < 520 ? 10 : -10;
      const bonusXp = elapsed < 260 ? 55 : 30;
      const pts = Math.max(10, Math.round(500 - elapsed));
      onAwardProgress({
        coins: bonusCoins,
        xp: bonusXp,
        charms: elapsed < 260 ? 10 : 4,
        won: elapsed < 360,
        matchPlayed: true,
        gameMode: `Reflex Duel (${elapsed}ms)`,
      });
      realtimeHub.send('arena:score', {
        userId: user.id,
        shortUserId: user.shortUserId,
        username: user.username,
        userName: user.name,
        points: pts,
        reactionMs: elapsed,
        gameMode: 'Reflex Duel',
      });
      if (bonusCoins > 0) {
        soundEngine.playCashSound();
      } else {
        soundEngine.playClick();
      }
    }
  };

  const handleRhythmTap = () => {
    if (!rhythmActive) {
      setRhythmActive(true);
      setRhythmScore(0);
      setRhythmOffsetMs(null);
      return;
    }
    const now = performance.now();
    const intervalMs = 60000 / Math.max(60, Math.min(180, musicBpm));
    const sinceBeat = (now - lastBeatRef.current) % intervalMs;
    const offset = Math.round(Math.min(sinceBeat, intervalMs - sinceBeat));
    setRhythmOffsetMs(offset);

    const earnedPts = offset <= 75 ? 30 : offset <= 150 ? 15 : 5;
    setRhythmScore((s) => s + earnedPts);
    if (offset <= 90) {
      onAwardProgress({
        coins: 12,
        xp: 20,
        charms: 4,
        won: true,
        matchPlayed: false,
        gameMode: `BPM Rhythm (${offset}ms)`,
      });
      realtimeHub.send('arena:score', {
        userId: user.id,
        shortUserId: user.shortUserId,
        username: user.username,
        userName: user.name,
        points: earnedPts,
        gameMode: 'BPM Rhythm Arena',
      });
    }
  };

  const defaultUidForGame = (game: CustomTournament['game']) => {
    if (game === 'free_fire') return user.freeFireUid || '';
    if (game === 'bgmi_pubg') return user.pubgBgmiId || '';
    return user.wePlayId || '';
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trnTitle.trim() || !trnRoomId.trim()) {
      setTrnError('Room Title and Custom Room ID are required.');
      return;
    }
    setTrnError(null);
    setTrnCreating(true);
    try {
      const res = await LiveApi.createTournament({
        game: trnGame,
        title: trnTitle.trim(),
        mode: trnMode,
        mapName: trnMap.trim() || 'Bermuda',
        entryCoins: 0,
        prizeCoins: trnPrizeCoins,
        maxSlots: trnSlots,
        startsInMinutes: trnDelayMin,
        roomId: trnRoomId.trim(),
        roomPassword: trnRoomPass.trim() || 'OPEN',
        hostUid: user.id,
        hostName: user.name,
      });
      setTournaments((prev) => [res.tournament, ...prev.filter((t) => t.id !== res.tournament.id)]);
      setTrnTitle('');
      setTrnRoomId('');
      setTrnRoomPass('');
      setShowCreateTournament(false);
      soundEngine.playChime();
    } catch (err) {
      setTrnError(err instanceof Error ? err.message : 'Unable to host custom room.');
    } finally {
      setTrnCreating(false);
    }
  };

  const handleJoinTournament = async (t: CustomTournament) => {
    const uidVal = (joinUidDrafts[t.id] ?? defaultUidForGame(t.game)).trim();
    if (!uidVal) {
      setTrnError('Enter your Free Fire UID, BGMI/PUBG ID, or RGN Tag to lock a slot.');
      return;
    }
    setTrnError(null);
    try {
      const res = await LiveApi.joinTournament(t.id, {
        userId: user.id,
        shortUserId: user.shortUserId,
        name: user.name,
        gameUid: uidVal,
      });
      setTournaments((prev) =>
        prev.map((item) => (item.id === t.id ? res.tournament : item))
      );
      soundEngine.playCashSound();
    } catch (err) {
      setTrnError(err instanceof Error ? err.message : 'Unable to join room.');
    }
  };

  const handleSendSquadChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatDraft.trim();
    if (!clean) return;
    realtimeHub.send('arena:chat', {
      userId: user.id,
      shortUserId: user.shortUserId,
      sender: user.name.split(' ')[0],
      gameTag: chatGameTag,
      text: clean,
    });
    setChatDraft('');
    soundEngine.playMessage();
  };

  const copyText = (text: string, key: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    soundEngine.playClick();
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const formatCardRank = (rank: number): string => {
    if (rank === 14) return 'A';
    if (rank === 13) return 'K';
    if (rank === 12) return 'Q';
    if (rank === 11) return 'J';
    return String(rank);
  };

  const handleHighLowGuess = (guess: 'higher' | 'lower') => {
    if (hlStake > 0 && hlBankedCoins === 0 && coinsBalance < hlStake) {
      setHlFeedback(`Insufficient balance (${coinsBalance} Gold). Tap + Buy Gold or pick 0 stake!`);
      return;
    }
    const nextRank = cryptoRandomInt(2, 15);
    const nextSuit = CARD_SUITS[cryptoRandomInt(0, 4)];
    const won =
      (guess === 'higher' && nextRank >= hlCard.rank) ||
      (guess === 'lower' && nextRank <= hlCard.rank);
    setHlCard({ rank: nextRank, suit: nextSuit });

    if (won) {
      const nextStreak = hlStreak + 1;
      const baseStep = Math.max(20, hlStake);
      const stepBonus = Math.min(250, nextStreak * baseStep);
      setHlStreak(nextStreak);
      setHlBankedCoins((prev) => prev + stepBonus);
      soundEngine.playChime();
      setHlFeedback(
        `Nice call! ${formatCardRank(nextRank)}${nextSuit} — Streak ${nextStreak}x (+${stepBonus} pot Gold)`
      );
    } else {
      soundEngine.playClick();
      setHlStreak(0);
      setHlBankedCoins(0);
      if (hlStake > 0) {
        onAwardProgress({
          coins: -hlStake,
          xp: 5,
          charms: 0,
          won: false,
          matchPlayed: true,
          gameMode: 'Oh My Card Bust',
        });
      }
      setHlFeedback(
        `Bust! Drew ${formatCardRank(nextRank)}${nextSuit}${hlStake > 0 ? ` (-${hlStake} Gold deducted)` : ''}. Try again!`
      );
    }
  };

  const handleCashOutHighLow = () => {
    if (hlBankedCoins <= 0) return;
    const payout = hlBankedCoins;
    const streakWon = hlStreak;
    setHlStreak(0);
    setHlBankedCoins(0);
    soundEngine.playCashSound();
    try {
      confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });
    } catch {
      // silent
    }
    onAwardProgress({
      coins: payout,
      xp: Math.max(25, streakWon * 20),
      charms: Math.max(5, streakWon * 6),
      won: true,
      matchPlayed: true,
      gameMode: 'Oh My Card Duel',
    });
    setHlFeedback(`Cashed out +${payout} Gold Coins to your wallet!`);
  };

  const handleRollJackpotDice = () => {
    if (diceRolling) return;
    if (diceStake > 0 && coinsBalance < diceStake) {
      setDiceResultMsg(`Need ${diceStake} Gold Coins to roll! Tap + Buy Gold above.`);
      return;
    }
    setDiceRolling(true);
    soundEngine.playDiceRoll();
    window.setTimeout(() => {
      const d1 = cryptoRandomInt(1, 7);
      const d2 = cryptoRandomInt(1, 7);
      const sum = d1 + d2;
      setDicePair([d1, d2]);
      setDiceRolling(false);
      const matched =
        (dicePick === 'low' && sum <= 6) ||
        (dicePick === 'seven' && sum === 7) ||
        (dicePick === 'high' && sum >= 8);
      if (matched) {
        const reward = dicePick === 'seven' ? diceStake * 3 : diceStake;
        soundEngine.playCashSound();
        onAwardProgress({
          coins: reward,
          xp: Math.max(25, reward),
          charms: 10,
          won: true,
          matchPlayed: true,
          gameMode: 'Jackpot Dice Win',
        });
        setDiceResultMsg(`Rolled ${d1} + ${d2} = ${sum}! Jackpot +${reward} Gold Coins!`);
      } else {
        onAwardProgress({
          coins: -diceStake,
          xp: 10,
          charms: 0,
          won: false,
          matchPlayed: true,
          gameMode: 'Jackpot Dice Loss',
        });
        setDiceResultMsg(`Rolled ${d1} + ${d2} = ${sum}. Missed! (-${diceStake} Gold Coins)`);
      }
    }, 450);
  };

  const filteredTournaments = tournaments.filter((t) =>
    gameFilter === 'all' ? true : t.game === gameFilter
  );

  const activeQuestion = triviaQuestions[triviaIdx];

  const isWinningCell = (r: number, c: number) =>
    connect4Room?.winningCells?.some(([wr, wc]) => wr === r && wc === c) || false;

  const myC4Slot =
    connect4Room?.players.findIndex((p) => p.userId === user.id) ?? -1;
  const isMyC4Turn =
    connect4Room?.status === 'playing' && connect4Room.turnSlot === myC4Slot;

  const myLudoSlot = ludoRoom?.players.findIndex((p) => p.userId === user.id) ?? -1;
  const isMyLudoTurn =
    ludoRoom?.status === 'playing' && ludoRoom.turnSlot === myLudoSlot;

  const myTttSlot = tttRoom?.players.findIndex((p) => p.userId === user.id) ?? -1;
  const isMyTttTurn =
    tttRoom?.status === 'playing' && tttRoom.turnSlot === myTttSlot;

  return (
    <div className="space-y-4 sm:space-y-5 max-w-full overflow-x-hidden">
      {/* Unified Arena Command Header + Game Selector */}
      <div className="iois-hero-bar p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 max-w-full overflow-hidden">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 border border-emerald-400/40">
            <Gamepad2 className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-white truncate">
                Esports &amp; Live Multiplayer Arena
              </h2>
              <span className="text-[11px] font-mono font-bold text-emerald-300 whitespace-nowrap">
                {onlineUsers} Online
              </span>
              <button
                type="button"
                onClick={() => onOpenGoldShop?.()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-mono font-extrabold"
              >
                <Coins className="w-3.5 h-3.5 text-amber-300" />
                <span>{coinsBalance.toLocaleString()} Gold</span>
                {onOpenGoldShop && <Plus className="w-3 h-3" />}
              </button>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-300 truncate mt-0.5 tabular-nums">
              ID {user.shortUserId} · Room {user.fixedRoomId} · Gaming {user.fixedGamingId} · Real Win &amp; Loss Gold Stakes
            </p>
          </div>
        </div>

        <div className="iois-tab-strip scrollbar-none shrink-0">
          {(() => {
            const claimableMissions = countClaimableMissions(user);
            return [
              { id: 'kbc', label: 'IOIS Champion', icon: Crown },
              { id: 'tournaments', label: 'Custom Rooms', icon: Crosshair },
              {
                id: 'missions',
                label:
                  claimableMissions > 0
                    ? `Missions (${claimableMissions})`
                    : 'Missions',
                icon: Target,
              },
              { id: 'connect4', label: 'Connect-4', icon: Grid },
              { id: 'ludo', label: 'Ludo', icon: Dice5 },
              { id: 'tictactoe', label: 'Tic-Tac-Toe', icon: Swords },
              { id: 'trivia', label: 'Trivia', icon: Zap },
              { id: 'reflex', label: 'Reflex', icon: Timer },
              { id: 'highlow', label: 'Oh My Card', icon: Star },
              { id: 'luckywheel', label: 'Jackpot Dice', icon: Sparkles },
            ];
          })().map((tab) => {
            const Icon = tab.icon;
            const active = arenaTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setArenaTab(tab.id as typeof arenaTab)}
                className={`iois-tab-btn ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {roomError && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold break-words">
          {roomError}
        </div>
      )}

      {/* Main Arena + Leaderboard Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Columns: Active Game Board (Full 3 cols for KBC Broadcast Stage) */}
        <div className={arenaTab === 'kbc' ? 'lg:col-span-3 space-y-5' : 'lg:col-span-2 space-y-5'}>
          {/* KAUN BANEGA IOIS CHAMPION (KBC LIVE GK + MATH STAGE) */}
          {arenaTab === 'kbc' && (
            <KbcIoisChampionGame
              user={user}
              coinsBalance={coinsBalance}
              onOpenGoldShop={onOpenGoldShop}
              onAwardProgress={onAwardProgress}
            />
          )}

          {/* MISSION CONTROL TIERED CHALLENGES */}
          {arenaTab === 'missions' && (
            <MissionControl
              user={user}
              onClaimMission={onClaimMission}
              onNavigateToArenaTab={(tab) => setArenaTab(tab)}
            />
          )}

          {/* TAB 0: FREE FIRE, BGMI/PUBG & WEPLAY CUSTOM ROOM TOURNAMENTS */}
          {arenaTab === 'tournaments' && (
            <div className="space-y-4">
              <div className="iois-hero-bar p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-extrabold flex items-center gap-2 text-white">
                      <Crosshair className="w-4 h-4 text-orange-400 shrink-0" />
                      <span className="truncate">Custom Room Scrims &amp; Community Tournaments</span>
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Free community scrims with Virtual Game Coin trophies. Room ID &amp; Password unlock 10m before start.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCreateTournament((v) => !v)}
                    className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showCreateTournament ? 'Close Form' : 'Host Custom Room'}</span>
                  </button>
                </div>

                {/* Game Filter Tabs */}
                <div className="iois-tab-strip scrollbar-none">
                  {[
                    { id: 'all', label: 'All Rooms' },
                    { id: 'free_fire', label: 'Free Fire' },
                    { id: 'bgmi_pubg', label: 'BGMI / PUBG' },
                    { id: 'weplay_party', label: 'RGN Party' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setGameFilter(f.id as typeof gameFilter)}
                      className={`iois-tab-btn ${
                        gameFilter === f.id
                          ? 'bg-amber-500 text-slate-950 shadow-sm'
                          : 'text-slate-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {trnError && (
                  <div className="p-2.5 rounded-xl bg-rose-950/80 border border-rose-500/40 text-rose-200 text-xs font-semibold">
                    {trnError}
                  </div>
                )}

                {/* Host Custom Room Form */}
                {showCreateTournament && (
                  <form
                    onSubmit={handleCreateTournament}
                    className="p-4 rounded-xl bg-slate-950/80 border border-slate-700 space-y-3 text-xs"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">Game</label>
                        <select
                          value={trnGame}
                          onChange={(e) => {
                            const g = e.target.value as CustomTournament['game'];
                            setTrnGame(g);
                            setTrnMap(
                              g === 'free_fire'
                                ? 'Bermuda'
                                : g === 'bgmi_pubg'
                                ? 'Erangel'
                                : 'RGN Voice Stage'
                            );
                          }}
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                        >
                          <option value="free_fire">Free Fire</option>
                          <option value="bgmi_pubg">BGMI / PUBG</option>
                          <option value="weplay_party">RGN Party</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-slate-300 font-semibold mb-1">
                          Room Title
                        </label>
                        <input
                          type="text"
                          required
                          value={trnTitle}
                          onChange={(e) => setTrnTitle(e.target.value)}
                          placeholder="e.g. Midnight Bermuda Squad Scrim"
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">Mode</label>
                        <select
                          value={trnMode}
                          onChange={(e) => setTrnMode(e.target.value as 'Solo' | 'Duo' | 'Squad')}
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                        >
                          <option value="Solo">Solo</option>
                          <option value="Duo">Duo</option>
                          <option value="Squad">Squad</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">Map</label>
                        <input
                          type="text"
                          value={trnMap}
                          onChange={(e) => setTrnMap(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">Max Slots</label>
                        <input
                          type="number"
                          min={2}
                          max={100}
                          value={trnSlots}
                          onChange={(e) => setTrnSlots(Number(e.target.value) || 48)}
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">
                          Start (Min)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={1440}
                          value={trnDelayMin}
                          onChange={(e) => setTrnDelayMin(Number(e.target.value) || 0)}
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">
                          Custom Room ID
                        </label>
                        <input
                          type="text"
                          required
                          value={trnRoomId}
                          onChange={(e) => setTrnRoomId(e.target.value)}
                          placeholder="e.g. 9482011"
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">
                          Room Password
                        </label>
                        <input
                          type="text"
                          value={trnRoomPass}
                          onChange={(e) => setTrnRoomPass(e.target.value)}
                          placeholder="e.g. 7788"
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-300 font-semibold mb-1">
                          Trophy Coins (Virtual)
                        </label>
                        <input
                          type="number"
                          min={50}
                          max={25000}
                          value={trnPrizeCoins}
                          onChange={(e) => setTrnPrizeCoins(Number(e.target.value) || 500)}
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={trnCreating}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl"
                      >
                        {trnCreating ? 'Publishing...' : 'Publish Custom Room'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Custom Room Cards */}
              {filteredTournaments.length === 0 ? (
                <div className="iois-card p-8 sm:p-10 text-center space-y-2">
                  <Crosshair className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    No Custom Rooms in This Filter Yet
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Click <strong>Host Custom Room</strong> above to publish a Free Fire, BGMI/PUBG, or RGN community room with an automatic Room ID &amp; Password countdown timer.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredTournaments.map((t) => {
                    const isJoined = t.joinedPlayers.some((p) => p.userId === user.id);
                    const isHost = t.hostUid === user.id;
                    const revealInMs = new Date(t.revealAt).getTime() - nowMs;
                    const startsInMs = new Date(t.startsAt).getTime() - nowMs;
                    const gameLabel =
                      t.game === 'free_fire'
                        ? 'Free Fire'
                        : t.game === 'bgmi_pubg'
                        ? 'BGMI / PUBG'
                        : 'RGN Party';
                    const uidValue = joinUidDrafts[t.id] ?? defaultUidForGame(t.game);

                    return (
                      <div
                        key={t.id}
                        className="iois-card p-4 sm:p-5 space-y-3 overflow-hidden"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
                          <div className="space-y-1 min-w-0 flex-1">
                            <p className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400 truncate">
                              {gameLabel} · {t.mode} · {t.mapName} · 🏆 {t.prizeCoins.toLocaleString()} Coins
                            </p>
                            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{t.title}</h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              Hosted by <span className="font-semibold text-slate-700 dark:text-slate-200">{t.hostName}</span> · Slots:{' '}
                              <span className="font-mono font-bold text-slate-900 dark:text-white">
                                {t.joinedPlayers.length}/{t.maxSlots}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 text-xs font-mono shrink-0">
                            <span
                              className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 font-bold whitespace-nowrap ${
                                startsInMs <= 0
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-slate-900 border-slate-800 text-amber-300'
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>
                                {startsInMs <= 0
                                  ? 'Match Live'
                                  : `Starts ${formatCountdown(startsInMs)}`}
                              </span>
                            </span>
                          </div>
                        </div>

                        {/* Room ID / Password Reveal Box */}
                        {isJoined || isHost ? (
                          !t.roomLocked && t.roomId ? (
                            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                              <div className="flex flex-wrap items-center gap-3">
                                <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
                                  <Unlock className="w-3.5 h-3.5" /> Room Credentials Unlocked:
                                </span>
                                <span className="font-mono font-extrabold text-slate-900 bg-white px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center gap-1.5">
                                  ID: {t.roomId}
                                  <button
                                    type="button"
                                    onClick={() => copyText(t.roomId || '', `${t.id}_id`)}
                                    className="text-emerald-700 hover:text-emerald-900"
                                    title="Copy Room ID"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </span>
                                <span className="font-mono font-extrabold text-slate-900 bg-white px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center gap-1.5">
                                  <KeyRound className="w-3 h-3 text-emerald-700" />
                                  Pass: {t.roomPassword}
                                  <button
                                    type="button"
                                    onClick={() => copyText(t.roomPassword || '', `${t.id}_pw`)}
                                    className="text-emerald-700 hover:text-emerald-900"
                                    title="Copy Password"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </span>
                              </div>
                              {(copiedKey === `${t.id}_id` || copiedKey === `${t.id}_pw`) && (
                                <span className="text-[11px] font-bold text-emerald-700">
                                  Copied!
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs text-slate-700">
                              <span className="flex items-center gap-1.5 font-semibold">
                                <Lock className="w-3.5 h-3.5 text-amber-600" />
                                Slot Confirmed! Room ID &amp; Password unlock automatically in:
                              </span>
                              <span className="font-mono font-extrabold text-slate-900">
                                {formatCountdown(revealInMs)}
                              </span>
                            </div>
                          )
                        ) : (
                          <div className="flex flex-col sm:flex-row gap-2 pt-1">
                            <input
                              type="text"
                              value={uidValue}
                              onChange={(e) =>
                                setJoinUidDrafts((d) => ({ ...d, [t.id]: e.target.value }))
                              }
                              placeholder={`Enter ${gameLabel} UID to join`}
                              className="flex-1 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl"
                            />
                            <button
                              type="button"
                              disabled={t.joinedPlayers.length >= t.maxSlots}
                              onClick={() => handleJoinTournament(t)}
                              className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl touch-btn"
                            >
                              {t.joinedPlayers.length >= t.maxSlots ? 'Room Full' : 'Join Free Slot'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Join Room Code Bar + Open Lobbies */}
          {(arenaTab === 'connect4' || arenaTab === 'ludo' || arenaTab === 'tictactoe') && (
            <div className="iois-card p-4 space-y-3">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void createRoom(arenaTab, false)}
                    className="iois-btn bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>
                      New {arenaTab === 'ludo' ? '2–4P' : '2P'} Room
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void createRoom(arenaTab, false, user.fixedRoomId)}
                    className="iois-btn font-mono bg-sky-600 hover:bg-sky-700 text-white"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>My Room ({user.fixedRoomId})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void createRoom(arenaTab, true)}
                    className="iois-btn bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white"
                  >
                    <Bot className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Play vs Bots</span>
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void joinRoomByCode(joinCode, arenaTab);
                  }}
                  className="flex gap-1.5 shrink-0"
                >
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Room Code"
                    className="px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl w-36 sm:w-44 uppercase min-w-0"
                  />
                  <button
                    type="submit"
                    className="iois-btn bg-amber-500 hover:bg-amber-400 text-slate-950"
                  >
                    Join
                  </button>
                </form>
              </div>

              {openRooms.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 font-semibold">Live Lobbies:</span>
                  {openRooms.map((r) => (
                    <button
                      key={r.roomId}
                      type="button"
                      onClick={() => void joinRoomByCode(r.roomId, r.gameType)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 font-mono text-[11px] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span className="font-bold text-slate-900 dark:text-white">{r.roomId}</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        ({r.gameType === 'connect4' ? 'C4' : r.gameType === 'ludo' ? 'Ludo' : 'TTT'} · {r.playerCount}/
                        {r.maxPlayers})
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 1: CONNECT-4 LIVE DUEL */}
          {arenaTab === 'connect4' && (
            <div className="iois-card p-5 space-y-4">
              {!connect4Room ? (
                <div className="py-8 text-center space-y-3">
                  <Grid className="w-10 h-10 text-emerald-600 mx-auto" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Connect-4 Live 2-Player Duel
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Create a 2P Online Room and share the Room Code with a friend, or click{' '}
                    <strong>Play vs CyberBot Now</strong> (+80 Coins, +120 XP, +25 Charms on win).
                  </p>
                  <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => createRoom('connect4', true)}
                      className="iois-btn bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      Play vs CyberBot Now
                    </button>
                    <button
                      type="button"
                      onClick={() => createRoom('connect4', false)}
                      className="iois-btn bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white"
                    >
                      Host 2P Friend Room
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900">
                        Room {connect4Room.roomId}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard.writeText(connect4Room.roomId)}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
                        title="Copy Room Code"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {connect4Room.players.map((pl, idx) => (
                        <span
                          key={pl.userId}
                          className={`px-2.5 py-1 rounded-lg font-bold border flex items-center gap-1.5 ${
                            connect4Room.turnSlot === idx &&
                            connect4Room.status === 'playing'
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                              : 'border-slate-200 bg-slate-50 text-slate-700'
                          }`}
                        >
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              idx === 0 ? 'bg-amber-400' : 'bg-rose-500'
                            }`}
                          />
                          <span>{pl.userName}</span>
                        </span>
                      ))}
                      {connect4Room.status === 'finished' && (
                        <button
                          type="button"
                          onClick={() => void handleRoomRematch(connect4Room.roomId)}
                          className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Rematch</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Status Pill */}
                  <div className="text-center text-xs font-bold">
                    {connect4Room.status === 'waiting' && (
                      <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 inline-block">
                        Waiting for Player 2 to join Room {connect4Room.roomId}...
                      </span>
                    )}
                    {connect4Room.status === 'playing' && (
                      <span
                        className={`px-3 py-1.5 rounded-xl inline-block ${
                          isMyC4Turn
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {isMyC4Turn
                          ? 'Your Turn — Tap any column to drop your disc!'
                          : `${
                              connect4Room.players[connect4Room.turnSlot]?.userName ||
                              'Opponent'
                            }'s Turn...`}
                      </span>
                    )}
                    {connect4Room.status === 'finished' && (
                      <span className="px-4 py-1.5 rounded-xl bg-slate-900 text-amber-300 inline-block">
                        {connect4Room.winnerSlot === -1
                          ? 'Match Draw! Well played.'
                          : `${
                              connect4Room.players[connect4Room.winnerSlot ?? 0]
                                ?.userName
                            } Wins Connect-4!`}
                      </span>
                    )}
                  </div>

                  {/* 6x7 Interactive Connect-4 Grid */}
                  <div className="bg-blue-900 p-3 sm:p-4 rounded-2xl max-w-md mx-auto shadow-inner border-4 border-blue-950">
                    <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                      {connect4Room.board.map((row, rIdx) =>
                        row.map((cell, cIdx) => {
                          const winCell = isWinningCell(rIdx, cIdx);
                          return (
                            <button
                              key={`${rIdx}-${cIdx}`}
                              type="button"
                              disabled={!isMyC4Turn || connect4Room.board[0][cIdx] !== 0}
                              onClick={() =>
                                void handleRoomMove(connect4Room.roomId, { col: cIdx })
                              }
                              aria-label={`Column ${cIdx + 1}`}
                              className={`aspect-square rounded-full transition-all border-2 ${
                                winCell
                                  ? 'ring-4 ring-emerald-300 scale-105'
                                  : ''
                              } ${
                                cell === 1
                                  ? 'bg-amber-400 border-amber-200 shadow-md'
                                  : cell === 2
                                  ? 'bg-rose-500 border-rose-300 shadow-md'
                                  : isMyC4Turn && connect4Room.board[0][cIdx] === 0
                                  ? 'bg-slate-900/75 border-blue-800 hover:bg-blue-700/70 cursor-pointer'
                                  : 'bg-slate-900/75 border-blue-800'
                              }`}
                            />
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: LUDO DICE SPRINT PARTY (2-4P) */}
          {arenaTab === 'ludo' && (
            <div className="iois-card p-5 space-y-4">
              {!ludoRoom ? (
                <div className="py-8 text-center space-y-3">
                  <Dice5 className="w-10 h-10 text-amber-500 mx-auto" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Ludo Dice Sprint Party (2–4 Online Players)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Race across 36 tiles! Land on safe ★ tiles for protection, roll a 6 for a bonus turn, kick opponents back to start, and reach Tile 36 first.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => createRoom('ludo', true)}
                      className="iois-btn bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      Start 4-Player Party vs Bots
                    </button>
                    <button
                      type="button"
                      onClick={() => createRoom('ludo', false)}
                      className="iois-btn bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white"
                    >
                      Host 2–4P Friend Party
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900">
                        Ludo Room {ludoRoom.roomId}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard.writeText(ludoRoom.roomId)}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
                        title="Copy Room Code"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {ludoRoom.lastRoll !== null && (
                        <span className="px-3 py-1 rounded-xl bg-slate-900 text-amber-300 font-mono text-xs font-extrabold">
                          🎲 Rolled: {ludoRoom.lastRoll}
                        </span>
                      )}
                      {ludoRoom.status === 'finished' && (
                        <button
                          type="button"
                          onClick={() => void handleRoomRematch(ludoRoom.roomId)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Rematch</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live Event Banner */}
                  <div className="p-3 rounded-xl bg-slate-900 text-emerald-300 text-xs font-semibold flex items-center justify-between gap-2">
                    <span>{ludoRoom.lastEvent}</span>
                    {ludoRoom.status === 'playing' && (
                      <button
                        type="button"
                        disabled={!isMyLudoTurn}
                        onClick={() => void handleRoomMove(ludoRoom.roomId, {})}
                        className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold flex items-center gap-1.5 shrink-0 touch-btn"
                      >
                        <Dice5 className="w-4 h-4" />
                        <span>{isMyLudoTurn ? 'ROLL DICE' : 'Wait...'}</span>
                      </button>
                    )}
                  </div>

                  {/* Player Race Lanes */}
                  <div className="space-y-2.5">
                    {ludoRoom.players.map((pl, idx) => {
                      const pos = ludoRoom.positions[idx] || 0;
                      const pct = Math.round((pos / 36) * 100);
                      const isTurn =
                        ludoRoom.status === 'playing' && ludoRoom.turnSlot === idx;
                      return (
                        <div
                          key={pl.userId}
                          className={`p-3 rounded-xl border ${
                            isTurn
                              ? 'border-emerald-500 bg-emerald-50/40'
                              : 'border-slate-200 bg-slate-50/60'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <div className="flex items-center gap-2 font-bold text-slate-900">
                              <span
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: pl.color }}
                              />
                              <span>{pl.userName}</span>
                              {isTurn && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                                  TURN
                                </span>
                              )}
                            </div>
                            <span className="font-mono font-bold text-slate-700">
                              Tile {pos} / 36
                            </span>
                          </div>
                          <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${pct}%`, backgroundColor: pl.color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Visual 36-Tile Board */}
                  <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5 pt-1">
                    {Array.from({ length: 37 }, (_, tile) => {
                      const occupants = ludoRoom.players.filter(
                        (_p, idx) => (ludoRoom.positions[idx] || 0) === tile
                      );
                      const isSafe = LUDO_SAFE_TILES.has(tile);
                      const isFinish = tile === 36;
                      return (
                        <div
                          key={tile}
                          className={`h-11 rounded-lg border flex flex-col items-center justify-center relative text-[10px] font-mono ${
                            isFinish
                              ? 'bg-amber-100 border-amber-400 text-amber-900 font-extrabold'
                              : isSafe
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-slate-50 border-slate-200 text-slate-400'
                          }`}
                        >
                          <span className="flex items-center gap-0.5">
                            {isSafe && tile > 0 && <Star className="w-2.5 h-2.5" />}
                            {isFinish ? 'HOME' : tile}
                          </span>
                          {occupants.length > 0 && (
                            <div className="flex gap-0.5 mt-0.5">
                              {occupants.map((occ) => (
                                <span
                                  key={occ.userId}
                                  title={occ.userName}
                                  className="w-2.5 h-2.5 rounded-full border border-white shadow-xs"
                                  style={{ backgroundColor: occ.color }}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2B: LIVE MULTIPLAYER TIC-TAC-TOE DUEL */}
          {arenaTab === 'tictactoe' && (
            <div className="iois-card p-5 space-y-4">
              {!tttRoom ? (
                <div className="py-8 text-center space-y-3">
                  <Swords className="w-10 h-10 text-emerald-600 mx-auto" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Tic-Tac-Toe Live 2-Player Arena
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Host a live 2-Player room and share the Room Code with any online friend, or click{' '}
                    <strong>Play Live vs CyberBot</strong> (+40 Coins, +55 XP &amp; +14 Charms on win).
                  </p>
                  <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => void createRoom('tictactoe', true)}
                      className="iois-btn bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      Play Live vs CyberBot
                    </button>
                    <button
                      type="button"
                      onClick={() => void createRoom('tictactoe', false)}
                      className="iois-btn bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white"
                    >
                      Host 2P Friend Duel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900">
                        TTT Room {tttRoom.roomId}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(tttRoom.roomId, `ttt_${tttRoom.roomId}`)}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
                        title="Copy Room Code"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {tttRoom.players.map((pl, idx) => (
                        <span
                          key={pl.userId}
                          className={`px-2.5 py-1 rounded-lg font-bold border flex items-center gap-1.5 ${
                            tttRoom.turnSlot === idx && tttRoom.status === 'playing'
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                              : 'border-slate-200 bg-slate-50 text-slate-700'
                          }`}
                        >
                          <span className={idx === 0 ? 'text-emerald-600 font-black' : 'text-amber-600 font-black'}>
                            {idx === 0 ? 'X' : 'O'}
                          </span>
                          <span>{pl.userName}</span>
                        </span>
                      ))}
                      {tttRoom.status === 'finished' && (
                        <button
                          type="button"
                          onClick={() => void handleRoomRematch(tttRoom.roomId)}
                          className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Rematch</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="text-center text-xs font-bold">
                    {tttRoom.status === 'waiting' && (
                      <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 inline-block">
                        Waiting for Player 2 to join Room {tttRoom.roomId}...
                      </span>
                    )}
                    {tttRoom.status === 'playing' && (
                      <span
                        className={`px-3 py-1.5 rounded-xl inline-block ${
                          isMyTttTurn ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {isMyTttTurn
                          ? `Your Turn (${myTttSlot === 0 ? 'X' : 'O'}) — Tap any open tile!`
                          : `${tttRoom.players[tttRoom.turnSlot]?.userName || 'Opponent'}'s Turn...`}
                      </span>
                    )}
                    {tttRoom.status === 'finished' && (
                      <span className="px-4 py-1.5 rounded-xl bg-slate-900 text-amber-300 inline-block">
                        {tttRoom.winnerSlot === -1
                          ? 'Match Draw! Hit Rematch for another round.'
                          : `${tttRoom.players[tttRoom.winnerSlot ?? 0]?.userName || 'Winner'} Wins!`}
                      </span>
                    )}
                  </div>

                  <div className="max-w-xs mx-auto grid grid-cols-3 gap-2.5 bg-slate-900 p-3.5 rounded-2xl border border-slate-800">
                    {tttRoom.board.map((cell, idx) => {
                      const symbol = cell === 1 ? 'X' : cell === 2 ? 'O' : null;
                      const isWinCell = tttRoom.winningLine?.includes(idx) || false;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={cell !== 0 || !isMyTttTurn}
                          onClick={() => void handleRoomMove(tttRoom.roomId, { index: idx })}
                          className={`aspect-square rounded-xl text-3xl font-black flex items-center justify-center transition-all border ${
                            isWinCell ? 'ring-4 ring-emerald-300 scale-105' : ''
                          } ${
                            symbol === 'X'
                              ? 'bg-emerald-600/25 border-emerald-400 text-emerald-300'
                              : symbol === 'O'
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : isMyTttTurn
                              ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white cursor-pointer'
                              : 'bg-slate-800 border-slate-700 text-white'
                          }`}
                        >
                          {symbol}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LIVE OPENTDB TRIVIA BATTLE */}
          {arenaTab === 'trivia' && (
            <div className="iois-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg">
                  {triviaSource === 'live_opentdb'
                    ? 'Live OpenTDB Feed'
                    : 'Curated Gaming Deck'}{' '}
                  · Streak {triviaStreak}x
                </span>
                <button
                  type="button"
                  onClick={loadLiveTrivia}
                  disabled={triviaLoading}
                  className="iois-btn bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${triviaLoading ? 'animate-spin' : ''}`}
                  />
                  <span>Refresh Questions</span>
                </button>
              </div>

              {activeQuestion ? (
                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-slate-900 text-white space-y-1.5">
                    <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                      {activeQuestion.category} · {activeQuestion.difficulty}
                    </div>
                    <div className="text-sm sm:text-base font-bold leading-snug break-words">
                      {activeQuestion.question}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeQuestion.options.map((opt) => {
                      const isPicked = triviaAnswered === opt;
                      const isRight = opt === activeQuestion.correctAnswer;
                      let style =
                        'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-emerald-400';
                      if (triviaAnswered) {
                        if (isRight) {
                          style =
                            'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold';
                        } else if (isPicked) {
                          style = 'bg-rose-50 dark:bg-rose-950/70 border-rose-500 text-rose-800 dark:text-rose-200';
                        }
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={Boolean(triviaAnswered)}
                          onClick={() => handleAnswerTrivia(opt)}
                          className={`p-3.5 rounded-xl border text-left text-xs sm:text-sm transition-all touch-btn break-words ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {triviaAnswered && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {triviaAnswered === activeQuestion.correctAnswer
                          ? 'Correct! Coins, XP & Charms awarded.'
                          : `Answer: ${activeQuestion.correctAnswer}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setTriviaAnswered(null);
                          if (triviaIdx + 1 < triviaQuestions.length) {
                            setTriviaIdx((i) => i + 1);
                          } else {
                            void loadLiveTrivia();
                          }
                        }}
                        className="iois-btn bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        Next Question →
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                  Loading live multiplayer trivia...
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MILLISECOND REFLEX & BPM RHYTHM */}
          {arenaTab === 'reflex' && (
            <div className="iois-card p-5 space-y-4">
              <div className="iois-tab-strip-light scrollbar-none w-fit max-w-full">
                <button
                  type="button"
                  onClick={() => setSubReflexMode('reflex')}
                  className={`iois-tab-btn ${
                    subReflexMode === 'reflex'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Reflex Duel
                </button>
                <button
                  type="button"
                  onClick={() => setSubReflexMode('rhythm')}
                  className={`iois-tab-btn ${
                    subReflexMode === 'rhythm'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  BPM Rhythm Arena
                </button>
              </div>

              {subReflexMode === 'reflex' ? (
                <div className="space-y-4 text-center py-2">
                  <div
                    onClick={handleReflexTap}
                    className={`rounded-2xl p-10 cursor-pointer select-none transition-all border-2 ${
                      reflexPhase === 'ready'
                        ? 'bg-emerald-500 border-emerald-400 text-white'
                        : reflexPhase === 'waiting'
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'bg-slate-900 border-slate-800 text-white'
                    }`}
                  >
                    <Timer className="w-10 h-10 mx-auto mb-3" />
                    <div className="text-lg font-extrabold">
                      {reflexPhase === 'idle' &&
                        (reflexMs === -1
                          ? 'Too Early! Wait for GREEN.'
                          : 'Millisecond Reflex Duel')}
                      {reflexPhase === 'waiting' && 'Hold Steady... Wait for GREEN!'}
                      {reflexPhase === 'ready' && 'TAP NOW!'}
                      {reflexPhase === 'done' && `${reflexMs} ms Reaction Time!`}
                    </div>
                    <p className="text-xs opacity-80 mt-1">
                      {reflexPhase === 'waiting' || reflexPhase === 'ready'
                        ? 'Tap anywhere inside this pad as fast as possible'
                        : 'Beat 260ms for +35 Coins, +55 XP & +10 Charms'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={startReflexDuel}
                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl touch-btn"
                  >
                    {reflexPhase === 'waiting' ? 'Restart Test' : 'Start Reflex Duel'}
                  </button>
                </div>
              ) : (
                <div className="space-y-4 text-center py-2">
                  <div className="p-6 rounded-2xl bg-slate-900 text-white space-y-3">
                    <Zap className="w-9 h-9 text-amber-400 mx-auto" />
                    <div className="text-xl font-extrabold font-mono">
                      {musicBpm} BPM · Score: {rhythmScore}
                    </div>
                    <p className="text-xs text-slate-300">
                      Tap in sync with the live beat pulse! Within 90ms earns Coins, XP & Charms.
                    </p>
                    {rhythmOffsetMs !== null && (
                      <div className="text-xs font-mono text-emerald-400">
                        Timing Accuracy: {rhythmOffsetMs} ms offset
                      </div>
                    )}
                  </div>

                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleRhythmTap}
                      className="px-8 py-4 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-sm font-extrabold rounded-2xl transition-all touch-btn"
                    >
                      {rhythmActive ? 'TAP ON BEAT!' : 'Start Beat Arena'}
                    </button>
                    {rhythmActive && (
                      <button
                        type="button"
                        onClick={() => setRhythmActive(false)}
                        className="px-4 py-4 bg-slate-100 text-slate-700 text-xs font-bold rounded-2xl"
                      >
                        Stop
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: OH MY CARD (HIGH-LOW STREAK DUEL) */}
          {arenaTab === 'highlow' && (
            <div className="iois-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    Oh My Card · High-Low Streak Duel
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Win builds your Gold pot — busting deducts your selected stake from real balance.
                  </p>
                </div>
                <div className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  Streak {hlStreak}x · Pot {hlBankedCoins} Gold
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-slate-500">Stake:</span>
                  {[0, 15, 20, 50].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={hlBankedCoins > 0}
                      onClick={() => setHlStake(amt)}
                      className={`px-2.5 py-1 rounded-lg font-bold border ${
                        hlStake === amt
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      } disabled:opacity-50`}
                    >
                      {amt === 0 ? 'Free' : `${amt} Gold`}
                    </button>
                  ))}
                </div>
                {onOpenGoldShop && coinsBalance < hlStake && (
                  <button
                    type="button"
                    onClick={onOpenGoldShop}
                    className="px-2.5 py-1 rounded-lg bg-[#FF5E3A] text-white font-bold"
                  >
                    + Recharge Gold
                  </button>
                )}
              </div>

              <div className="py-6 px-4 rounded-2xl bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white flex flex-col items-center justify-center gap-4 border border-emerald-500/40">
                <div className="w-28 h-40 rounded-2xl bg-white text-slate-950 shadow-2xl border-2 border-amber-300 flex flex-col justify-between p-3 select-none">
                  <div
                    className={`text-lg font-black leading-none ${
                      hlCard.suit === '♥' || hlCard.suit === '♦'
                        ? 'text-rose-600'
                        : 'text-slate-900'
                    }`}
                  >
                    {formatCardRank(hlCard.rank)}
                    <span className="block text-sm">{hlCard.suit}</span>
                  </div>
                  <div
                    className={`text-4xl font-black text-center ${
                      hlCard.suit === '♥' || hlCard.suit === '♦'
                        ? 'text-rose-600'
                        : 'text-slate-900'
                    }`}
                  >
                    {hlCard.suit}
                  </div>
                  <div
                    className={`text-lg font-black leading-none self-end rotate-180 ${
                      hlCard.suit === '♥' || hlCard.suit === '♦'
                        ? 'text-rose-600'
                        : 'text-slate-900'
                    }`}
                  >
                    {formatCardRank(hlCard.rank)}
                    <span className="block text-sm">{hlCard.suit}</span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm font-semibold text-emerald-100 text-center">
                  {hlFeedback}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleHighLowGuess('lower')}
                    className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm cursor-pointer"
                  >
                    Lower or Equal ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHighLowGuess('higher')}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer"
                  >
                    Higher or Equal ↑
                  </button>
                  {hlBankedCoins > 0 && (
                    <button
                      type="button"
                      onClick={handleCashOutHighLow}
                      className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-black text-xs sm:text-sm cursor-pointer"
                    >
                      Cash Out +{hlBankedCoins} Gold
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: JACKPOT SPIN & DICE */}
          {arenaTab === 'luckywheel' && (
            <div className="iois-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    Jackpot Dice &amp; Lucky 7 Arena
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Real Gold roll: win adds prize Coins, miss deducts your roll stake.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {[15, 25, 50, 100].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={diceRolling}
                      onClick={() => setDiceStake(amt)}
                      className={`px-2.5 py-1 rounded-lg font-bold border ${
                        diceStake === amt
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {amt} Gold
                    </button>
                  ))}
                  {onOpenGoldShop && coinsBalance < diceStake && (
                    <button
                      type="button"
                      onClick={onOpenGoldShop}
                      className="px-2.5 py-1 rounded-lg bg-[#FF5E3A] text-white font-bold"
                    >
                      + Buy Gold
                    </button>
                  )}
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-gradient-to-br from-rose-950 via-slate-900 to-indigo-950 text-white space-y-5 text-center border border-rose-500/30">
                <div className="flex items-center justify-center gap-4">
                  {dicePair.map((val, i) => (
                    <div
                      key={i}
                      className={`w-20 h-20 rounded-2xl bg-white text-slate-950 font-black text-3xl flex items-center justify-center shadow-xl border-2 border-amber-300 tabular-nums ${
                        diceRolling ? 'animate-bounce' : ''
                      }`}
                    >
                      {val}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {[
                    { id: 'low' as const, label: `Low (2–6) · +${diceStake} Gold` },
                    { id: 'seven' as const, label: `Lucky 7 · +${diceStake * 3} Gold` },
                    { id: 'high' as const, label: `High (8–12) · +${diceStake} Gold` },
                  ].map((zone) => (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => setDicePick(zone.id)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        dicePick === zone.id
                          ? 'bg-amber-400 border-amber-200 text-slate-950'
                          : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                      }`}
                    >
                      {zone.label}
                    </button>
                  ))}
                </div>

                <p className="text-xs sm:text-sm font-semibold text-amber-100">{diceResultMsg}</p>

                <button
                  type="button"
                  disabled={diceRolling}
                  onClick={handleRollJackpotDice}
                  className="px-7 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-sm shadow-lg disabled:opacity-60 cursor-pointer"
                >
                  {diceRolling ? 'Rolling...' : `Roll (${diceStake} Gold Stake)`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Live Global Leaderboard + Squad Finder Chat */}
        <div className="space-y-5 min-w-0">
          <div className="iois-card p-5 flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="truncate">Global Arena Leaderboard</span>
              </h3>
              <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 font-bold whitespace-nowrap">
                Live
              </span>
            </div>

            <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800 mt-2 overflow-y-auto max-h-[320px]">
              {leaderboard.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Play Connect-4, Ludo, Trivia or Reflex Duel to claim #1!
                </div>
              ) : (
                leaderboard.map((entry, idx) => (
                  <div
                    key={entry.userId}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center font-mono font-bold shrink-0 ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                          <span className="truncate">{entry.userName}</span>
                          {typeof entry.level === 'number' && (
                            <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                              L{entry.level}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                          <span>{entry.shortUserId}</span>
                          {typeof entry.charmPoints === 'number' && (
                            <span className="inline-flex items-center gap-0.5 text-rose-500">
                              <Heart className="w-2.5 h-2.5 fill-rose-500" />
                              {entry.charmPoints}
                            </span>
                          )}
                          {entry.bestReactionMs && (
                            <span>· {entry.bestReactionMs}ms</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono font-extrabold text-emerald-700 dark:text-emerald-400 shrink-0">
                      {entry.score} pts
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Live Community Squad Finder Chat */}
          <div className="iois-card p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 min-w-0">
                <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">Squad Finder Chat</span>
              </h3>
              <select
                value={chatGameTag}
                onChange={(e) => setChatGameTag(e.target.value)}
                aria-label="Squad tag"
                className="text-[11px] font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-700 dark:text-slate-200 shrink-0"
              >
                <option value="Free Fire">Free Fire</option>
                <option value="BGMI/PUBG">BGMI/PUBG</option>
                <option value="ioisplay Party">RGN Party</option>
                <option value="Connect-4">Connect-4</option>
                <option value="Ludo">Ludo</option>
              </select>
            </div>

            <div
              ref={squadChatBoxRef}
              className="h-52 overflow-y-auto space-y-2 pr-1 text-xs"
            >
              {squadChat.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center text-slate-400 px-3">
                  Post your Free Fire UID, BGMI ID, or room code here to find teammates!
                </div>
              ) : (
                squadChat.map((m) => (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-xl border ${
                      m.userId === user.id
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] mb-0.5 min-w-0">
                      <span className="font-bold text-slate-900 dark:text-white truncate">
                        {m.sender}{' '}
                        {m.shortUserId && (
                          <span className="font-mono text-slate-400">({m.shortUserId})</span>
                        )}
                      </span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                        {m.gameTag}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-200 break-words">{m.text}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendSquadChat} className="flex gap-1.5">
              <input
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                placeholder={`Drop ${chatGameTag} squad callout...`}
                maxLength={240}
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                aria-label="Send squad message"
                className="iois-btn bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
