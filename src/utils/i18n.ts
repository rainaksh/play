import { SupportedLanguage } from '../types';

export interface AppTranslations {
  brandName: string;
  navHome: string;
  navArena: string;
  navVoice3d: string;
  navSocial: string;
  navShop: string;
  navSquad: string;
  navDaily: string;
  navAdmin: string;
  btnPlayNow: string;
  squadHeadline: string;
  squadSubtitle: string;
  pushNotificationTitle: string;
  emailVerified: string;
  emailNotVerified: string;
  emailOtpPrompt: string;
  emailVerificationSent: string;
  adminConsoleTitle: string;
}

export const translations: Record<SupportedLanguage, AppTranslations> = {
  en: {
    brandName: 'RAINAKSH GAMING NETWORK',
    navHome: 'Home',
    navArena: 'Arena & Tournaments',
    navVoice3d: '3D Party',
    navSocial: 'Social Hub',
    navShop: 'Shop & Beats',
    navSquad: 'Squad Invite',
    navDaily: 'Daily Spin',
    navAdmin: 'Admin',
    btnPlayNow: 'Play Now',
    squadHeadline: 'Invite Teammates & Build Your Gaming Squad',
    squadSubtitle: 'Earn bonus squad XP & level boosts together.',
    pushNotificationTitle: 'Live Alerts',
    emailVerified: 'Verified Email',
    emailNotVerified: 'Verify Account',
    emailOtpPrompt: 'Verification Link Dispatched',
    emailVerificationSent: 'A confirmation email has been sent to',
    adminConsoleTitle: 'Admin Control Center',
  },
  hinglish: {
    brandName: 'RAINAKSH GAMING NETWORK',
    navHome: 'Home',
    navArena: 'Arena & Rooms',
    navVoice3d: '3D Voice Room',
    navSocial: 'Social Hub',
    navShop: 'Shop & Beats',
    navSquad: 'Squad Invite',
    navDaily: 'Daily Spin',
    navAdmin: 'Admin',
    btnPlayNow: 'Play Now',
    squadHeadline: 'Apni Gaming Squad Banao & Sath Khelo',
    squadSubtitle: 'Squad mates add hone par extra XP aur Charm Points milte hain.',
    pushNotificationTitle: 'Live Notifications',
    emailVerified: 'Verified Account',
    emailNotVerified: 'Verify Karo',
    emailOtpPrompt: 'Verification Link Bheja Gaya',
    emailVerificationSent: 'Confirmation email bhej diya gaya hai:',
    adminConsoleTitle: 'Admin Control Panel',
  },
  hi: {
    brandName: 'RAINAKSH GAMING NETWORK',
    navHome: 'होम',
    navArena: 'गेमिंग अरीना',
    navVoice3d: '3D वॉइस रूम',
    navSocial: 'सोशल हब',
    navShop: 'शॉप और म्यूज़िक',
    navSquad: 'स्क्वाड इनवाइट',
    navDaily: 'डेली स्पिन',
    navAdmin: 'एडमिन',
    btnPlayNow: 'अभी खेलें',
    squadHeadline: 'अपनी गेमिंग स्क्वाड बनाएं और साथ खेलें',
    squadSubtitle: 'दोस्तों को इनवाइट करें और बोनस XP प्राप्त करें।',
    pushNotificationTitle: 'लाइव सूचनाएं',
    emailVerified: 'सत्यापित ईमेल',
    emailNotVerified: 'खाता सत्यापित करें',
    emailOtpPrompt: 'सत्यापन लिंक भेजा गया',
    emailVerificationSent: 'सत्यापन ईमेल इस पते पर भेजा गया है:',
    adminConsoleTitle: 'एडमिन कंट्रोल पैनल',
  },
  es: {
    brandName: 'RAINAKSH GAMING NETWORK',
    navHome: 'Inicio',
    navArena: 'Arena y Torneos',
    navVoice3d: 'Sala 3D',
    navSocial: 'Social',
    navShop: 'Tienda y Música',
    navSquad: 'Escuadrón',
    navDaily: 'Giro Diario',
    navAdmin: 'Admin',
    btnPlayNow: 'Jugar Ahora',
    squadHeadline: 'Invita Jugadores a Tu Escuadrón',
    squadSubtitle: 'Gana XP cooperativo y puntos de carisma juntos.',
    pushNotificationTitle: 'Alertas en Vivo',
    emailVerified: 'Correo Verificado',
    emailNotVerified: 'Verificar Correo',
    emailOtpPrompt: 'Enlace de Verificación Enviado',
    emailVerificationSent: 'Se envió un correo de verificación a',
    adminConsoleTitle: 'Panel de Administración',
  },
  ar: {
    brandName: 'RAINAKSH GAMING NETWORK',
    navHome: 'الرئيسية',
    navArena: 'ساحة الألعاب',
    navVoice3d: 'غرفة 3D',
    navSocial: 'التواصل',
    navShop: 'المتجر والموسيقى',
    navSquad: 'دعوة الفريق',
    navDaily: 'عجلة الحظ',
    navAdmin: 'الإدارة',
    btnPlayNow: 'العب الآن',
    squadHeadline: 'ادعُ فريقك للعب معًا',
    squadSubtitle: 'احصل على نقاط خبرة إضافية مع أصدقائك.',
    pushNotificationTitle: 'التنبيهات المباشرة',
    emailVerified: 'بريد موثق',
    emailNotVerified: 'توثيق الحساب',
    emailOtpPrompt: 'تم إرسال رابط التوثيق',
    emailVerificationSent: 'تم إرسال بريد التحقق إلى',
    adminConsoleTitle: 'لوحة تحكم المسؤول',
  },
};
