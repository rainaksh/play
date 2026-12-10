export const OFFICIAL_UPI_ID = '8877490845@spicepay';
export const OFFICIAL_PAYEE_NAME = 'Vikas Kumar';

export interface ServerPaymentPlan {
  id: string;
  category: 'platform_join' | 'coins_pack' | 'vip_membership' | 'premium_membership';
  title: string;
  subtitle: string;
  badge: string;
  amountInr: number;
  coinsGrant: number;
  charmBonus: number;
  xpBonus: number;
  activenessBonus: number;
  membershipTierGrant?: 'FREE' | 'VIP' | 'PREMIUM';
  frameIdGrant?: string;
  skinIdGrant?: string;
  titleBadgeGrant?: string;
  approvesPlatformJoin?: boolean;
  highlights: string[];
}

export const PAYMENT_PLANS_CATALOG: Record<string, ServerPaymentPlan> = {
  platform_join_verified: {
    id: 'platform_join_verified',
    category: 'platform_join',
    title: 'Platform Join Priority Pass',
    subtitle: 'Instant Verified Membership & Priority Arena Approval',
    badge: 'JOIN PASS',
    amountInr: 99,
    coinsGrant: 600,
    charmBonus: 50,
    xpBonus: 150,
    activenessBonus: 20,
    frameIdGrant: 'frame_emerald',
    titleBadgeGrant: 'Verified IOIS Member',
    approvesPlatformJoin: true,
    highlights: [
      'Instant Approved & Verified Platform Status',
      '+600 Game Coins + 150 XP + 50 Charms',
      'Emerald Neon Avatar Frame & Member Title',
    ],
  },
  coins_starter_1500: {
    id: 'coins_starter_1500',
    category: 'coins_pack',
    title: 'Starter 1,500 Coins Pack',
    subtitle: 'Quick Game Coins & Gift Wall Top-Up',
    badge: 'TOP-UP',
    amountInr: 49,
    coinsGrant: 1500,
    charmBonus: 0,
    xpBonus: 50,
    activenessBonus: 20,
    highlights: [
      '+1,500 Game Coins credited to wallet',
      '+50 XP & +20 Daily Activeness',
      'Send 3D Party Gifts, Frames & Combos',
    ],
  },
  coins_arena_5000: {
    id: 'coins_arena_5000',
    category: 'coins_pack',
    title: 'Arena 5,000 Coins Vault',
    subtitle: 'Popular Squad Pack with Bonus Charms',
    badge: 'POPULAR',
    amountInr: 149,
    coinsGrant: 5000,
    charmBonus: 60,
    xpBonus: 150,
    activenessBonus: 25,
    highlights: [
      '+5,000 Game Coins credited to wallet',
      '+60 Charm Points & +150 XP Bonus',
      'Unlock Rings, Skins & Custom Room entries',
    ],
  },
  coins_royal_15000: {
    id: 'coins_royal_15000',
    category: 'coins_pack',
    title: 'Royal 15,000 Coins Chest',
    subtitle: 'Maximum Value Treasury for Hosts & Guilds',
    badge: 'BEST VALUE',
    amountInr: 399,
    coinsGrant: 15000,
    charmBonus: 200,
    xpBonus: 500,
    activenessBonus: 35,
    highlights: [
      '+15,000 Game Coins credited to wallet',
      '+200 Charm Points & +500 Level XP',
      '+35 Daily Activeness Chest Boost',
    ],
  },
  membership_vip: {
    id: 'membership_vip',
    category: 'vip_membership',
    title: 'VIP Profile Membership',
    subtitle: 'Gold VIP Badge, Royal Halo Frame & 1,500 Coins',
    badge: 'VIP PROFILE',
    amountInr: 199,
    coinsGrant: 1500,
    charmBonus: 300,
    xpBonus: 400,
    activenessBonus: 40,
    membershipTierGrant: 'VIP',
    frameIdGrant: 'frame_royal_gold',
    titleBadgeGrant: 'VIP Party Crown',
    approvesPlatformJoin: true,
    highlights: [
      'Exclusive VIP Gold Crown Profile Badge',
      'Royal Gold Halo Frame + Approved Status',
      '+1,500 Coins · +300 Charms · +400 XP',
    ],
  },
  membership_premium: {
    id: 'membership_premium',
    category: 'premium_membership',
    title: 'Premium Legend Membership',
    subtitle: 'Diamond Mythic Prestige, Velvet Skin & 4,500 Coins',
    badge: 'PREMIUM LEGEND',
    amountInr: 499,
    coinsGrant: 4500,
    charmBonus: 900,
    xpBonus: 1000,
    activenessBonus: 60,
    membershipTierGrant: 'PREMIUM',
    frameIdGrant: 'frame_diamond_mythic',
    skinIdGrant: 'skin_velvet_vip',
    titleBadgeGrant: 'Premium Legend',
    approvesPlatformJoin: true,
    highlights: [
      'Diamond PREMIUM Profile Badge & Velvet VIP Skin',
      'Mythic Diamond Frame + Instant Approved Access',
      '+4,500 Coins · +900 Charms · +1,000 XP',
    ],
  },
  plan_01_bal_vikas: {
    id: 'plan_01_bal_vikas',
    category: 'platform_join',
    title: 'PLAN 01: Bal Vikas Access',
    subtitle: 'Class 1-5 NCERT Digital PDFs · ₹7 Referral Payout Structure',
    badge: 'PLAN 01 · 70%',
    amountInr: 10,
    coinsGrant: 250,
    charmBonus: 20,
    xpBonus: 50,
    activenessBonus: 10,
    titleBadgeGrant: 'Bal Vikas Member',
    approvesPlatformJoin: true,
    highlights: [
      'Class 1-5 NCERT डिजिटल PDFs & Activity Sheets',
      'Entry Pass Access + Verified Member Status',
      '₹7 प्रति पात्र रेफरल पेआउट संरचना (70%)',
    ],
  },
  plan_02_youth_skill: {
    id: 'plan_02_youth_skill',
    category: 'platform_join',
    title: 'PLAN 02: Youth Skill Access',
    subtitle: 'Pro ATS Resume & AI Prompts E-Book · ₹34 Payout Structure',
    badge: 'PLAN 02 · 70%',
    amountInr: 49,
    coinsGrant: 1000,
    charmBonus: 60,
    xpBonus: 150,
    activenessBonus: 20,
    frameIdGrant: 'frame_emerald',
    titleBadgeGrant: 'Youth Skill Pro',
    approvesPlatformJoin: true,
    highlights: [
      'Pro ATS Resume Templates + AI Prompts Mastery E-Book',
      'Lifetime Digital Skill Bundle + Emerald Frame',
      '₹34 प्रति पात्र रेफरल पेआउट संरचना (70%)',
    ],
  },
  plan_03_career_job: {
    id: 'plan_03_career_job',
    category: 'platform_join',
    title: 'PLAN 03: Career & Job Access',
    subtitle: 'Class 6-12 Books Kit & Career Roadmap · ₹64 Payout Structure',
    badge: 'PLAN 03 · 65%',
    amountInr: 99,
    coinsGrant: 2200,
    charmBonus: 120,
    xpBonus: 250,
    activenessBonus: 25,
    frameIdGrant: 'frame_emerald',
    titleBadgeGrant: 'Career Scholar',
    approvesPlatformJoin: true,
    highlights: [
      'Class 6-12 Complete Books Kit + Career Streams Roadmap',
      'Verified Status + 2,200 Game Coins',
      '₹64 प्रति पात्र रेफरल पेआउट संरचना (65%)',
    ],
  },
  plan_04_family_vip: {
    id: 'plan_04_family_vip',
    category: 'vip_membership',
    title: 'PLAN 04: Family VIP Access',
    subtitle: 'Screen Control & Cyber Safety Kit · ₹119 Payout Structure',
    badge: 'PLAN 04 · 60%',
    amountInr: 199,
    coinsGrant: 4200,
    charmBonus: 300,
    xpBonus: 450,
    activenessBonus: 40,
    membershipTierGrant: 'VIP',
    frameIdGrant: 'frame_royal_gold',
    titleBadgeGrant: 'Family VIP Shield',
    approvesPlatformJoin: true,
    highlights: [
      'Screen Time Control Guide + Cyber Safety & Fraud Alert Kit',
      'VIP Gold Badge + Royal Gold Halo Frame',
      '₹119 प्रति पात्र रेफरल पेआउट संरचना (60%)',
    ],
  },
  plan_05_student_elite: {
    id: 'plan_05_student_elite',
    category: 'vip_membership',
    title: 'PLAN 05: Student Elite Access',
    subtitle: 'SSC, Railway, Banking Notes & Speed Math · ₹179 Payout Structure',
    badge: 'PLAN 05 · 60%',
    amountInr: 299,
    coinsGrant: 6500,
    charmBonus: 450,
    xpBonus: 650,
    activenessBonus: 45,
    membershipTierGrant: 'VIP',
    frameIdGrant: 'frame_royal_gold',
    titleBadgeGrant: 'Student Elite Scholar',
    approvesPlatformJoin: true,
    highlights: [
      'SSC, Railway, Banking Notes + Speed Math & Static GK',
      'VIP Membership Tier + 6,500 Coins',
      '₹179 प्रति पात्र रेफरल पेआउट संरचना (60%)',
    ],
  },
  plan_06_agency_reseller: {
    id: 'plan_06_agency_reseller',
    category: 'premium_membership',
    title: 'PLAN 06: Agency Reseller Hub',
    subtitle: 'WhatsApp Automation Scripts & Landing Hub · ₹274 Payout Structure',
    badge: 'PLAN 06 · 55%',
    amountInr: 499,
    coinsGrant: 10000,
    charmBonus: 750,
    xpBonus: 950,
    activenessBonus: 55,
    membershipTierGrant: 'PREMIUM',
    frameIdGrant: 'frame_crimson_flame',
    skinIdGrant: 'skin_cyber_jersey',
    titleBadgeGrant: 'Agency Reseller',
    approvesPlatformJoin: true,
    highlights: [
      'WhatsApp ऑटोमेशन बॉट स्क्रिप्ट्स + रीसेलिंग लाइसेंस',
      'Premium Membership + 10,000 Coins',
      '₹274 प्रति पात्र रेफरल पेआउट संरचना (55%)',
    ],
  },
  plan_07_lifetime_master: {
    id: 'plan_07_lifetime_master',
    category: 'premium_membership',
    title: 'PLAN 07: Lifetime Master Access',
    subtitle: 'All 6 Plans Unlocked + VIP Mentorship · ₹499 Instant Payout',
    badge: 'MASTER TIER · 50%',
    amountInr: 999,
    coinsGrant: 25000,
    charmBonus: 1800,
    xpBonus: 2500,
    activenessBonus: 80,
    membershipTierGrant: 'PREMIUM',
    frameIdGrant: 'frame_diamond_mythic',
    skinIdGrant: 'skin_velvet_vip',
    titleBadgeGrant: 'Supreme Master Tier',
    approvesPlatformJoin: true,
    highlights: [
      'सभी 6 प्लान्स पूरी तरह अनलॉक्ड + VIP एडमिन डायरेक्ट मेंटरशिप',
      'आजीवन मुफ्त अपडेट्स + Mythic Diamond Frame',
      '₹499 का सबसे बड़ा प्रति-रेफरल पेआउट संरचना (50%)',
    ],
  },
};

export interface AuthoritativeShopSku {
  id: string;
  itemType: 'ring' | 'frame' | 'skin' | 'charm_pack' | 'powerup';
  name: string;
  priceCoins: number;
  charmBonus?: number;
  xpBonus?: number;
  activenessBonus?: number;
  frameId?: string;
}

/**
 * Authoritative server-side SKU catalog so clients cannot tamper with prices or bonus amounts.
 */
export const SHOP_SKU_CATALOG: Record<string, AuthoritativeShopSku> = {
  frame_emerald: {
    id: 'frame_emerald',
    itemType: 'frame',
    name: 'Emerald Neon Frame',
    priceCoins: 200,
    frameId: 'frame_emerald',
  },
  frame_royal_gold: {
    id: 'frame_royal_gold',
    itemType: 'frame',
    name: 'Royal Gold Halo Frame',
    priceCoins: 450,
    frameId: 'frame_royal_gold',
  },
  frame_crimson_flame: {
    id: 'frame_crimson_flame',
    itemType: 'frame',
    name: 'Crimson Flame Frame',
    priceCoins: 650,
    frameId: 'frame_crimson_flame',
  },
  frame_diamond_mythic: {
    id: 'frame_diamond_mythic',
    itemType: 'frame',
    name: 'Mythic Diamond Frame',
    priceCoins: 1100,
    frameId: 'frame_diamond_mythic',
  },
  skin_cyber_jersey: {
    id: 'skin_cyber_jersey',
    itemType: 'skin',
    name: 'Neon Cyber Jersey Skin',
    priceCoins: 400,
  },
  skin_velvet_vip: {
    id: 'skin_velvet_vip',
    itemType: 'skin',
    name: 'Midnight Velvet VIP Skin',
    priceCoins: 850,
  },
  powerup_xp_surge: {
    id: 'powerup_xp_surge',
    itemType: 'powerup',
    name: '2x XP & Activeness Surge',
    priceCoins: 220,
    xpBonus: 250,
    activenessBonus: 25,
  },
  charm_rose_quartz: {
    id: 'charm_rose_quartz',
    itemType: 'charm_pack',
    name: 'Rose Quartz Charm Pack',
    priceCoins: 150,
    charmBonus: 80,
    xpBonus: 100,
  },
  charm_vip_booster: {
    id: 'charm_vip_booster',
    itemType: 'charm_pack',
    name: 'VIP Party Crest',
    priceCoins: 350,
    charmBonus: 200,
    xpBonus: 250,
  },
  charm_mythic_star: {
    id: 'charm_mythic_star',
    itemType: 'charm_pack',
    name: 'Mythic Starlight Relic',
    priceCoins: 750,
    charmBonus: 450,
    xpBonus: 600,
  },
  ring_emerald: {
    id: 'ring_emerald',
    itemType: 'ring',
    name: 'Emerald Aura Ring',
    priceCoins: 350,
  },
  ring_ruby: {
    id: 'ring_ruby',
    itemType: 'ring',
    name: 'Crimson Heart Ring',
    priceCoins: 650,
  },
  ring_diamond: {
    id: 'ring_diamond',
    itemType: 'ring',
    name: 'Mythic Gold-Diamond Ring',
    priceCoins: 1200,
  },
};

export function buildUpiDeepLink(orderId: string, amountInr: number, planTitle: string): string {
  const note = `IOIS PLAY ${orderId} - ${planTitle}`.slice(0, 60);
  const params = new URLSearchParams({
    pa: OFFICIAL_UPI_ID,
    pn: OFFICIAL_PAYEE_NAME,
    tr: orderId,
    tn: note,
    am: String(amountInr),
    cu: 'INR',
  });
  return `upi://pay?${params.toString()}`;
}
