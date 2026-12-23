import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { ACTIVITY_TYPES, ActivityType } from '../../shared/models/activity';
import { DEFAULT_MENU_LAYOUT, MenuLayout, normalizeMenuLayout } from '../../shared/models/menu';
import { Account, AccountService } from '../../shared/services/account.service';
import { LanguageService } from '../../shared/services/language.service';
import { MenuService } from '../../shared/services/menu.service';
import { NotificationService } from '../../shared/services/notification.service';
import {
  ACCENT_COLORS,
  AccentColor,
  Theme,
  ThemePreference,
  ThemeService,
} from '../../shared/services/theme.service';
import { KnownAccountsService } from '../../shared/services/known-accounts.service';
import { ToastService } from '../../shared/services/toast.service';
import { LANGUAGES, LanguagePreference } from '../../shared/i18n/language';
import { t } from '../../shared/i18n/translate';

export type SettingsSection =
  | 'account'
  | 'manage'
  | 'appearance'
  | 'menu'
  | 'notifications'
  | 'shortcuts';

// cookies e armazenamento (Gerenciar conta): o que é opcional
export interface PrivacyDraft {
  rememberAccounts: boolean;
}

// limites iguais aos da API (AuthRules.cs)
export const PROFILE_LIMITS = { name: 80, displayName: 40, pronouns: 30, role: 80 };

export interface AppearanceDraft {
  theme: ThemePreference;
  accent: AccentColor;
  reducedMotion: boolean;
  language: LanguagePreference;
}

export interface MenuDraft {
  collapsed: boolean;
  layout: MenuLayout;
}

export interface NotificationDraft {
  enabled: boolean;
  muted: ActivityType[]; // na ordem de ACTIVITY_TYPES, pra comparar fácil
}

// formato do arquivo de "Exportar configurações"
interface SettingsFile {
  app: 'kanbular';
  version: 1;
  appearance: AppearanceDraft;
  menu: MenuDraft;
  notifications: NotificationDraft;
}


const DEFAULT_APPEARANCE: AppearanceDraft = {
  theme: 'system',
  accent: 'purple',
  reducedMotion: false,
  language: 'system',
};

// O que a pessoa mexe na página fica aqui como rascunho, e só vai pros
// services ao salvar. Assim a prévia mostra "como vai ficar" antes de aplicar.
//
// Cada rascunho é um linkedSignal do valor salvo: se o valor salvo mudar por
// fora (ex.: botão de tema do header), o rascunho daquela parte acompanha.
//
// Fornecido pela página Configurações, então os rascunhos vivem enquanto ela
// está aberta e são compartilhados entre as abas.
@Injectable()
export class SettingsDraft {
  private themeService = inject(ThemeService);
  private languageService = inject(LanguageService);
  private menuService = inject(MenuService);
  private notificationService = inject(NotificationService);
  private accountService = inject(AccountService);
  private toast = inject(ToastService);
  private knownAccounts = inject(KnownAccountsService);

  private savedPrivacy = computed<PrivacyDraft>(() => ({
    rememberAccounts: this.knownAccounts.remember(),
  }));

  private savedAppearance = computed<AppearanceDraft>(() => ({
    theme: this.themeService.preference(),
    accent: this.themeService.accent(),
    reducedMotion: this.themeService.reducedMotion(),
    language: this.languageService.preference(),
  }));

  private savedMenu = computed<MenuDraft>(() => ({
    collapsed: this.menuService.collapsed(),
    layout: this.menuService.layout(),
  }));

  private savedNotifications = computed<NotificationDraft>(() => ({
    enabled: this.notificationService.enabled(),
    muted: ACTIVITY_TYPES.filter((t) => this.notificationService.mutedTypes().has(t)),
  }));

  readonly account = linkedSignal<Account>(() => this.accountService.account());
  readonly privacy = linkedSignal<PrivacyDraft>(() => this.savedPrivacy());
  readonly appearance = linkedSignal<AppearanceDraft, AppearanceDraft>({
    source: this.savedAppearance,
    computation: keepEdits,
  });
  readonly menu = linkedSignal<MenuDraft, MenuDraft>({
    source: this.savedMenu,
    computation: keepEdits,
  });
  readonly notifications = linkedSignal<NotificationDraft, NotificationDraft>({
    source: this.savedNotifications,
    computation: keepEdits,
  });

  // tema que a prévia mostra: "sistema" vira o tema atual do sistema
  readonly previewTheme = computed<Theme>(() => {
    const theme = this.appearance().theme;
    return theme === 'system' ? this.themeService.systemTheme() : theme;
  });

  // abas com alteração não salva
  readonly changed = computed(() => {
    const sections = new Set<SettingsSection>();
    // o perfil aparece em duas abas: foto e cor em Perfil, os dados em Gerenciar conta
    const draft = this.account();
    const saved = this.accountService.account();
    if (draft.photo !== saved.photo || draft.color !== saved.color) sections.add('account');
    if (
      draft.name !== saved.name ||
      draft.displayName !== saved.displayName ||
      draft.pronouns !== saved.pronouns ||
      draft.role !== saved.role ||
      !same(this.privacy(), this.savedPrivacy())
    ) {
      sections.add('manage');
    }
    if (!same(this.appearance(), this.savedAppearance())) sections.add('appearance');
    if (!same(this.menu(), this.savedMenu())) sections.add('menu');
    if (!same(this.notifications(), this.savedNotifications())) sections.add('notifications');
    return sections;
  });

  readonly dirty = computed(() => this.changed().size > 0);

  readonly accountErrors = computed(() => {
    const account = this.account();
    const tooLong = (value: string, max: number) =>
      value.trim().length > max ? t('Use no máximo {max} caracteres.', { max }) : null;

    return {
      // o nome é salvo na API, que exige um nome
      name: !account.name.trim()
        ? t('Como podemos te chamar?')
        : tooLong(account.name, PROFILE_LIMITS.name),
      displayName: tooLong(account.displayName, PROFILE_LIMITS.displayName),
      pronouns: tooLong(account.pronouns, PROFILE_LIMITS.pronouns),
      role: tooLong(account.role, PROFILE_LIMITS.role),
    };
  });

  readonly valid = computed(() => Object.values(this.accountErrors()).every((e) => !e));

  // quando a pessoa tenta sair com alterações pendentes, a barra de salvar
  // chacoalha; o número muda a cada tentativa pra animação rodar de novo
  readonly nudge = signal(0);

  // origin: botão "Salvar", de onde nasce a bolha da troca de tema
  save(origin?: Element | null) {
    if (!this.valid()) {
      this.toast.error(t('Corrija os campos destacados em Gerenciar conta antes de salvar.'));
      return false;
    }

    const changed = this.changed();
    const appearance = this.appearance();
    const menu = this.menu();
    const notifications = this.notifications();
    const privacy = this.privacy();

    const accountSaved = same(this.account(), this.accountService.account())
      ? Promise.resolve(true)
      : this.accountService.save(this.account());

    if (privacy.rememberAccounts !== this.knownAccounts.remember()) {
      this.knownAccounts.setRemember(privacy.rememberAccounts);
    }

    if (changed.has('menu')) {
      this.menuService.setLayout(menu.layout);
      if (menu.collapsed !== this.menuService.collapsed()) {
        this.menuService.setCollapsed(menu.collapsed);
      }
    }

    if (changed.has('notifications')) {
      this.notificationService.setEnabled(notifications.enabled);
      this.notificationService.setMutedTypes(notifications.muted);
    }

    if (changed.has('appearance')) {
      this.themeService.setAccent(appearance.accent);
      this.themeService.setReducedMotion(appearance.reducedMotion);
      // por último: a bolha "fotografa" a tela já com a cor nova
      if (appearance.theme !== this.themeService.preference()) {
        this.themeService.setPreference(appearance.theme, origin);
      }
    }

    // o perfil pode ser recusado (ex.: palavrão no nome): só comemora depois da
    // resposta. O idioma também espera: ele recarrega a página, e o que a pessoa
    // escreveu no perfil se perderia
    accountSaved.then((saved) => {
      if (!saved) return;
      const reloading =
        appearance.language !== this.languageService.preference() &&
        this.languageService.setPreference(appearance.language);
      if (!reloading) this.toast.success(t('Configurações salvas.'));
    });
    return true;
  }

  discard() {
    this.account.set(this.accountService.account());
    this.privacy.set(this.savedPrivacy());
    this.appearance.set(this.savedAppearance());
    this.menu.set(this.savedMenu());
    this.notifications.set(this.savedNotifications());
  }

  // volta aparência, menu e notificações ao padrão (como rascunho: dá pra
  // descartar). A conta fica como está.
  restoreDefaults() {
    this.appearance.set(DEFAULT_APPEARANCE);
    this.menu.set({ collapsed: false, layout: DEFAULT_MENU_LAYOUT });
    this.notifications.set({ enabled: false, muted: [] });
  }

  exportFile(): string {
    const file: SettingsFile = {
      app: 'kanbular',
      version: 1,
      appearance: this.appearance(),
      menu: this.menu(),
      notifications: this.notifications(),
    };
    return JSON.stringify(file, null, 2);
  }

  // carrega um arquivo exportado como rascunho; false se não for válido
  importFile(text: string): boolean {
    let raw: Partial<SettingsFile>;
    try {
      raw = JSON.parse(text);
    } catch {
      return false;
    }
    if (!raw || raw.app !== 'kanbular') return false;

    const appearance = raw.appearance;
    if (appearance) {
      const themes: ThemePreference[] = ['light', 'dark', 'system'];
      this.appearance.set({
        theme: themes.find((t) => t === appearance.theme) ?? DEFAULT_APPEARANCE.theme,
        accent: ACCENT_COLORS.find((c) => c === appearance.accent) ?? DEFAULT_APPEARANCE.accent,
        reducedMotion: appearance.reducedMotion === true,
        language: LANGUAGES.find((l) => l === appearance.language) ?? DEFAULT_APPEARANCE.language,
      });
    }

    if (raw.menu) {
      this.menu.set({
        collapsed: raw.menu.collapsed === true,
        layout: normalizeMenuLayout(raw.menu.layout),
      });
    }

    const notifications = raw.notifications;
    if (notifications) {
      const muted = Array.isArray(notifications.muted) ? notifications.muted : [];
      this.notifications.set({
        enabled: notifications.enabled === true,
        muted: ACTIVITY_TYPES.filter((t) => muted.includes(t)),
      });
    }

    return true;
  }
}

// os rascunhos são objetos simples (sem datas nem funções), então comparar o
// JSON basta
function same(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// Quando o valor salvo muda por fora (tecla "[", botão de tema do header,
// switch do sino), só os campos que mudaram acompanham; o resto do rascunho
// (ex.: a ordem do menu que a pessoa estava mexendo) continua.
function keepEdits<T extends object>(saved: T, previous?: { source: T; value: T }): T {
  if (!previous) return saved;

  const draft = { ...previous.value };
  for (const key of Object.keys(saved) as (keyof T)[]) {
    if (!same(saved[key], previous.source[key])) draft[key] = saved[key];
  }
  return draft;
}
