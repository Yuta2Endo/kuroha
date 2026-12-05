export const locales = ['en', 'ru'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';
export const localeCookieName = 'kuroha_locale';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (locales as readonly string[]).includes(value);
}

type Dict = Record<string, string>;

const en = {
  'nav.discover': 'Discover',
  'nav.wikis': 'Wikis',
  'nav.community': 'Community',
  'nav.search': 'Search KUROHA',
  'nav.signIn': 'Sign in',
  'nav.signOut': 'Sign out',
  'nav.account': 'Account',
  'nav.createWiki': 'Create a Wiki',
  'nav.help': 'Help center',
  'nav.feedback': 'Beta feedback',
  'nav.about': 'About KUROHA',
  'nav.privacy': 'Privacy',
  'nav.terms': 'Terms',
  'nav.language': 'Language',
  'footer.product': 'Product',
  'footer.help': 'Help',
  'footer.legal': 'Legal',
  'footer.tagline': 'A network of independent, community-maintained wikis for knowledge that deserves a home.',
  'footer.note': 'KUROHA beta · Accounts, publishing, and moderation are in controlled testing.',
  'footer.rights': 'All rights reserved.',
  'theme.switchToLight': 'Switch to light theme',
  'theme.switchToDark': 'Switch to dark theme',
  'home.eyebrow': 'The knowledge network',
  'home.title': 'Knowledge Without Boundaries.',
  'home.description': 'A network of independent, community-maintained wikis for knowledge that deserves a home.',
  'home.searchPlaceholder': 'Search for a wiki, a topic, or a page',
  'home.searchLabel': 'Search KUROHA',
  'home.searchButton': 'Search',
  'home.browse': 'Browse wikis',
  'home.create': 'Start a wiki',
  'auth.signIn': 'Sign in',
  'auth.createAccount': 'Create an account',
  'auth.forgotPassword': 'Forgot password?',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.name': 'Name',
  'auth.useDifferentAccount': 'Use a different account',
  'auth.passkey': 'Sign in with a passkey',
  'auth.sso': 'Continue with single sign-on',
  'auth.verified': 'Your email address is verified. You can sign in now.',
  'auth.twoFactorPrompt': 'Enter the six-digit code from your authenticator app, or a backup code.',
  'auth.authCode': 'Authentication code',
  'auth.authCodeHint': 'Six-digit TOTP code or a backup code.',
  'auth.verifyAndSignIn': 'Verify and sign in',
} as const satisfies Dict;

const ru: Dict = {
  'nav.discover': 'Обзор',
  'nav.wikis': 'Вики',
  'nav.community': 'Сообщество',
  'nav.search': 'Поиск по KUROHA',
  'nav.signIn': 'Войти',
  'nav.signOut': 'Выйти',
  'nav.account': 'Аккаунт',
  'nav.createWiki': 'Создать вики',
  'nav.help': 'Центр помощи',
  'nav.feedback': 'Обратная связь (бета)',
  'nav.about': 'О KUROHA',
  'nav.privacy': 'Конфиденциальность',
  'nav.terms': 'Условия',
  'nav.language': 'Язык',
  'footer.product': 'Продукт',
  'footer.help': 'Помощь',
  'footer.legal': 'Правовая информация',
  'footer.tagline': 'Сеть независимых вики, которые поддерживаются сообществом и дают знаниям дом.',
  'footer.note': 'KUROHA beta · Аккаунты, публикации и модерация проходят контролируемое тестирование.',
  'footer.rights': 'Все права защищены.',
  'theme.switchToLight': 'Переключить на светлую тему',
  'theme.switchToDark': 'Переключить на тёмную тему',
  'home.eyebrow': 'Сеть знаний',
  'home.title': 'Знания без границ.',
  'home.description': 'Сеть независимых вики, которые поддерживаются сообществом и дают знаниям дом.',
  'home.searchPlaceholder': 'Найдите вики, тему или страницу',
  'home.searchLabel': 'Поиск по KUROHA',
  'home.searchButton': 'Найти',
  'home.browse': 'Смотреть вики',
  'home.create': 'Создать вики',
  'auth.signIn': 'Вход',
  'auth.createAccount': 'Создать аккаунт',
  'auth.forgotPassword': 'Забыли пароль?',
  'auth.email': 'Email',
  'auth.password': 'Пароль',
  'auth.name': 'Имя',
  'auth.useDifferentAccount': 'Использовать другой аккаунт',
  'auth.passkey': 'Войти с passkey',
  'auth.sso': 'Продолжить через SSO',
  'auth.verified': 'Ваш email подтверждён. Теперь можно войти.',
  'auth.twoFactorPrompt': 'Введите шестизначный код из приложения-аутентификатора или резервный код.',
  'auth.authCode': 'Код подтверждения',
  'auth.authCodeHint': 'Шестизначный TOTP-код или резервный код.',
  'auth.verifyAndSignIn': 'Подтвердить и войти',
};

export const messages: Record<Locale, Dict> = { en, ru };

export function t(locale: Locale, key: keyof typeof en): string {
  return messages[locale][key] ?? en[key] ?? key;
}
