export type SupportedLanguage = 'en' | 'hi' | 'hinglish' | 'es' | 'ar';

export interface AvatarConfigData {
  skinTone: string;
  hairStyle: 'short_fade' | 'wavy' | 'spiky' | 'bob' | 'crown_cap';
  hairColor: string;
  outfitStyle: 'hoodie' | 'jacket' | 'jersey' | 'blazer';
  outfitColor: string;
  accessory: 'none' | 'headset' | 'glasses' | 'crown' | 'earring';
  expression: 'smile' | 'confident' | 'cool' | 'wink';
  bgTheme: 'emerald' | 'midnight' | 'sunset' | 'crimson';
}

export type FriendRelationshipTag =
  | 'None'
  | 'Bestie'
  | 'CP Partner'
  | 'Squad Bro'
  | 'Mentor'
  | 'Guild Mate';

export interface PrivacyPrefs {
  showCity: boolean;
  showBio: boolean;
  showRoomId: boolean;
  showGamingStats: boolean;
}

export interface SponsorResolvedCard {
  uid: string;
  shortUserId: string;
  username: string | null;
  displayName: string;
  avatarUrl?: string | null;
  avatarFrame?: string;
  membershipTier?: MembershipTier;
  verified?: boolean;
  city: string | null;
  bio: string | null;
  fixedRoomId: string | null;
  tier: string | null;
  level: number | null;
  gamesWon: number | null;
  privacy: PrivacyPrefs;
}

export interface UserProfile {
  id: string;
  shortUserId: string; // Immutable symbol-free ID e.g. RGN01DR (also Sponsor ID)
  fixedRoomId: string; // Immutable pure-digit Room ID e.g. 1001
  fixedGamingId: string; // Immutable symbol-free Gaming ID e.g. GM8801
  username?: string;   // Unique lowercase alphanumeric 3-20 chars e.g. aaravpro
  name: string;
  email: string;
  isEmailVerified: boolean;
  phone: string;
  avatarUrl: string;
  avatarFrame?: string;
  avatarConfig?: AvatarConfigData;
  equippedSkin?: string;
  role: 'user' | 'admin';
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  joinedDate: string;
  referralCode: string;
  referredBy?: string;
  enrolledByUid?: string;
  mustChangePassword?: boolean;
  canAccessControl?: boolean;
  hasControlPassword?: boolean;
  isMasterOwner?: boolean;
  privacyPrefs?: PrivacyPrefs;
  isTwoFactorEnabled: boolean;
  kycStatus: 'unverified' | 'pending' | 'verified';
  streakDays: number;
  lastClaimDate?: string;
  // Gaming Progression & Social Charms
  xp: number;
  level: number;
  charmPoints: number;
  activeness: number;
  claimedActivenessChests?: number[];
  completedTaskIds?: string[];
  gamesPlayed: number;
  gamesWon: number;
  winStreak: number;
  bestWinStreak?: number;
  voiceRoomSeconds?: number;
  claimedMissionIds?: string[];
  equippedTitle?: string;
  equippedBadge?: string;
  gender?: string;
  birthday?: string;
  familyId?: string;
  freeFireUid?: string;
  pubgBgmiId?: string;
  wePlayId?: string;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  reviewedAt?: string;
  ownedRingIds?: string[];
  equippedRingId?: string | null;
  ownedFrameIds?: string[];
  ownedSkinIds?: string[];
  customPlaylistTracks?: PlaylistTrack[];
  giftWall?: GiftWallSummary;
  membershipTier?: MembershipTier;
  membershipActivatedAt?: string;
  payoutUpiId?: string;
  firstRechargeClaimed?: boolean;
  dailyStreakState?: DailyStreakSyncState;
  referralState?: ReferralSyncState;
  claimedAchievementIds?: string[];
}

export interface DailyStreakSyncState {
  currentDay: number;
  lastClaimDate: string;
  totalClaimedDays: number;
}

export interface ReferralSyncState {
  appliedCode: string;
  appliedAt: string;
  invitesSharedCount: number;
  claimedMilestoneIds: string[];
}

export type MembershipTier = 'FREE' | 'VIP' | 'PREMIUM';

export type PaymentPlanCategory =
  | 'platform_join'
  | 'coins_pack'
  | 'vip_membership'
  | 'premium_membership';

export type PaymentOrderStatus =
  | 'pending_payment'
  | 'utr_submitted'
  | 'approved'
  | 'rejected';

export interface UpiPaymentPlan {
  id: string;
  category: PaymentPlanCategory;
  title: string;
  subtitle: string;
  badge: string;
  amountInr: number;
  coinsGrant: number;
  charmBonus: number;
  xpBonus: number;
  activenessBonus: number;
  membershipTierGrant?: MembershipTier;
  frameIdGrant?: string;
  skinIdGrant?: string;
  titleBadgeGrant?: string;
  approvesPlatformJoin?: boolean;
  highlights: string[];
}

export interface UpiPaymentOrder {
  orderId: string;
  uid: string;
  shortUserId: string;
  playerName: string;
  playerEmail: string;
  planId: string;
  planTitle: string;
  category: PaymentPlanCategory;
  amountInr: number;
  upiId: string;
  payeeName: string;
  upiUri: string;
  status: PaymentOrderStatus;
  utrNumber?: string;
  payerUpiApp?: string;
  payerNote?: string;
  rejectionReason?: string;
  adminNote?: string;
  createdAt: string;
  utrSubmittedAt?: string;
  verifiedAt?: string;
  fulfilledRewardsSummary?: string;
}

export interface HomeSliderPhoto {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  uploadedAt: string;
}

export interface ContactInquiryMessage {
  id: string;
  name: string;
  email: string;
  telegramOrPhone?: string;
  subject: string;
  message: string;
  createdAt: string;
  telegramSent?: boolean;
}

export interface SiteConfig {
  announcementBanner: string;
  maintenanceMode: boolean;
  xpMultiplier: number;
  dailyWheelEnabled: boolean;
  voice3dEnabled: boolean;
  arenaGamingEnabled: boolean;
  squadEnabled: boolean;
  shopEnabled: boolean;
  mapsEnabled: boolean;
  workspaceEnabled: boolean;
  socialEnabled: boolean;
  homeSliderPhotos?: HomeSliderPhoto[];
  contactWhatsapp?: string;
  contactTelegramHandle?: string;
  contactTelegramUrl?: string;
  contactEmail?: string;
  contactAddress?: string;
  superAdminName?: string;
  superAdminTitle?: string;
  superAdminAvatarUrl?: string;
  superAdminBio?: string;
  superAdminCity?: string;
}

export interface UserActivityLog {
  id: string;
  userId: string;
  shortUserId: string;
  username?: string;
  userName: string;
  module: string;
  action: string;
  details: string;
  timestamp: string;
}

export interface ServerUserRecord {
  uid: string;
  shortUserId: string;
  fixedRoomId: string;
  fixedGamingId: string;
  username?: string;
  name: string;
  email: string;
  avatarUrl?: string;
  avatarFrame?: string;
  avatarConfig?: AvatarConfigData;
  equippedSkin?: string;
  bio?: string;
  city?: string;
  coverGradient?: string;
  freeFireUid?: string;
  pubgBgmiId?: string;
  wePlayId?: string;
  role: 'user' | 'admin';
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  kycStatus: 'unverified' | 'pending' | 'verified';
  coinsBalance: number;
  xp: number;
  level: number;
  charmPoints: number;
  activeness?: number;
  completedTaskIds?: string[];
  claimedActivenessChests?: number[];
  gamesPlayed: number;
  gamesWon: number;
  winStreak: number;
  bestWinStreak?: number;
  voiceRoomSeconds?: number;
  claimedMissionIds?: string[];
  equippedTitle?: string;
  equippedBadge?: string;
  gender?: string;
  birthday?: string;
  referredBy?: string;
  enrolledByUid?: string;
  mustChangePassword?: boolean;
  tokenVersion?: number;
  privacyPrefs?: PrivacyPrefs;
  familyId?: string;
  joinedDate: string;
  lastActiveAt: string;
  lastModuleUsed: string;
  totalActionsCount: number;
  lastWheelSpinAt?: string;
  hasPassword?: boolean;
  hasRecoveryKey?: boolean;
  canAccessControl?: boolean;
  hasControlPassword?: boolean;
  isMasterOwner?: boolean;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  reviewedAt?: string;
  ownedRingIds?: string[];
  equippedRingId?: string | null;
  ownedFrameIds?: string[];
  ownedSkinIds?: string[];
  customPlaylistTracks?: PlaylistTrack[];
  giftWall?: GiftWallSummary;
  membershipTier?: MembershipTier;
  membershipActivatedAt?: string;
  payoutUpiId?: string;
  firstRechargeClaimed?: boolean;
  dailyStreakState?: DailyStreakSyncState;
  referralState?: ReferralSyncState;
  claimedAchievementIds?: string[];
}

export interface GiftWallSummary {
  sentCount: number;
  receivedCount: number;
  totalCoinsGifted: number;
  totalCharmsFromGifts: number;
  giftsReceivedCounts: Record<string, number>;
  giftsSentCounts: Record<string, number>;
}

export interface UserNameHistoryEntry {
  id: string;
  previousName?: string;
  newName: string;
  previousUsername?: string;
  newUsername?: string;
  changedBy: 'user' | 'admin' | 'system';
  timestamp: string;
}

export interface UserCoinLedgerEntry {
  id: string;
  kind: 'credit' | 'claim' | 'buy' | 'spend' | 'combo_refund';
  amountCoins: number;
  balanceAfter: number;
  source: string;
  details: string;
  itemId?: string;
  timestamp: string;
}

export interface UserTaskHistoryEntry {
  id: string;
  taskId: string;
  taskTitle: string;
  rewardCoins: number;
  rewardXp: number;
  activenessGain: number;
  timestamp: string;
}

export interface UserGiftHistoryEntry {
  id: string;
  direction: 'sent' | 'received';
  giftId: string;
  giftName: string;
  giftIcon: string;
  counterpartUid?: string;
  counterpartName: string;
  costCoins: number;
  refundedCoins: number;
  charmBoost: number;
  comboCount?: number;
  note?: string;
  timestamp: string;
}

export interface UserCharmHistoryEntry {
  id: string;
  amount: number;
  totalAfter: number;
  source: string;
  timestamp: string;
}

export interface UserVaultLedger {
  uid: string;
  shortUserId: string;
  username?: string;
  name: string;
  activityHistory: UserActivityLog[];
  nameHistory: UserNameHistoryEntry[];
  coinsHistory: UserCoinLedgerEntry[];
  coinsClaimHistory: UserCoinLedgerEntry[];
  coinsBuyHistory: UserCoinLedgerEntry[];
  taskHistory: UserTaskHistoryEntry[];
  giftHistory: UserGiftHistoryEntry[];
  charmHistory: UserCharmHistoryEntry[];
  giftWall: GiftWallSummary;
  updatedAt: string;
}

export interface UserDetailsSheetRow {
  uid: string;
  shortUserId: string;
  fixedRoomId: string;
  fixedGamingId: string;
  name: string;
  username: string;
  email: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason: string;
  kycStatus: string;
  tier: string;
  level: number;
  coinsBalance: number;
  xp: number;
  charmPoints: number;
  activeness: number;
  giftsSent: number;
  giftsReceived: number;
  ownedRings: string;
  ownedFrames: string;
  ownedSkins: string;
  freeFireUid: string;
  pubgBgmiId: string;
  wePlayId: string;
  totalActionsCount: number;
  joinedDate: string;
  lastActiveAt: string;
  reviewedAt: string;
  membershipTier?: MembershipTier;
  payoutUpiId?: string;
}

export type VoiceRoomCategory =
  | 'Party Chat'
  | 'KTV Music'
  | 'Gaming Squad'
  | 'PK & Gifts'
  | 'Draw & Guess';

export type VoiceRoomTheme = 'sky' | 'sunset' | 'emerald' | 'midnight';

export interface LiveRoomSeat {
  seatNumber: number;
  userId: string;
  shortUserId: string;
  username?: string;
  occupantName: string;
  avatarUrl?: string;
  avatarFrame?: string;
  micMuted: boolean;
  speaking?: boolean;
  isHost?: boolean;
  membershipTier?: MembershipTier;
  ringName?: string;
  level?: number;
  charmPoints?: number;
}

export interface VoiceRoomSummary {
  roomId: string;
  title: string;
  category: VoiceRoomCategory;
  announcement: string;
  hostUid: string;
  hostName: string;
  theme: VoiceRoomTheme;
  occupiedSeats: number;
  maxSeats: number;
  listenerCount: number;
  lockedSeats: number[];
  isOfficial?: boolean;
}

export interface VoiceRoomGiftEvent {
  id: string;
  roomId: string;
  fromUid: string;
  fromName: string;
  toUid?: string;
  toName: string;
  giftId: string;
  giftName: string;
  giftIcon: string;
  costCoins: number;
  comboCount: number;
  timestamp: string;
}

export interface ArenaTriviaQuestion {
  id: string;
  category: string;
  difficulty: string;
  question: string;
  correctAnswer: string;
  options: string[];
}

export type KbcQuizMode = 'mixed' | 'gk_live' | 'math_live';

export interface KbcQuestion {
  id: string;
  kind: 'gk' | 'math';
  source: 'live_opentdb' | 'live_trivia_api' | 'live_math_engine' | 'curated_gk';
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  expertHint: string;
}

export interface KbcQuizResponse {
  mode: KbcQuizMode;
  questions: KbcQuestion[];
  backupQuestions: KbcQuestion[];
  liveStats: {
    liveApiCount: number;
    mathGeneratedCount: number;
    gkCount: number;
    sourceSummary: string;
  };
  fetchedAt: string;
}

export interface ArenaLeaderboardEntry {
  userId: string;
  shortUserId: string;
  username?: string;
  userName: string;
  score: number;
  gamesPlayed: number;
  gamesWon?: number;
  level?: number;
  charmPoints?: number;
  bestReactionMs?: number;
  lastPlayedAt: string;
}

export interface MultiplayerPlayerSlot {
  userId: string;
  shortUserId: string;
  userName: string;
  slotIndex: number; // 0..3
  color: string;
  isBot?: boolean;
}

export interface Connect4GameState {
  roomId: string;
  gameType: 'connect4';
  status: 'waiting' | 'playing' | 'finished';
  players: MultiplayerPlayerSlot[];
  board: number[][]; // 6 rows x 7 cols: 0 = empty, 1 = P1, 2 = P2
  turnSlot: number; // 0 or 1
  winnerSlot: number | null; // null or 0/1, or -1 for draw
  winningCells?: [number, number][];
  lastMove?: { row: number; col: number; slot: number };
  updatedAt: string;
}

export interface LudoGameState {
  roomId: string;
  gameType: 'ludo';
  status: 'waiting' | 'playing' | 'finished';
  players: MultiplayerPlayerSlot[];
  positions: number[]; // track 0..36 (36 = finish home)
  turnSlot: number;
  lastRoll: number | null;
  lastEvent: string;
  winnerSlot: number | null;
  updatedAt: string;
}

export interface TicTacToeGameState {
  roomId: string;
  gameType: 'tictactoe';
  status: 'waiting' | 'playing' | 'finished';
  players: MultiplayerPlayerSlot[];
  board: number[]; // 9 cells: 0 empty, 1 = X, 2 = O
  turnSlot: number;
  winnerSlot: number | null;
  winningLine?: number[];
  lastMoveIndex?: number | null;
  updatedAt: string;
}

export type MultiplayerGameRoomState =
  | Connect4GameState
  | LudoGameState
  | TicTacToeGameState;

export interface MultiplayerRoomSummary {
  roomId: string;
  gameType: 'connect4' | 'ludo' | 'tictactoe';
  status: 'waiting' | 'playing' | 'finished';
  playerCount: number;
  maxPlayers: number;
  hostName: string;
}

export interface CustomTournament {
  id: string;
  game: 'free_fire' | 'bgmi_pubg' | 'weplay_party';
  title: string;
  mode: 'Solo' | 'Duo' | 'Squad';
  mapName: string;
  entryCoins: number;
  prizeCoins: number;
  maxSlots: number;
  joinedPlayers: {
    userId: string;
    shortUserId: string;
    name: string;
    gameUid: string;
  }[];
  startsAt: string;
  revealAt: string;
  roomId: string | null;
  roomPassword: string | null;
  roomLocked: boolean;
  hostUid: string;
  hostName: string;
  status: 'open' | 'live' | 'completed';
  createdAt: string;
}

export interface SquadChatMessage {
  id: string;
  userId: string;
  shortUserId?: string;
  sender: string;
  gameTag: string;
  text: string;
  timestamp: string;
}

export interface PushNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'reward' | 'game' | 'social' | 'security' | 'campaign';
  actionUrl?: string;
}

export interface SquadMember {
  id: string;
  name: string;
  shortUserId: string;
  username?: string;
  level: number;
  charmPoints: number;
  joinedDate: string;
  matchesTogether: number;
  coopXpContributed: number;
}

export interface PrivateCredentialsRecord {
  uid: string;
  email: string;
  isEmailVerified: boolean;
  phoneEncrypted: string;
  pinHash: string;
  pinSalt: string;
  credentialAlgorithm: 'PBKDF2-SHA256' | 'AES-GCM-256';
  keyVersion: number;
  isTwoFactorEnabled: boolean;
}

export interface FriendRecord {
  id: string;
  shortUserId?: string;
  username?: string;
  name: string;
  avatarUrl: string;
  avatarFrame?: string;
  bio: string;
  status: 'online' | 'in_room' | 'offline';
  relationship: 'friend' | 'incoming_request' | 'outgoing_request' | 'suggested';
  relationshipTag?: FriendRelationshipTag;
  mutualFriends: number;
  ringEquipped?: string;
  level?: number;
  charmPoints?: number;
}

export interface MomentPost {
  id: string;
  authorId: string;
  authorShortId?: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  mood: string;
  imageUrl?: string;
  likes: number;
  likedByMe: boolean;
  likedByIds?: string[];
  comments: {
    id: string;
    authorName: string;
    text: string;
    createdAt: string;
  }[];
  createdAt: string;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  caption: string;
  bgGradient: string;
  imageUrl?: string;
  createdAt: string;
  expiresAt: string;
}

export interface DirectChatMessage {
  id: string;
  fromUid: string;
  toUid: string;
  senderName: string;
  text: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: string;
}

export interface GlobalChatMessage {
  id: string;
  userId?: string;
  senderUid?: string;
  shortUserId?: string;
  senderShortId?: string;
  username?: string;
  senderName: string;
  senderAvatar?: string;
  channel?: 'global' | 'guild';
  guildId?: string;
  text: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: string;
}

export interface GuildFamilyRecord {
  id: string;
  name: string;
  tag: string;
  emblem: string;
  motto: string;
  leaderUid: string;
  leaderName: string;
  level: number;
  xp: number;
  memberUids: string[];
  members?: {
    uid: string;
    shortUserId: string;
    name: string;
    username?: string;
    level: number;
    avatarUrl?: string;
  }[];
  createdAt: string;
}

export interface VirtualGift {
  id: string;
  name: string;
  costCoins: number;
  charmBoost: number;
  icon: string;
  category: 'romantic' | 'party' | 'luxury';
  description: string;
}

export interface ShopItem {
  id: string;
  type: 'ring' | 'charm_pack' | 'frame' | 'skin' | 'powerup' | 'coins_pack';
  name: string;
  description: string;
  priceCoins: number;
  priceInr?: number;
  paymentPlanId?: string;
  priceLabel?: string;
  frameId?: string;
  coinsGrant?: number;
  charmBonus?: number;
  xpBonus?: number;
  activenessBonus?: number;
  badgeColor: string;
  rarity?: 'Classic' | 'Royal' | 'Mythic' | 'Top-Up' | 'Popular' | 'Boost' | 'VIP' | 'Premium';
}

export interface PlaylistTrack {
  id: string;
  title: string;
  artist: string;
  sourceType: 'synth' | 'online' | 'uploaded';
  url?: string;
  artworkUrl?: string;
  bpm: number;
  durationLabel: string;
  synthPreset?: 'lofi' | 'party' | 'chill' | 'bhangra';
}

export type AvatarEmoteAction =
  | 'idle'
  | 'wave'
  | 'hug'
  | 'high_five'
  | 'kiss'
  | 'spar'
  | 'dance';

export type AvatarMood = 'happy' | 'love' | 'excited' | 'cool' | 'fiery';

export interface BodyJointPose {
  headYaw: number;
  headPitch: number;
  leftArmRaise: number;
  rightArmRaise: number;
  leftElbowBend: number;
  rightElbowBend: number;
  torsoLean: number;
  legStance: number;
}

export type WorkspaceNoteColor = 'slate' | 'amber' | 'emerald' | 'sky' | 'rose';

export interface WorkspaceNote {
  id: string;
  userId: string;
  title: string;
  content: string;
  color: WorkspaceNoteColor;
  keepNoteName?: string;
  syncStatus: 'local' | 'synced' | 'error';
  lastSyncedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type WallpaperParticleStyle =
  | 'stars'
  | 'fireflies'
  | 'snow'
  | 'aurora_motes'
  | 'none';

export type WallpaperTerrainStyle =
  | 'mountains'
  | 'forest'
  | 'dunes'
  | 'ocean'
  | 'meadow'
  | 'none';

export type PlatformScreenId =
  | 'home'
  | 'arena'
  | 'voice3d'
  | 'social'
  | 'shop'
  | 'squad'
  | 'daily'
  | 'maps'
  | 'workspace'
  | 'admin';

export interface LiveWallpaperConfig {
  id: string;
  name: string;
  isBuiltin?: boolean;
  enabled: boolean;
  skyTop: string;
  skyMiddle: string;
  skyBottom: string;
  moonEnabled: boolean;
  moonColor: string;
  cloudsEnabled: boolean;
  cloudTint: string;
  particleStyle: WallpaperParticleStyle;
  terrainStyle?: WallpaperTerrainStyle;
  particleDensity: number;
  animationSpeed: number;
  imageUrl?: string;
  imageOpacity?: number;
  videoUrl?: string;
  updatedAt?: string;
}

export interface AlertPrefsState {
  tournaments: boolean;
  guildAndChat: boolean;
  rewardsAndStreaks: boolean;
}

export interface TypingDayMetric {
  wpm: number;
  accuracy: number;
  sessions: number;
}

export interface PendingRegistrationState {
  name: string;
  username: string;
  email: string;
  city?: string;
  bio?: string;
  freeFireUid?: string;
  pubgBgmiId?: string;
  wePlayId?: string;
  referredByCode?: string;
  password?: string;
  syncFailed: boolean;
  lastError?: string;
  savedAt: string;
  attempts: number;
}

export interface ClientPreferencesState {
  darkMode?: boolean;
  soundEnabled?: boolean;
  language?: SupportedLanguage;
  alertPrefs?: AlertPrefsState;
  wallpapers?: LiveWallpaperConfig[];
  activeWallpaperId?: string;
  pageWallpapers?: Partial<Record<PlatformScreenId, string>>;
  workspaceNotes?: WorkspaceNote[];
  typingHistoryMap?: Record<string, TypingDayMetric>;
  pendingRegistration?: PendingRegistrationState | null;
}

export interface AdminSheetLink {
  spreadsheetId: string;
  spreadsheetUrl: string;
}

