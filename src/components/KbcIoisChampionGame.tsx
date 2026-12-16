import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Award,
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  DoorOpen,
  Globe2,
  HelpCircle,
  Lock,
  RefreshCw,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import kbcStudioStageImg from '../assets/images/kbc_studio_hotseat_stage_1796922000894.jpg';
import { KbcQuestion, KbcQuizMode, UserProfile } from '../types';
import { LiveApi } from '../lib/realtimeClient';
import { soundEngine } from '../utils/sound';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

interface LadderStep {
  level: number;
  coins: number;
  label: string;
  isPadav?: boolean;
  isGrand?: boolean;
  timerSeconds: number | null;
}

const KBC_LADDER: LadderStep[] = [
  { level: 1, coins: 75, label: '75 Coins', timerSeconds: 30 },
  { level: 2, coins: 150, label: '150 Coins', timerSeconds: 30 },
  { level: 3, coins: 300, label: '300 Coins', timerSeconds: 30 },
  { level: 4, coins: 500, label: '500 Coins · Padav 1', isPadav: true, timerSeconds: 30 },
  { level: 5, coins: 800, label: '800 Coins', timerSeconds: 45 },
  { level: 6, coins: 1200, label: '1,200 Coins', timerSeconds: 45 },
  { level: 7, coins: 1800, label: '1,800 Coins', timerSeconds: 45 },
  { level: 8, coins: 2500, label: '2,500 Coins', timerSeconds: 45 },
  { level: 9, coins: 3500, label: '3,500 Coins · Padav 2', isPadav: true, timerSeconds: null },
  { level: 10, coins: 4500, label: '4,500 Coins', timerSeconds: null },
  { level: 11, coins: 6000, label: '6,000 Coins', timerSeconds: null },
  {
    level: 12,
    coins: 10000,
    label: '10,000 Coins · IOIS CHAMPION',
    isGrand: true,
    timerSeconds: null,
  },
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface AnsweredRecord {
  level: number;
  question: KbcQuestion;
  chosen: string | null;
  isCorrect: boolean;
  coinsAtStake: number;
  elapsedSec: number;
}

interface KbcIoisChampionGameProps {
  user: UserProfile;
  coinsBalance?: number;
  onOpenGoldShop?: () => void;
  onAwardProgress: (params: {
    coins: number;
    xp: number;
    charms: number;
    won?: boolean;
    matchPlayed?: boolean;
    gameMode: string;
    silentSound?: boolean;
  }) => void;
}

const HostPortraitEmblem: React.FC<{ speaking?: boolean }> = ({ speaking }) => (
  <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 p-[2.5px] shrink-0 shadow-[0_0_24px_rgba(251,191,36,0.38)]">
    <div className="w-full h-full rounded-full bg-[#090E2C] flex items-center justify-center overflow-hidden relative">
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <defs>
          <radialGradient id="hostGlow" cx="50%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#070B22" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="40" cy="40" r="38" fill="url(#hostGlow)" />
        <path
          d="M12 76 C14 58, 25 54, 40 54 C55 54, 66 58, 68 76 Z"
          fill="#11193F"
          stroke="#FBBF24"
          strokeWidth="1.2"
        />
        <path d="M33 54 L40 65 L47 54 Z" fill="#F8FAFC" />
        <path d="M35 55 L40 58 L45 55 L45 59 L40 57 L35 59 Z" fill="#F59E0B" />
        <ellipse cx="40" cy="34" rx="13" ry="15" fill="#D4A373" />
        <path
          d="M27 31 C27 18, 53 18, 53 31 C52 24, 46 21, 40 21 C34 21, 28 24, 27 31 Z"
          fill="#E2E8F0"
        />
        <rect
          x="30.5"
          y="30"
          width="8"
          height="5"
          rx="1.2"
          fill="none"
          stroke="#1E293B"
          strokeWidth="1.5"
        />
        <rect
          x="41.5"
          y="30"
          width="8"
          height="5"
          rx="1.2"
          fill="none"
          stroke="#1E293B"
          strokeWidth="1.5"
        />
        <line x1="38.5" y1="32.5" x2="41.5" y2="32.5" stroke="#1E293B" strokeWidth="1.4" />
        <path d="M33 41 C34 49, 46 49, 47 41 C45 43, 35 43, 33 41 Z" fill="#E2E8F0" />
        <line
          x1="36.5"
          y1="41"
          x2="43.5"
          y2="41"
          stroke="#9A6B4C"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <circle cx="48" cy="63" r="1.8" fill="#FDE047" />
      </svg>
      {speaking && (
        <div className="absolute bottom-1 inset-x-3 h-1 rounded-full bg-amber-400/90 animate-pulse" />
      )}
    </div>
  </div>
);

export const KbcIoisChampionGame: React.FC<KbcIoisChampionGameProps> = ({
  user,
  coinsBalance = 0,
  onOpenGoldShop,
  onAwardProgress,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [quizMode, setQuizMode] = useState<KbcQuizMode>('mixed');
  const [kbcStake, setKbcStake] = useState<0 | 25>(() => (coinsBalance >= 25 ? 25 : 0));
  const [activeRunStake, setActiveRunStake] = useState<number>(0);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [questions, setQuestions] = useState<KbcQuestion[]>([]);
  const [backupQuestions, setBackupQuestions] = useState<KbcQuestion[]>([]);
  const [sourceSummary, setSourceSummary] = useState<string>('Live API GK + Math Engine');
  const [qIdx, setQIdx] = useState(0);

  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [phase, setPhase] = useState<'answering' | 'locking' | 'revealed'>('answering');
  const [timerLeft, setTimerLeft] = useState<number | null>(30);
  const [questionStartMs, setQuestionStartMs] = useState<number>(Date.now());
  const [history, setHistory] = useState<AnsweredRecord[]>([]);

  const [endReason, setEndReason] = useState<'champion' | 'quit' | 'wrong' | 'timeout' | null>(
    null
  );
  const [finalCoinsWon, setFinalCoinsWon] = useState(0);
  const [showReview, setShowReview] = useState(false);

  const [used5050, setUsed5050] = useState(false);
  const [usedAudience, setUsedAudience] = useState(false);
  const [usedFlip, setUsedFlip] = useState(false);
  const [usedExpert, setUsedExpert] = useState(false);

  const [hiddenOptions, setHiddenOptions] = useState<Set<string>>(new Set());
  const [audiencePoll, setAudiencePoll] = useState<Record<string, number> | null>(null);
  const [expertTipText, setExpertTipText] = useState<string | null>(null);

  const [hostVoiceOn, setHostVoiceOn] = useState(true);
  const [hostSpeaking, setHostSpeaking] = useState(false);
  const [hostLine, setHostLine] = useState(
    'Namaskar Deviyon aur Sajjano! Main aapka host swagat karta hoon — कौन बनेगा IOIS CHAMPION 🏆 ke is adbhut manch par!'
  );

  const awardedThisRunRef = useRef(false);
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const speakHostLine = useCallback(
    (line: string, forceSpeak = false) => {
      setHostLine(line);
      if ((!hostVoiceOn && !forceSpeak) || !soundEngine.enabled) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(line.replace(/🏆/g, ''));
        const voices = window.speechSynthesis.getVoices();
        const indianVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith('hi-in')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en'));
        if (indianVoice) utter.voice = indianVoice;
        utter.lang = indianVoice?.lang || 'hi-IN';
        utter.pitch = 0.84;
        utter.rate = 0.96;
        utter.volume = 0.92;
        utter.onstart = () => setHostSpeaking(true);
        utter.onend = () => setHostSpeaking(false);
        utter.onerror = () => setHostSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setHostSpeaking(false);
      }
    },
    [hostVoiceOn]
  );

  useEffect(() => {
    return () => {
      if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const currentQuestion = questions[qIdx] || null;
  const currentStep = KBC_LADDER[qIdx] || KBC_LADDER[0];

  const guaranteedPadavCoins = useMemo(() => {
    if (qIdx >= 9) return 3500;
    if (qIdx >= 4) return 500;
    return 0;
  }, [qIdx]);

  const currentEarnedCoins = useMemo(() => {
    if (qIdx <= 0) return 0;
    return KBC_LADDER[qIdx - 1]?.coins || 0;
  }, [qIdx]);

  const finishMatch = useCallback(
    (
      reason: 'champion' | 'quit' | 'wrong' | 'timeout',
      coinsWon: number,
      recordsSnapshot: AnsweredRecord[]
    ) => {
      setEndReason(reason);
      const settledNet =
        coinsWon > 0
          ? coinsWon
          : reason === 'wrong' || reason === 'timeout'
          ? -activeRunStake
          : 0;
      setFinalCoinsWon(settledNet);
      setGameState('ROUND_SUMMARY');

      if (!awardedThisRunRef.current) {
        awardedThisRunRef.current = true;
        const correctCount = recordsSnapshot.filter((r) => r.isCorrect).length;
        const xpGain = Math.max(25, correctCount * 35 + (reason === 'champion' ? 300 : 0));
        const charmGain = Math.max(5, correctCount * 12 + (reason === 'champion' ? 120 : 0));
        onAwardProgress({
          coins: settledNet,
          xp: xpGain,
          charms: charmGain,
          won: reason === 'champion' || settledNet >= 500,
          matchPlayed: true,
          gameMode: 'Kaun Banega IOIS Champion',
          silentSound: true,
        });
      }
    },
    [onAwardProgress, activeRunStake]
  );

  const startNewGame = async (selectedMode: KbcQuizMode = quizMode) => {
    if (kbcStake > 0 && coinsBalance < kbcStake) {
      setFetchError(`Need ${kbcStake} Gold Coins for Ranked Hotseat (or switch to Free Practice).`);
      return;
    }
    if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
    setQuizMode(selectedMode);
    setActiveRunStake(kbcStake);
    setLoadingQuiz(true);
    setFetchError(null);
    awardedThisRunRef.current = false;

    try {
      const payload = await LiveApi.getKbcQuiz(selectedMode);
      if (!payload.questions || payload.questions.length === 0) {
        throw new Error('Live quiz questions could not be loaded. Please try again.');
      }
      setQuestions(payload.questions);
      setBackupQuestions(payload.backupQuestions || []);
      setSourceSummary(payload.liveStats?.sourceSummary || 'Live API GK + Math Engine');
      setQIdx(0);
      setSelectedOpt(null);
      setPhase('answering');
      setHistory([]);
      setUsed5050(false);
      setUsedAudience(false);
      setUsedFlip(false);
      setUsedExpert(false);
      setHiddenOptions(new Set());
      setAudiencePoll(null);
      setExpertTipText(null);
      setEndReason(null);
      setFinalCoinsWon(0);
      setShowReview(false);
      setTimerLeft(KBC_LADDER[0].timerSeconds);
      setQuestionStartMs(Date.now());
      setGameState('PLAYING');

      soundEngine.playKbcIntroFanfare();
      const firstQ = payload.questions[0];
      const modeLabel =
        selectedMode === 'math_live'
          ? 'Math Live Test'
          : selectedMode === 'gk_live'
          ? 'Live GK Championship'
          : 'Kaun Banega IOIS Champion';
      speakHostLine(
        `Namaskar ${user.name}! ${modeLabel} ke Hotseat par aapka swagat hai. Aapke saamne pehla prashn ${KBC_LADDER[0].coins} Coins ke liye: ${firstQ.question}`
      );
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Unable to connect to live quiz API.');
    } finally {
      setLoadingQuiz(false);
    }
  };

  useEffect(() => {
    if (gameState !== 'PLAYING' || phase !== 'answering' || timerLeft === null) return;
    if (timerLeft <= 0) {
      soundEngine.playKbcWrong();
      const timeoutRec: AnsweredRecord | null = currentQuestion
        ? {
            level: currentStep.level,
            question: currentQuestion,
            chosen: null,
            isCorrect: false,
            coinsAtStake: currentStep.coins,
            elapsedSec: currentStep.timerSeconds || 30,
          }
        : null;
      const nextHistory = timeoutRec ? [...history, timeoutRec] : history;
      setHistory(nextHistory);
      speakHostLine(
        `Samay samapt! Tik-Tik Ghadi ruk chuki hai. Surakshit padav ke anusaar aapko milte hain ${guaranteedPadavCoins.toLocaleString()} Coins.`
      );
      finishMatch('timeout', guaranteedPadavCoins, nextHistory);
      return;
    }

    const id = window.setTimeout(() => {
      setTimerLeft((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
      if (timerLeft <= 10) {
        soundEngine.playKbcTick(timerLeft <= 5);
      } else if (timerLeft % 2 === 0) {
        soundEngine.playKbcTick(false);
      }
    }, 1000);

    return () => window.clearTimeout(id);
  }, [
    currentQuestion,
    currentStep.coins,
    currentStep.level,
    currentStep.timerSeconds,
    finishMatch,
    gameState,
    guaranteedPadavCoins,
    history,
    phase,
    speakHostLine,
    timerLeft,
  ]);

  const handlePickOption = (opt: string) => {
    if (phase !== 'answering' || hiddenOptions.has(opt)) return;
    soundEngine.playClick();
    setSelectedOpt(opt);
    const letterIdx = currentQuestion?.options.indexOf(opt) ?? -1;
    const letter = letterIdx >= 0 ? OPTION_LETTERS[letterIdx] : '';
    setHostLine(
      `Toh aapne chuna hai Option ${letter}: "${opt}". Kya Computer Ji is par taala laga dein?`
    );
  };

  const handleLockAnswer = useCallback(() => {
    if (phase !== 'answering' || !selectedOpt || !currentQuestion) return;
    const picked = selectedOpt;
    const letterIdx = currentQuestion.options.indexOf(picked);
    const letter = letterIdx >= 0 ? OPTION_LETTERS[letterIdx] : '';
    const elapsedSec = Math.max(1, Math.round((Date.now() - questionStartMs) / 1000));

    setPhase('locking');
    soundEngine.playKbcLockSuspense();
    speakHostLine(`Computer Ji... Option ${letter} ko lock kiya jaye!`);

    lockTimerRef.current = setTimeout(() => {
      const isCorrect = picked === currentQuestion.correctAnswer;
      setPhase('revealed');

      const record: AnsweredRecord = {
        level: currentStep.level,
        question: currentQuestion,
        chosen: picked,
        isCorrect,
        coinsAtStake: currentStep.coins,
        elapsedSec,
      };
      const updatedHistory = [...history, record];
      setHistory(updatedHistory);

      if (isCorrect) {
        soundEngine.playKbcCorrect();
        try {
          confetti({
            particleCount: currentStep.isGrand ? 130 : currentStep.isPadav ? 80 : 40,
            spread: currentStep.isGrand ? 105 : 65,
            origin: { y: 0.62 },
          });
        } catch {
          // silent
        }

        if (qIdx + 1 >= questions.length || currentStep.isGrand) {
          speakHostLine(
            `Adbhut! Avishvasniya! Bilkul sahi jawab! ${user.name}, aap ban chuke hain aaj ke IOIS CHAMPION — poore ${currentStep.coins.toLocaleString()} Coins ke vijeta!`
          );
          finishMatch('champion', currentStep.coins, updatedHistory);
        } else if (currentStep.isPadav) {
          speakHostLine(
            `Bahut badhai! Bilkul sahi jawab! Aapne Padav paar kar liya hai — ab ${currentStep.coins.toLocaleString()} Coins aapke surakshit hain!`
          );
        } else {
          speakHostLine(
            `Bilkul sahi jawab! Taaliyan bajti rehni chahiye! Aap jeet chuke hain ${currentStep.coins.toLocaleString()} Coins.`
          );
        }
      } else {
        soundEngine.playKbcWrong();
        speakHostLine(
          `Afsoos, yeh galat jawab hai! Sahi uttar hai "${currentQuestion.correctAnswer}". Surakshit padav ke ${guaranteedPadavCoins.toLocaleString()} Coins aapke account mein jode ja rahe hain.`
        );
        lockTimerRef.current = setTimeout(() => {
          finishMatch('wrong', guaranteedPadavCoins, updatedHistory);
        }, 2400);
      }
    }, 1150);
  }, [
    currentQuestion,
    currentStep.coins,
    currentStep.isGrand,
    currentStep.isPadav,
    currentStep.level,
    finishMatch,
    guaranteedPadavCoins,
    history,
    phase,
    qIdx,
    questionStartMs,
    questions.length,
    selectedOpt,
    speakHostLine,
    user.name,
  ]);

  const handleNextQuestion = () => {
    const nextIdx = qIdx + 1;
    if (nextIdx >= questions.length) {
      finishMatch('champion', currentStep.coins, history);
      return;
    }
    const nextQ = questions[nextIdx];
    const nextStep = KBC_LADDER[nextIdx] || KBC_LADDER[KBC_LADDER.length - 1];
    setQIdx(nextIdx);
    setSelectedOpt(null);
    setPhase('answering');
    setHiddenOptions(new Set());
    setAudiencePoll(null);
    setExpertTipText(null);
    setTimerLeft(nextStep.timerSeconds);
    setQuestionStartMs(Date.now());
    soundEngine.playClick();
    speakHostLine(
      `Agla prashn ${nextStep.coins.toLocaleString()} Coins ke liye, aapki computer screen par yeh raha: ${nextQ.question}`
    );
  };

  const handleWalkAway = () => {
    if (phase !== 'answering') return;
    soundEngine.playChime();
    speakHostLine(
      `Bahut samajhdari bhara faisla, ${user.name}! Aap Hotseat se ${currentEarnedCoins.toLocaleString()} Coins lekar ja rahe hain!`
    );
    finishMatch('quit', currentEarnedCoins, history);
  };

  const handleUse5050 = () => {
    if (used5050 || phase !== 'answering' || !currentQuestion) return;
    const wrongOpts = currentQuestion.options.filter((o) => o !== currentQuestion.correctAnswer);
    const shuffledWrong = [...wrongOpts].sort(() => Math.random() - 0.5).slice(0, 2);
    setHiddenOptions(new Set(shuffledWrong));
    if (selectedOpt && shuffledWrong.includes(selectedOpt)) {
      setSelectedOpt(null);
    }
    setUsed5050(true);
    soundEngine.playKbcLifeline();
    speakHostLine('Computer Ji, 50-50 lifeline lagai jaye — do galat vikalp screen se hataye jayein!');
  };

  const handleUseAudiencePoll = () => {
    if (usedAudience || phase !== 'answering' || !currentQuestion) return;
    const visible = currentQuestion.options.filter((o) => !hiddenOptions.has(o));
    const rightAccuracy =
      currentQuestion.difficulty === 'easy'
        ? 68
        : currentQuestion.difficulty === 'medium'
        ? 54
        : 44;
    const rightPct = rightAccuracy + Math.floor(Math.random() * 14);
    let remaining = 100 - rightPct;
    const wrongVisible = visible.filter((o) => o !== currentQuestion.correctAnswer);
    const poll: Record<string, number> = {};
    currentQuestion.options.forEach((o) => {
      poll[o] = 0;
    });
    poll[currentQuestion.correctAnswer] = rightPct;
    wrongVisible.forEach((opt, i) => {
      if (i === wrongVisible.length - 1) {
        poll[opt] = remaining;
      } else {
        const share = Math.max(2, Math.floor(remaining * (0.25 + Math.random() * 0.4)));
        poll[opt] = share;
        remaining -= share;
      }
    });
    setAudiencePoll(poll);
    setUsedAudience(true);
    soundEngine.playKbcLifeline();
    speakHostLine('Audience Poll active! Dekhte hain darshakon ka vote kis vikalp ki taraf zyada hai.');
  };

  const handleUseFlip = () => {
    if (usedFlip || phase !== 'answering' || !currentQuestion) return;
    const replacement =
      backupQuestions.find((b) => b.difficulty === currentQuestion.difficulty) ||
      backupQuestions[0];
    if (!replacement) return;
    const nextList = [...questions];
    nextList[qIdx] = replacement;
    setQuestions(nextList);
    setBackupQuestions((prev) => prev.filter((b) => b.id !== replacement.id));
    setSelectedOpt(null);
    setHiddenOptions(new Set());
    setAudiencePoll(null);
    setExpertTipText(null);
    setTimerLeft(currentStep.timerSeconds);
    setQuestionStartMs(Date.now());
    setUsedFlip(true);
    soundEngine.playKbcLifeline();
    speakHostLine(`Flip The Question! Naya prashn aapki screen par hai: ${replacement.question}`);
  };

  const handleUseExpert = () => {
    if (usedExpert || phase !== 'answering' || !currentQuestion) return;
    setExpertTipText(currentQuestion.expertHint);
    setUsedExpert(true);
    soundEngine.playKbcLifeline();
    speakHostLine(`Expert Salah ke anusaar: ${currentQuestion.expertHint}`);
  };

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (phase === 'answering' && currentQuestion) {
        const key = e.key.toUpperCase();
        const idx = OPTION_LETTERS.indexOf(key as (typeof OPTION_LETTERS)[number]);
        if (idx >= 0 && currentQuestion.options[idx]) {
          const opt = currentQuestion.options[idx];
          if (!hiddenOptions.has(opt)) {
            handlePickOption(opt);
          }
        } else if (e.key === 'Enter' && selectedOpt) {
          e.preventDefault();
          handleLockAnswer();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const summaryStats = useMemo(() => {
    const total = history.length;
    const correct = history.filter((h) => h.isCorrect).length;
    const gkTotal = history.filter((h) => h.question.kind === 'gk').length;
    const gkRight = history.filter((h) => h.question.kind === 'gk' && h.isCorrect).length;
    const mathTotal = history.filter((h) => h.question.kind === 'math').length;
    const mathRight = history.filter((h) => h.question.kind === 'math' && h.isCorrect).length;
    const avgTime =
      total > 0 ? Math.round(history.reduce((s, r) => s + r.elapsedSec, 0) / total) : 0;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { total, correct, gkTotal, gkRight, mathTotal, mathRight, avgTime, accuracy };
  }, [history]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="rounded-2xl overflow-hidden bg-[#06091F] text-white border border-amber-500/35 shadow-2xl">
        <div className="relative min-h-[260px] sm:min-h-[300px] flex flex-col justify-end p-5 sm:p-8 overflow-hidden">
          <img
            src={kbcStudioStageImg}
            alt="Kaun Banega IOIS Champion Hotseat Broadcast Studio"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#06091F] via-[#06091F]/75 to-[#06091F]/35" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 tracking-wide">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Hotseat Quiz Arena</span>
                <span aria-hidden="true">·</span>
                <span>Live API GK + Math Test</span>
                <span aria-hidden="true">·</span>
                <span>Up to 10,000 Coins</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white [text-wrap:balance]">
                कौन बनेगा IOIS CHAMPION 🏆
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-xl">
                Asli KBC hotseat anubhav — dramatic studio clock, 4 classic lifelines, 2 guaranteed Padav, aur live Hindi/Hinglish host voice ke saath GK aur Math test khelkar real Coins jeetein.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = !hostVoiceOn;
                  setHostVoiceOn(next);
                  if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                }}
                className="px-4 py-2.5 rounded-xl border border-amber-400/40 bg-[#0D1338]/90 hover:bg-[#141D4D] text-amber-200 text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {hostVoiceOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>{hostVoiceOn ? 'Host Voice On' : 'Host Voice Off'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-7 space-y-6 bg-gradient-to-b from-[#06091F] to-[#0B1033]">
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#0D1542]/90 border border-amber-500/30">
            <HostPortraitEmblem speaking={hostSpeaking} />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[11px] font-bold text-amber-400">Studio Host · Hotseat Stage</div>
              <p className="text-xs sm:text-sm text-amber-50 leading-relaxed">“{hostLine}”</p>
            </div>
          </div>

          {fetchError && (
            <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs font-semibold">
              {fetchError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                id: 'mixed' as KbcQuizMode,
                title: 'Full KBC Hotseat',
                subtitle: 'Live API GK + Math Mixed · 12 Questions',
                desc: 'Classic KBC format: 7 real-time GK questions + 5 live Math reasoning rounds.',
                icon: Trophy,
              },
              {
                id: 'gk_live' as KbcQuizMode,
                title: 'Live GK Championship',
                subtitle: '100% Live API General Knowledge',
                desc: 'Science, History, Geography & World Current Trivia pulled live from Quiz APIs.',
                icon: Globe2,
              },
              {
                id: 'math_live' as KbcQuizMode,
                title: 'Math Live Test',
                subtitle: '100% Dynamic Math & Quant Test',
                desc: 'BODMAS, %, Profit/Loss, Algebra, Geometry & Speed-Time with step solutions.',
                icon: Calculator,
              },
            ].map((m) => {
              const Icon = m.icon;
              const active = quizMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setQuizMode(m.id);
                  }}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    active
                      ? 'bg-[#141F5C] border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.22)]'
                      : 'bg-[#0C1238]/85 border-slate-700/80 hover:border-amber-500/50'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          active
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800/90 text-amber-300'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      {active && (
                        <span className="text-[11px] font-bold text-amber-300 whitespace-nowrap">
                          Selected
                        </span>
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-white">{m.title}</h3>
                      <p className="text-[11px] text-amber-300/90 font-medium mt-0.5">
                        {m.subtitle}
                      </p>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{m.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-3 border-t border-white/10">
            <div className="space-y-2">
              <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>4 Lifelines (50:50 · Poll · Flip · Expert)</span>
                <span aria-hidden="true">·</span>
                <span>Safe Padav: 500 &amp; 3,500 Coins</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-semibold">Grand Prize: 10,000 Coins</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-400 font-semibold">Hotseat Entry:</span>
                <button
                  type="button"
                  onClick={() => setKbcStake(25)}
                  className={`px-2.5 py-1 rounded-lg font-bold border ${
                    kbcStake === 25
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  25 Gold Stake (-25 on early loss)
                </button>
                <button
                  type="button"
                  onClick={() => setKbcStake(0)}
                  className={`px-2.5 py-1 rounded-lg font-bold border ${
                    kbcStake === 0
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  Free Practice
                </button>
                {onOpenGoldShop && coinsBalance < 25 && (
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

            <button
              type="button"
              disabled={loadingQuiz}
              onClick={() => void startNewGame(quizMode)}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-sm shadow-[0_10px_28px_rgba(251,191,36,0.35)] flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loadingQuiz ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Loading Live Questions...</span>
                </>
              ) : (
                <>
                  <Crown className="w-4 h-4" />
                  <span>Start Game · Hotseat Par Baithiye</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (gameState === 'ROUND_SUMMARY') {
    const isChampion = endReason === 'champion';
    const headline = isChampion
      ? 'Mubarak Ho! Aap Ban Chuke Hain IOIS CHAMPION 🏆'
      : endReason === 'quit'
      ? 'Samajhdari Bhara Faisla · Coins Surakshit!'
      : endReason === 'timeout'
      ? 'Samay Samapt · Tik-Tik Ghadi Ruk Gayi'
      : finalCoinsWon < 0
      ? 'Galat Jawab · Entry Stake Deducted'
      : 'Khel Samapt · Padav Reward Credited';

    return (
      <div className="rounded-2xl bg-[#070B24] text-white border border-amber-500/40 p-5 sm:p-7 space-y-6 shadow-2xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div className="flex items-center gap-4">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border ${
                isChampion || finalCoinsWon >= 500
                  ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                  : finalCoinsWon < 0
                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              {isChampion ? <Crown className="w-8 h-8" /> : <Award className="w-7 h-7" />}
            </div>
            <div>
              <div className="text-xs font-semibold text-amber-400">
                कौन बनेगा IOIS CHAMPION 🏆 · Official Result
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-white mt-0.5">{headline}</h3>
            </div>
          </div>

          <div
            className={`px-5 py-3 rounded-2xl border text-right shrink-0 ${
              finalCoinsWon < 0
                ? 'bg-gradient-to-r from-rose-500/20 to-red-500/10 border-rose-400/50'
                : 'bg-gradient-to-r from-amber-500/20 to-yellow-500/10 border-amber-400/50'
            }`}
          >
            <div
              className={`text-[11px] font-semibold ${
                finalCoinsWon < 0 ? 'text-rose-300' : 'text-amber-300'
              }`}
            >
              {finalCoinsWon < 0 ? 'Wallet Se Deduct Hue Coins' : 'Wallet Mein Jode Gaye Coins'}
            </div>
            <div
              className={`text-2xl sm:text-3xl font-black tabular-nums flex items-center md:justify-end gap-2 ${
                finalCoinsWon < 0 ? 'text-rose-300' : 'text-amber-300'
              }`}
            >
              <Coins
                className={`w-6 h-6 ${finalCoinsWon < 0 ? 'text-rose-400' : 'text-amber-400'}`}
              />
              <span>
                {finalCoinsWon >= 0
                  ? `+${finalCoinsWon.toLocaleString()}`
                  : finalCoinsWon.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 p-4 rounded-xl bg-[#0D1440] border border-amber-500/25">
          <HostPortraitEmblem speaking={hostSpeaking} />
          <p className="text-xs sm:text-sm text-amber-50 leading-relaxed">“{hostLine}”</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-[#0D143D] border border-white/10">
            <div className="text-[11px] text-slate-400">Overall Accuracy</div>
            <div className="text-xl font-black text-white tabular-nums mt-0.5">
              {summaryStats.accuracy}%
            </div>
            <div className="text-[11px] text-emerald-400 mt-0.5 tabular-nums">
              {summaryStats.correct}/{summaryStats.total} Sahi Jawab
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0D143D] border border-white/10">
            <div className="text-[11px] text-slate-400">Live GK Score</div>
            <div className="text-xl font-black text-sky-300 tabular-nums mt-0.5">
              {summaryStats.gkTotal > 0 ? `${summaryStats.gkRight}/${summaryStats.gkTotal}` : '—'}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">General Knowledge</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0D143D] border border-white/10">
            <div className="text-[11px] text-slate-400">Math Live Score</div>
            <div className="text-xl font-black text-amber-300 tabular-nums mt-0.5">
              {summaryStats.mathTotal > 0
                ? `${summaryStats.mathRight}/${summaryStats.mathTotal}`
                : '—'}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Quant &amp; Logic</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0D143D] border border-white/10">
            <div className="text-[11px] text-slate-400">Avg. Speed</div>
            <div className="text-xl font-black text-white tabular-nums mt-0.5">
              {summaryStats.avgTime}s
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Per Question</div>
          </div>
        </div>

        {history.length > 0 && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setShowReview((prev) => !prev)}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-amber-200 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>
                {showReview
                  ? 'Hide Solutions & Answer Key'
                  : `Review Answers & Math Steps (${history.length})`}
              </span>
            </button>

            {showReview && (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {history.map((item) => (
                  <div
                    key={`${item.level}_${item.question.id}`}
                    className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                      item.isCorrect
                        ? 'bg-emerald-950/35 border-emerald-500/40'
                        : 'bg-rose-950/35 border-rose-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="text-amber-300">
                        Q{item.level} · {item.question.category}
                      </span>
                      <span className={item.isCorrect ? 'text-emerald-300' : 'text-rose-300'}>
                        {item.isCorrect ? 'Sahi Jawab' : item.chosen ? 'Galat Jawab' : 'Timeout'} ·{' '}
                        {item.elapsedSec}s
                      </span>
                    </div>
                    <p className="font-bold text-white">{item.question.question}</p>
                    <p className="text-emerald-300 font-semibold">
                      Sahi Jawab: {item.question.correctAnswer}
                      {!item.isCorrect && item.chosen ? ` (Aapne chuna: ${item.chosen})` : ''}
                    </p>
                    <p className="text-slate-300 leading-relaxed">{item.question.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
              setGameState('TITLE_MENU');
            }}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Switch Quiz Mode
          </button>

          <button
            type="button"
            disabled={loadingQuiz}
            onClick={() => void startNewGame(quizMode)}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs sm:text-sm font-black flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{loadingQuiz ? 'Loading...' : 'Play Again (Naya Khel)'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden bg-[#060920] text-white border border-amber-500/40 shadow-2xl">
      <div className="px-4 sm:px-6 py-3.5 bg-[#0A1036] border-b border-amber-500/25 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center shrink-0 shadow">
            <Crown className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-black text-white truncate">
              कौन बनेगा IOIS CHAMPION 🏆
            </div>
            <div className="text-[11px] text-amber-300/90 truncate">
              {sourceSummary} · Prashn {qIdx + 1} / {questions.length}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div
            className={`px-3 py-1.5 rounded-xl border text-xs font-black tabular-nums flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              timerLeft === null
                ? 'bg-[#10194A] border-amber-400/40 text-amber-300'
                : timerLeft <= 8
                ? 'bg-rose-950/90 border-rose-500 text-rose-200 animate-pulse'
                : 'bg-[#10194A] border-amber-400/50 text-amber-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{timerLeft === null ? 'No Limit' : `${timerLeft}s`}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !hostVoiceOn;
              setHostVoiceOn(next);
              if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
            }}
            aria-label={hostVoiceOn ? 'Mute Host Voice' : 'Enable Host Voice'}
            className="p-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-amber-200 transition-colors cursor-pointer"
          >
            {hostVoiceOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            disabled={phase !== 'answering'}
            onClick={handleWalkAway}
            className="px-3 py-2 rounded-xl border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-45 text-amber-200 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <DoorOpen className="w-3.5 h-3.5" />
            <span>Quit · {currentEarnedCoins.toLocaleString()}</span>
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-6 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-4">
          <div className="flex items-center gap-3.5 p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-[#11194A] via-[#0D133C] to-[#0A0F30] border border-amber-500/35">
            <HostPortraitEmblem speaking={hostSpeaking} />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 text-[11px] font-bold text-amber-400">
                <span>Hotseat Host</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-300 font-medium">
                  Safe Padav: {guaranteedPadavCoins.toLocaleString()} Coins
                </span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-amber-50 leading-relaxed">
                “{hostLine}”
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              {
                id: '5050',
                label: '50 : 50',
                used: used5050,
                icon: Scissors,
                onClick: handleUse5050,
              },
              {
                id: 'audience',
                label: 'Audience Poll',
                used: usedAudience,
                icon: BarChart3,
                onClick: handleUseAudiencePoll,
              },
              {
                id: 'flip',
                label: 'Flip Prashn',
                used: usedFlip,
                icon: RefreshCw,
                onClick: handleUseFlip,
              },
              {
                id: 'expert',
                label: 'Expert Salah',
                used: usedExpert,
                icon: HelpCircle,
                onClick: handleUseExpert,
              },
            ].map((life) => {
              const Icon = life.icon;
              return (
                <button
                  key={life.id}
                  type="button"
                  disabled={life.used || phase !== 'answering'}
                  onClick={life.onClick}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    life.used
                      ? 'bg-slate-900/60 border-slate-800 text-slate-500 line-through'
                      : 'bg-[#121B52] hover:bg-[#19256D] border-amber-400/50 text-amber-200 shadow-sm'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{life.label}</span>
                </button>
              );
            })}
          </div>

          {audiencePoll && currentQuestion && (
            <div className="p-4 rounded-2xl bg-[#0B123C] border border-amber-400/40 space-y-2.5">
              <div className="text-xs font-bold text-amber-300 flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                <span>Live Studio Audience Poll</span>
              </div>
              <div className="grid grid-cols-4 gap-2.5 items-end pt-2">
                {currentQuestion.options.map((opt, idx) => {
                  const pct = audiencePoll[opt] ?? 0;
                  return (
                    <div key={opt} className="flex flex-col items-center gap-1.5">
                      <span className="text-[11px] font-bold text-amber-200 tabular-nums">
                        {pct}%
                      </span>
                      <div className="w-full max-w-[44px] h-20 rounded-lg bg-slate-900/90 border border-white/10 flex items-end overflow-hidden p-1">
                        <div
                          className="w-full rounded bg-gradient-to-t from-amber-500 to-yellow-300 transition-all duration-500"
                          style={{ height: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                      <span className="text-xs font-black text-white">{OPTION_LETTERS[idx]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {expertTipText && (
            <div className="p-3.5 rounded-xl bg-indigo-950/80 border border-indigo-400/45 text-xs text-indigo-100 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-amber-300">Expert Salah: </span>
                <span>{expertTipText}</span>
              </div>
            </div>
          )}

          {currentQuestion && (
            <div className="space-y-3.5">
              <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-b from-[#131C56] to-[#0A1038] border-2 border-amber-400/70 shadow-[0_0_32px_rgba(251,191,36,0.14)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-amber-300">
                    {currentQuestion.category} ·{' '}
                    {currentQuestion.kind === 'math' ? 'Math Live Test' : 'Live GK'} ·{' '}
                    {currentQuestion.difficulty.toUpperCase()}
                  </span>
                  <span className="font-black text-amber-400 tabular-nums">
                    {currentStep.coins.toLocaleString()} Coins
                  </span>
                </div>
                <h3 className="text-base sm:text-xl font-extrabold text-white leading-snug break-words">
                  {currentQuestion.question}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQuestion.options.map((opt, idx) => {
                  const letter = OPTION_LETTERS[idx];
                  const isHidden = hiddenOptions.has(opt);
                  const isSelected = selectedOpt === opt;
                  const isCorrect = opt === currentQuestion.correctAnswer;

                  let cardClasses =
                    'bg-[#0D1442] hover:bg-[#162163] border-amber-400/45 text-white';
                  let stateTag: string | null = null;

                  if (isHidden) {
                    cardClasses =
                      'bg-slate-950/50 border-slate-800/60 text-slate-600 cursor-not-allowed opacity-35';
                  } else if (phase === 'locking' && isSelected) {
                    cardClasses =
                      'bg-gradient-to-r from-amber-500 to-orange-500 border-yellow-200 text-slate-950 font-black animate-pulse';
                    stateTag = 'Locking...';
                  } else if (phase === 'revealed') {
                    if (isCorrect) {
                      cardClasses =
                        'bg-gradient-to-r from-emerald-600 to-emerald-500 border-emerald-200 text-white font-black shadow-[0_0_24px_rgba(16,185,129,0.45)]';
                      stateTag = 'Sahi Jawab';
                    } else if (isSelected) {
                      cardClasses =
                        'bg-gradient-to-r from-rose-700 to-rose-600 border-rose-300 text-white font-bold';
                      stateTag = 'Galat';
                    } else {
                      cardClasses =
                        'bg-[#0B1033]/75 border-slate-700/60 text-slate-400 opacity-75';
                    }
                  } else if (isSelected) {
                    cardClasses =
                      'bg-gradient-to-r from-amber-500 to-amber-600 border-yellow-200 text-slate-950 font-black shadow-[0_0_20px_rgba(245,158,11,0.4)]';
                    stateTag = 'Selected';
                  }

                  return (
                    <button
                      key={`${currentQuestion.id}_${letter}`}
                      type="button"
                      disabled={isHidden || phase !== 'answering'}
                      onClick={() => handlePickOption(opt)}
                      className={`min-h-[56px] px-4 py-3.5 rounded-2xl border-2 text-left text-xs sm:text-sm transition-all flex items-center justify-between gap-3 cursor-pointer ${cardClasses}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`font-black shrink-0 ${
                            (phase === 'answering' || phase === 'locking') && isSelected
                              ? 'text-slate-950'
                              : 'text-amber-400'
                          }`}
                        >
                          {letter}:
                        </span>
                        <span className="break-words">{isHidden ? '— —' : opt}</span>
                      </div>
                      {stateTag && (
                        <span className="text-[11px] font-extrabold whitespace-nowrap shrink-0 flex items-center gap-1">
                          {phase === 'revealed' && isCorrect && (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                          {phase === 'revealed' && !isCorrect && isSelected && (
                            <XCircle className="w-4 h-4" />
                          )}
                          {stateTag}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {phase === 'answering' && selectedOpt && (
                <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/55 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs sm:text-sm font-bold text-amber-200">
                    Option {OPTION_LETTERS[currentQuestion.options.indexOf(selectedOpt)]} chuna gaya hai — Confirm karein:
                  </span>
                  <button
                    type="button"
                    onClick={handleLockAnswer}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg transition-transform active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Lock Kiya Jaye!</span>
                  </button>
                </div>
              )}

              {phase === 'revealed' && (
                <div className="p-4 rounded-2xl bg-[#0D1546] border border-amber-400/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-[200px]">
                      <div className="text-xs font-extrabold text-amber-300">
                        {selectedOpt === currentQuestion.correctAnswer
                          ? `Shabaash! +${currentStep.coins.toLocaleString()} Coins Stage Reached`
                          : `Sahi Uttar: ${currentQuestion.correctAnswer}`}
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {currentQuestion.explanation}
                      </p>
                    </div>

                    {selectedOpt === currentQuestion.correctAnswer && (
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Agla Prashn →
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="xl:col-span-4 rounded-2xl bg-[#090E30] border border-amber-500/35 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <span className="text-xs font-extrabold text-amber-300">Coins Prize Ladder</span>
            <span className="text-[11px] text-slate-300 tabular-nums">
              Safe Floor: {guaranteedPadavCoins.toLocaleString()}
            </span>
          </div>

          <div className="space-y-1">
            {[...KBC_LADDER].reverse().map((rung) => {
              const isCurrent = rung.level === qIdx + 1;
              const isPassed = rung.level < qIdx + 1;
              return (
                <div
                  key={rung.level}
                  className={`px-3 py-1.5 rounded-lg flex items-center justify-between text-xs tabular-nums transition-colors ${
                    isCurrent
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black shadow'
                      : isPassed
                      ? 'bg-emerald-950/50 text-emerald-300 font-semibold'
                      : rung.isGrand
                      ? 'bg-amber-500/10 text-amber-300 font-extrabold border border-amber-400/30'
                      : rung.isPadav
                      ? 'bg-white/5 text-white font-bold border border-white/15'
                      : 'text-amber-200/80 font-medium'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 text-right opacity-80">{rung.level}</span>
                    {rung.isPadav && (
                      <ShieldCheck
                        className={`w-3.5 h-3.5 ${
                          isCurrent ? 'text-slate-950' : 'text-amber-400'
                        }`}
                      />
                    )}
                    {rung.isGrand && (
                      <Crown
                        className={`w-3.5 h-3.5 ${
                          isCurrent ? 'text-slate-950' : 'text-amber-400'
                        }`}
                      />
                    )}
                  </div>
                  <span>{rung.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
