export type GiftSheetTab = 'package' | 'gift' | 'special' | 'vip';

export type GiftCategory = 'flirt' | 'romantic' | 'party' | 'luxury';

export type GiftRarityTag =
  | 'NEW'
  | 'Event'
  | 'Endorse'
  | 'family'
  | 'Gallery'
  | 'Yum'
  | 'Affinity'
  | 'Beautify'
  | 'Rare'
  | 'VIP';

export interface UnifiedGiftItem {
  id: string;
  name: string;
  icon: string;
  costCoins: number;
  charmBoost: number;
  category: GiftCategory;
  sheetTab: GiftSheetTab;
  flirtLine: string;
  badgeColor: string;
  tag?: GiftRarityTag;
  isSpecial?: boolean;
  isVip?: boolean;
}

export interface LiveGiftEffectPayload {
  id: string;
  giftId: string;
  giftName: string;
  giftIcon: string;
  category?: GiftCategory;
  fromUid: string;
  fromName: string;
  toUid?: string;
  toName: string;
  toAvatarUrl?: string;
  quantity: number;
  comboStreak?: number;
  grossCost: number;
  senderCashback: number;
  senderNetDeduct: number;
  receiverCoins: number;
  charmGain: number;
  flirtLine: string;
  senderBalanceAfter: number;
  receiverBalanceAfter?: number | null;
  isPrivate?: boolean;
  timestamp: string;
}

export interface GiftBadgeSpec {
  id: string;
  name: string;
  description: string;
  requiredGiftIds: string[];
  accent: string;
}

export interface StarRewardMilestone {
  stars: number;
  reward: string;
}

export interface VipPrivilegeItem {
  id: string;
  label: string;
  sub: string;
  tone: 'gold' | 'amber' | 'pink' | 'purple' | 'rose';
  unlockVip: number;
  tag?: string;
}

export const GIFT_TAG_COLORS: Record<GiftRarityTag, string> = {
  NEW: 'bg-gradient-to-r from-orange-500 to-amber-500 text-white',
  Event: 'bg-gradient-to-r from-rose-500 to-pink-500 text-white',
  Endorse: 'bg-gradient-to-r from-red-500 to-orange-500 text-white',
  family: 'bg-gradient-to-r from-sky-500 to-blue-600 text-white',
  Gallery: 'bg-gradient-to-r from-amber-500 to-orange-600 text-white',
  Yum: 'bg-gradient-to-r from-lime-500 to-emerald-500 text-white',
  Affinity: 'bg-gradient-to-r from-violet-500 to-purple-600 text-white',
  Beautify: 'bg-gradient-to-r from-fuchsia-500 to-pink-500 text-white',
  Rare: 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-white',
  VIP: 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950',
};

const LEGACY_GIFT_ID_MAP: Record<string, string> = {
  gift_rose: 'rose',
  gift_heart: 'heart_burst',
  gift_crown: 'crown',
  gift_rocket: 'supercar',
  gift_ring_box: 'ring_box',
  gift_mic: 'mic_glow',
};

export function normalizeGiftId(giftId: string): string {
  const clean = String(giftId || '').trim();
  return LEGACY_GIFT_ID_MAP[clean] || clean;
}

export function getComboCashbackPct(comboStreak: number): number {
  if (comboStreak >= 10) return 10;
  if (comboStreak >= 5) return 8;
  if (comboStreak >= 2) return 5;
  return 0;
}

export function calculateGiftBreakdown(
  costCoins: number,
  charmBoost: number,
  quantity: number,
  isSelfGift: boolean
) {
  const safeQty = Math.max(1, Math.min(99, Math.floor(Number(quantity) || 1)));
  const grossCost = Math.max(0, Math.round(costCoins) * safeQty);
  const receiverCoins = isSelfGift ? 0 : Math.floor(grossCost * 0.5);
  const charmGain = Math.max(1, Math.round(charmBoost) * safeQty);
  const cashbackPct = getComboCashbackPct(safeQty);
  const senderCashback = Math.floor((grossCost * cashbackPct) / 100);
  const senderNetDeduct = Math.max(0, grossCost - senderCashback);
  return {
    grossCost,
    receiverCoins,
    charmGain,
    cashbackPct,
    senderCashback,
    senderNetDeduct,
  };
}

export function getGiftStars(count: number, isSpecial?: boolean): number {
  if (count <= 0) return 0;
  if (isSpecial) return 3;
  if (count >= 30) return 3;
  if (count >= 10) return 2;
  return 1;
}

export const UNIFIED_GIFT_CATALOG: UnifiedGiftItem[] = [
  // PACKAGE tab
  {
    id: 'chocolate',
    name: 'Chocolate',
    icon: '🍫',
    costCoins: 20,
    charmBoost: 4,
    category: 'flirt',
    sheetTab: 'package',
    flirtLine: 'Sweet chocolate for my favourite person 🍫',
    badgeColor: 'from-amber-700 via-amber-800 to-stone-900',
    tag: 'NEW',
  },
  {
    id: 'cheer',
    name: 'Cheer',
    icon: '📣',
    costCoins: 15,
    charmBoost: 3,
    category: 'party',
    sheetTab: 'package',
    flirtLine: 'Full support aur cheers tumhare liye 📣',
    badgeColor: 'from-sky-500 via-blue-600 to-indigo-700',
  },
  {
    id: 'mojito',
    name: 'Mojito',
    icon: '🍸',
    costCoins: 40,
    charmBoost: 8,
    category: 'party',
    sheetTab: 'package',
    flirtLine: 'Fresh mint vibes aur chilling mood 🍸',
    badgeColor: 'from-emerald-400 via-teal-500 to-cyan-600',
    tag: 'Yum',
  },
  {
    id: 'lucky_box',
    name: 'Lucky Box',
    icon: '📦',
    costCoins: 50,
    charmBoost: 10,
    category: 'party',
    sheetTab: 'package',
    flirtLine: 'Open karo apna lucky surprise 📦',
    badgeColor: 'from-amber-400 via-orange-500 to-rose-500',
    tag: 'Event',
  },

  // GIFT tab
  {
    id: 'lion_soul',
    name: 'Lion Soul Summon',
    icon: '🦁',
    costCoins: 18888,
    charmBoost: 3777,
    category: 'luxury',
    sheetTab: 'gift',
    flirtLine: 'Legend of the entire RGN realm 🦁',
    badgeColor: 'from-sky-500 via-blue-600 to-indigo-900',
    tag: 'Event',
    isSpecial: true,
  },
  {
    id: 'magic_lamp',
    name: 'Magic Lamp',
    icon: '🪔',
    costCoins: 300,
    charmBoost: 60,
    category: 'luxury',
    sheetTab: 'gift',
    flirtLine: 'Ek wish maang lo, aaj poori ho jayegi 🪔',
    badgeColor: 'from-amber-400 via-purple-600 to-indigo-900',
    tag: 'Event',
  },
  {
    id: 'rose',
    name: 'Roses',
    icon: '🌹',
    costCoins: 5,
    charmBoost: 1,
    category: 'romantic',
    sheetTab: 'gift',
    flirtLine: 'Ek gulab mere sabse pyare insaan ke liye 🌹',
    badgeColor: 'from-rose-400 via-pink-500 to-red-600',
  },
  {
    id: 'pills',
    name: 'Pills',
    icon: '💊',
    costCoins: 10,
    charmBoost: 2,
    category: 'flirt',
    sheetTab: 'gift',
    flirtLine: 'Aaj ki mood boost dose sirf tumhare liye 💊',
    badgeColor: 'from-pink-400 via-fuchsia-500 to-rose-600',
  },
  {
    id: 'rose_gun',
    name: 'Rose Gun',
    icon: '💐',
    costCoins: 1200,
    charmBoost: 240,
    category: 'flirt',
    sheetTab: 'gift',
    flirtLine: 'Seedha dil pe nishana lagaya tumne 💐',
    badgeColor: 'from-rose-500 via-amber-500 to-red-700',
    tag: 'Endorse',
  },
  {
    id: 'flying_watch',
    name: 'Flying watch',
    icon: '⏱️',
    costCoins: 30,
    charmBoost: 6,
    category: 'party',
    sheetTab: 'gift',
    flirtLine: 'Waqt tham jaata hai jab tum saath hote ho ⏱️',
    badgeColor: 'from-indigo-400 via-blue-600 to-slate-800',
    tag: 'family',
  },
  {
    id: 'wounding_rose',
    name: 'Wounding Rose',
    icon: '🥀',
    costCoins: 600,
    charmBoost: 120,
    category: 'romantic',
    sheetTab: 'gift',
    flirtLine: 'Gehri mohabbat ki nishani 🥀',
    badgeColor: 'from-rose-700 via-red-800 to-slate-950',
    tag: 'Gallery',
  },
  {
    id: 'love_lock',
    name: 'Love Lock',
    icon: '🔒',
    costCoins: 5200,
    charmBoost: 1040,
    category: 'romantic',
    sheetTab: 'gift',
    flirtLine: 'Forever bond locked with love 🔒',
    badgeColor: 'from-pink-400 via-purple-500 to-indigo-700',
    tag: 'Gallery',
  },
  {
    id: 'rainbow_ferrari',
    name: 'Rainbow Ferrari',
    icon: '🌈',
    costCoins: 9999,
    charmBoost: 2000,
    category: 'luxury',
    sheetTab: 'gift',
    flirtLine: 'Grand entrance in a rainbow hypercar 🌈',
    badgeColor: 'from-cyan-400 via-fuchsia-500 to-amber-400',
    tag: 'NEW',
    isSpecial: true,
  },
  {
    id: 'ice_cream',
    name: 'Ice Cream',
    icon: '🍦',
    costCoins: 50,
    charmBoost: 10,
    category: 'flirt',
    sheetTab: 'gift',
    flirtLine: 'Meethi si smile ke liye sweet treat 🍦',
    badgeColor: 'from-sky-300 via-pink-300 to-amber-200',
  },
  {
    id: 'beer',
    name: 'Beer',
    icon: '🍺',
    costCoins: 120,
    charmBoost: 24,
    category: 'party',
    sheetTab: 'gift',
    flirtLine: 'Cheers to the best night ever 🍺',
    badgeColor: 'from-amber-400 via-yellow-500 to-orange-600',
  },
  {
    id: 'poop',
    name: 'Poop',
    icon: '💩',
    costCoins: 10,
    charmBoost: 2,
    category: 'party',
    sheetTab: 'gift',
    flirtLine: 'Funny prank alert! Don’t get mad 😂',
    badgeColor: 'from-amber-700 via-yellow-800 to-stone-800',
    tag: 'Yum',
  },
  {
    id: 'finger_heart',
    name: 'Finger Heart',
    icon: '🫰',
    costCoins: 90,
    charmBoost: 18,
    category: 'flirt',
    sheetTab: 'gift',
    flirtLine: 'Chhota sa heart, badi si feeling 🫰',
    badgeColor: 'from-pink-400 via-rose-500 to-red-500',
  },
  {
    id: 'sailing_ship',
    name: 'Sailing Ship',
    icon: '⛵',
    costCoins: 200,
    charmBoost: 40,
    category: 'party',
    sheetTab: 'gift',
    flirtLine: 'Naye safar pe saath chalein ⛵',
    badgeColor: 'from-sky-400 via-cyan-600 to-blue-800',
  },
  {
    id: 'sakura_kiss',
    name: 'Sakura Kiss',
    icon: '🌸',
    costCoins: 19999,
    charmBoost: 4000,
    category: 'romantic',
    sheetTab: 'gift',
    flirtLine: 'Blossom petals falling just for you 🌸',
    badgeColor: 'from-pink-300 via-rose-400 to-fuchsia-600',
    isSpecial: true,
  },
  {
    id: 'rose_aura',
    name: 'Rose Aura',
    icon: '💝',
    costCoins: 5200,
    charmBoost: 1040,
    category: 'romantic',
    sheetTab: 'gift',
    flirtLine: 'Har taraf sirf tumhari khushboo 💝',
    badgeColor: 'from-rose-400 via-red-500 to-pink-700',
  },
  {
    id: 'heart_burst',
    name: 'Heart',
    icon: '💖',
    costCoins: 520,
    charmBoost: 104,
    category: 'romantic',
    sheetTab: 'gift',
    flirtLine: 'Dhadkan tez ho gayi jab tum saamne aaye 💖',
    badgeColor: 'from-pink-500 via-rose-500 to-red-600',
  },
  {
    id: 'samosa',
    name: 'Samosa',
    icon: '🥟',
    costCoins: 120,
    charmBoost: 24,
    category: 'party',
    sheetTab: 'gift',
    flirtLine: 'Garama garam samosa aur chai vibe 🥟',
    badgeColor: 'from-amber-400 via-orange-500 to-amber-700',
    tag: 'NEW',
  },
  {
    id: 'love_letter',
    name: 'Love Letter',
    icon: '💌',
    costCoins: 200,
    charmBoost: 40,
    category: 'romantic',
    sheetTab: 'gift',
    flirtLine: 'Chupke se ek pyara sa message bheja hai 💌',
    badgeColor: 'from-pink-300 via-rose-400 to-red-500',
  },
  {
    id: 'ice_cola',
    name: 'Ice Cola',
    icon: '🥤',
    costCoins: 150,
    charmBoost: 30,
    category: 'party',
    sheetTab: 'gift',
    flirtLine: 'Chilled vibes aur sweet company 🥤',
    badgeColor: 'from-cyan-400 via-blue-500 to-slate-800',
    tag: 'NEW',
  },
  {
    id: 'flame_wolf',
    name: 'Flame Wolf',
    icon: '🐺',
    costCoins: 999,
    charmBoost: 200,
    category: 'luxury',
    sheetTab: 'gift',
    flirtLine: 'Fierce alpha energy in the room 🐺',
    badgeColor: 'from-orange-500 via-red-600 to-slate-900',
  },
  {
    id: 'birthday_cake',
    name: 'Birthday Cake',
    icon: '🎂',
    costCoins: 300,
    charmBoost: 60,
    category: 'party',
    sheetTab: 'gift',
    flirtLine: 'Har din celebration ban jaaye jab tum ho 🎂',
    badgeColor: 'from-pink-400 via-amber-300 to-rose-500',
  },
  {
    id: 'big_white',
    name: 'Big White',
    icon: '🤍',
    costCoins: 150,
    charmBoost: 30,
    category: 'flirt',
    sheetTab: 'gift',
    flirtLine: 'Warm squishy hug sirf tumhare liye 🤍',
    badgeColor: 'from-slate-200 via-sky-200 to-indigo-300',
  },
  {
    id: 'moon_pillow',
    name: 'Moon Pillow',
    icon: '🌙',
    costCoins: 120,
    charmBoost: 24,
    category: 'romantic',
    sheetTab: 'gift',
    flirtLine: 'Sweet dreams mere chaand jaise friend ko 🌙',
    badgeColor: 'from-indigo-500 via-blue-700 to-slate-900',
  },
  {
    id: 'wink_kiss',
    name: 'A Kiss',
    icon: '😘',
    costCoins: 20,
    charmBoost: 4,
    category: 'flirt',
    sheetTab: 'gift',
    flirtLine: 'Aankhon hi aankhon me dil chura liya tumne 😘',
    badgeColor: 'from-pink-400 via-rose-500 to-red-500',
  },
  {
    id: 'mic_glow',
    name: 'Golden Mic',
    icon: '🎤',
    costCoins: 30,
    charmBoost: 6,
    category: 'party',
    sheetTab: 'gift',
    flirtLine: 'Tumhari aawaz dil ko sukoon deti hai 🎤',
    badgeColor: 'from-amber-400 via-yellow-500 to-orange-600',
  },
  {
    id: 'perfume',
    name: 'Crystal Gem',
    icon: '💎',
    costCoins: 60,
    charmBoost: 12,
    category: 'luxury',
    sheetTab: 'gift',
    flirtLine: 'Tumhari vibe sabse alag aur classy hai 💎',
    badgeColor: 'from-cyan-300 via-sky-500 to-indigo-600',
  },
  {
    id: 'crown',
    name: 'Party Crown',
    icon: '👑',
    costCoins: 150,
    charmBoost: 30,
    category: 'luxury',
    sheetTab: 'gift',
    flirtLine: 'Aaj ki raat sirf tumhare naam, Royalty 👑',
    badgeColor: 'from-yellow-300 via-amber-500 to-orange-600',
  },
  {
    id: 'ring_box',
    name: 'Velvet Ring',
    icon: '💍',
    costCoins: 300,
    charmBoost: 60,
    category: 'romantic',
    sheetTab: 'gift',
    flirtLine: 'Promise karo hamesha saath rahoge? 💍',
    badgeColor: 'from-rose-500 via-pink-500 to-purple-600',
  },
  {
    id: 'supercar',
    name: 'Sports Car',
    icon: '🏎️',
    costCoins: 500,
    charmBoost: 100,
    category: 'party',
    sheetTab: 'gift',
    flirtLine: 'Long drive pe chalein kya aaj shaam? 🏎️',
    badgeColor: 'from-red-500 via-orange-500 to-slate-900',
  },
  {
    id: 'yacht',
    name: 'Private Yacht',
    icon: '🛥️',
    costCoins: 1200,
    charmBoost: 240,
    category: 'luxury',
    sheetTab: 'gift',
    flirtLine: 'Sitaron ke neeche royal date sirf humari 🛥️',
    badgeColor: 'from-sky-400 via-blue-600 to-indigo-800',
  },

  // SPECIAL tab
  {
    id: 'gang_badge',
    name: 'Gang Badge',
    icon: '🦅',
    costCoins: 520,
    charmBoost: 104,
    category: 'party',
    sheetTab: 'special',
    flirtLine: 'Pure squad loyalty & respect 🦅',
    badgeColor: 'from-slate-600 via-indigo-700 to-purple-900',
    tag: 'Affinity',
    isSpecial: true,
  },
  {
    id: 'love_bouquet',
    name: 'Love Bouquet',
    icon: '💐',
    costCoins: 520,
    charmBoost: 104,
    category: 'romantic',
    sheetTab: 'special',
    flirtLine: 'Glowing pastel bouquet for you 💐',
    badgeColor: 'from-pink-300 via-fuchsia-400 to-rose-500',
    tag: 'Affinity',
    isSpecial: true,
  },
  {
    id: 'time_capsule',
    name: 'Time Capsule',
    icon: '⏳',
    costCoins: 600,
    charmBoost: 120,
    category: 'romantic',
    sheetTab: 'special',
    flirtLine: 'Is pal ko hamesha yaad rakhna ⏳',
    badgeColor: 'from-amber-400 via-sky-500 to-indigo-700',
    tag: 'Beautify',
    isSpecial: true,
  },
  {
    id: 'cards_of_fate',
    name: 'Cards of Fate',
    icon: '🃏',
    costCoins: 888,
    charmBoost: 178,
    category: 'luxury',
    sheetTab: 'special',
    flirtLine: 'Kismat ne hum dono ko milwaya 🃏',
    badgeColor: 'from-amber-500 via-rose-700 to-slate-900',
    tag: 'Beautify',
    isSpecial: true,
  },
  {
    id: 'lucky_lotus',
    name: 'Lucky Lotus',
    icon: '🪷',
    costCoins: 1000,
    charmBoost: 200,
    category: 'romantic',
    sheetTab: 'special',
    flirtLine: 'Har khushi aur shanti tumhare saath 🪷',
    badgeColor: 'from-pink-300 via-emerald-400 to-teal-600',
    tag: 'Rare',
    isSpecial: true,
  },
  {
    id: 'star_box',
    name: 'Star Box',
    icon: '🎁',
    costCoins: 1500,
    charmBoost: 300,
    category: 'party',
    sheetTab: 'special',
    flirtLine: 'Surprise box full of shining stars 🎁',
    badgeColor: 'from-violet-500 via-fuchsia-500 to-amber-400',
    tag: 'Rare',
    isSpecial: true,
  },
  {
    id: 'dream_palace',
    name: 'Dream Palace',
    icon: '🏰',
    costCoins: 5200,
    charmBoost: 1040,
    category: 'luxury',
    sheetTab: 'special',
    flirtLine: 'Sirf tumhare liye ek khwaabon ka mahal 🏰',
    badgeColor: 'from-sky-400 via-indigo-500 to-purple-700',
    tag: 'Rare',
    isSpecial: true,
  },
  {
    id: 'golden_castle',
    name: 'Golden Castle',
    icon: '🏯',
    costCoins: 8888,
    charmBoost: 1777,
    category: 'luxury',
    sheetTab: 'special',
    flirtLine: 'Royal kingdom ruled by you 🏯',
    badgeColor: 'from-yellow-300 via-amber-500 to-orange-700',
    tag: 'Gallery',
    isSpecial: true,
  },
  {
    id: 'private_plane',
    name: 'Private Plane',
    icon: '✈️',
    costCoins: 9999,
    charmBoost: 2000,
    category: 'luxury',
    sheetTab: 'special',
    flirtLine: 'First-class sky tour ready for takeoff ✈️',
    badgeColor: 'from-cyan-400 via-blue-500 to-indigo-800',
    tag: 'Rare',
    isSpecial: true,
  },
  {
    id: 'filthy_rich',
    name: 'Filthy Rich',
    icon: '💸',
    costCoins: 29999,
    charmBoost: 6000,
    category: 'luxury',
    sheetTab: 'special',
    flirtLine: 'Server-wide legend status unlocked 💸',
    badgeColor: 'from-emerald-400 via-amber-400 to-yellow-600',
    tag: 'Event',
    isSpecial: true,
  },

  // VIP tab
  {
    id: 'vip_vr',
    name: 'VR',
    icon: '🥽',
    costCoins: 150,
    charmBoost: 30,
    category: 'party',
    sheetTab: 'vip',
    flirtLine: 'Next-gen VIP metaverse vibe 🥽',
    badgeColor: 'from-cyan-400 via-blue-600 to-purple-700',
    tag: 'VIP',
    isVip: true,
  },
  {
    id: 'vip_monster_ball',
    name: 'Monster Ball',
    icon: '🔮',
    costCoins: 520,
    charmBoost: 104,
    category: 'party',
    sheetTab: 'vip',
    flirtLine: 'Gotta catch the spotlight with you 🔮',
    badgeColor: 'from-violet-500 via-purple-600 to-indigo-900',
    tag: 'VIP',
    isVip: true,
  },
  {
    id: 'vip_card',
    name: 'VIP Card',
    icon: '💳',
    costCoins: 1000,
    charmBoost: 200,
    category: 'luxury',
    sheetTab: 'vip',
    flirtLine: 'Gift of pure VIP royalty 💳',
    badgeColor: 'from-amber-400 via-yellow-500 to-amber-700',
    tag: 'VIP',
    isVip: true,
    isSpecial: true,
  },
  {
    id: 'vip_lamp',
    name: 'Lamp',
    icon: '✨',
    costCoins: 2000,
    charmBoost: 400,
    category: 'luxury',
    sheetTab: 'vip',
    flirtLine: 'VIP golden wish granted instantly ✨',
    badgeColor: 'from-yellow-300 via-amber-500 to-purple-700',
    tag: 'VIP',
    isVip: true,
    isSpecial: true,
  },
  {
    id: 'vip_music_box',
    name: 'Music Box',
    icon: '🎶',
    costCoins: 5200,
    charmBoost: 1040,
    category: 'romantic',
    sheetTab: 'vip',
    flirtLine: 'Dil ki dhun sirf tumhare liye 🎶',
    badgeColor: 'from-pink-400 via-purple-500 to-indigo-700',
    tag: 'VIP',
    isVip: true,
    isSpecial: true,
  },
  {
    id: 'vip_motorcycle',
    name: 'Motorcycle',
    icon: '🏍️',
    costCoins: 8888,
    charmBoost: 1777,
    category: 'luxury',
    sheetTab: 'vip',
    flirtLine: 'Full throttle luxury ride 🏍️',
    badgeColor: 'from-slate-500 via-red-600 to-amber-600',
    tag: 'VIP',
    isVip: true,
    isSpecial: true,
  },
];

export function findGiftById(giftId: string): UnifiedGiftItem {
  const norm = normalizeGiftId(giftId);
  return (
    UNIFIED_GIFT_CATALOG.find((g) => g.id === norm) || UNIFIED_GIFT_CATALOG[0]
  );
}

export const GIFT_BADGES: GiftBadgeSpec[] = [
  {
    id: 'badge_romantic_soul',
    name: 'Romantic Soul',
    description: 'Light up Roses, Love Letter, and Heart on your Gift Wall.',
    requiredGiftIds: ['rose', 'love_letter', 'heart_burst'],
    accent: 'from-pink-500 via-rose-500 to-red-600',
  },
  {
    id: 'badge_party_star',
    name: 'Party Superstar',
    description: 'Collect Beer, Birthday Cake, and Sports Car.',
    requiredGiftIds: ['beer', 'birthday_cake', 'supercar'],
    accent: 'from-amber-400 via-orange-500 to-rose-500',
  },
  {
    id: 'badge_royal_vip',
    name: 'Royal VIP Crown',
    description: 'Receive VIP Card, Dream Palace, and Golden Castle.',
    requiredGiftIds: ['vip_card', 'dream_palace', 'golden_castle'],
    accent: 'from-yellow-300 via-amber-500 to-orange-600',
  },
];

export const STAR_REWARD_MILESTONES: StarRewardMilestone[] = [
  { stars: 100, reward: '30-day title Star Catcher' },
  { stars: 500, reward: 'Unlock Gift Wall Decor Twinkling Starlight' },
  {
    stars: 1000,
    reward: 'Unlock Gift Wall Decor Starlight Drizzle & permanent title Dream Weaver',
  },
];

export const VIP_PRIVILEGES: VipPrivilegeItem[] = [
  {
    id: 'vip_badge',
    label: 'VIP Identity',
    sub: 'Golden VIP crest & priority badge',
    tone: 'gold',
    unlockVip: 1,
    tag: 'HOT',
  },
  {
    id: 'vip_frame',
    label: 'Avatar Frame',
    sub: 'Exclusive royal animated rings',
    tone: 'amber',
    unlockVip: 1,
  },
  {
    id: 'vip_gifts',
    label: 'VIP Gifts',
    sub: 'Send rare VIP catalog items',
    tone: 'pink',
    unlockVip: 1,
  },
  {
    id: 'entrance',
    label: 'Room Entrance',
    sub: 'Spotlight arrival in voice rooms',
    tone: 'purple',
    unlockVip: 2,
  },
  {
    id: 'custom_gift',
    label: 'Bonus Cashback',
    sub: 'Extra combo streak rewards',
    tone: 'rose',
    unlockVip: 2,
    tag: 'NEW',
  },
  {
    id: 'anti_kick',
    label: 'VIP Shield',
    sub: 'Priority room protection',
    tone: 'gold',
    unlockVip: 3,
  },
];
