import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AccountSettings } from './components/account-settings/account-settings';
import { AppearanceSettings } from './components/appearance-settings/appearance-settings';
import { CollaboratorSettings } from './components/collaborator-settings/collaborator-settings';
import { ManageAccountSettings } from './components/manage-account-settings/manage-account-settings';
import { MenuSettings } from './components/menu-settings/menu-settings';
import { NotificationSettings } from './components/notification-settings/notification-settings';
import { ShortcutSettings } from './components/shortcut-settings/shortcut-settings';
import { SettingsDraft, SettingsSection } from './settings-draft';

interface SectionLink {
  id: SettingsSection;
  label: string;
  icon: string;
  description: string;
}

const SECTIONS: SectionLink[] = [
  {
    id: 'account',
    label: 'Perfil',
    icon: 'person',
    description: 'Sua foto, a cor do avatar e as suas preferências',
  },
  {
    id: 'collaborators',
    label: 'Colaboradores',
    icon: 'group',
    description: 'Quem colabora com você e os pedidos esperando resposta',
  },
  {
    id: 'appearance',
    label: 'Aparência',
    icon: 'palette',
    description: 'Tema claro ou escuro, cor de destaque e animações',
  },
  {
    id: 'menu',
    label: 'Menu lateral',
    icon: 'side_navigation',
    description: 'Ordem dos itens e atalhos de projetos',
  },
  {
    id: 'manage',
    label: 'Gerenciar conta',
    icon: 'manage_accounts',
    description: 'Seus dados, e-mail, senha, cookies e onde você está conectado',
  },
  {
    id: 'notifications',
    label: 'Notificações',
    icon: 'notifications',
    description: 'O que te avisar sobre os quadros',
  },
  {
    id: 'shortcuts',
    label: 'Atalhos',
    icon: 'keyboard',
    description: 'Teclas pra fazer tudo mais rápido',
  },
];

@Component({
  selector: 'app-settings',
  imports: [
    RouterLink,
    AccountSettings,
    CollaboratorSettings,
    ManageAccountSettings,
    AppearanceSettings,
    MenuSettings,
    NotificationSettings,
    ShortcutSettings,
  ],
  providers: [SettingsDraft],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
  host: {
    '(window:beforeunload)': 'onBeforeUnload($event)',
  },
})
export class Settings {
  readonly draft = inject(SettingsDraft);
  private route = inject(ActivatedRoute);

  readonly sections = SECTIONS;

  private param = toSignal(this.route.paramMap.pipe(map((params) => params.get('section'))), {
    initialValue: this.route.snapshot.paramMap.get('section'),
  });

  // seção da URL (/settings/:section); desconhecida cai em "Conta"
  readonly section = computed<SettingsSection>(
    () => SECTIONS.find((s) => s.id === this.param())?.id ?? 'account',
  );

  readonly current = computed(() => SECTIONS.find((s) => s.id === this.section())!);

  readonly changedCount = computed(() => this.draft.changed().size);

  constructor() {
    // salvou, descartou ou desfez na mão: a barra some e volta ao normal
    effect(() => {
      if (!this.draft.dirty()) this.draft.nudge.set(0);
    });
  }

  // usado pelo guard da rota: sair com alteração pendente chacoalha a barra
  canLeave() {
    if (!this.draft.dirty()) return true;
    this.draft.nudge.update((n) => n + 1);
    return false;
  }

  save(button: HTMLElement) {
    this.draft.save(button);
  }

  // fechar/recarregar a aba com alteração pendente: o navegador pergunta
  onBeforeUnload(event: BeforeUnloadEvent) {
    if (this.draft.dirty()) event.preventDefault();
  }
}
