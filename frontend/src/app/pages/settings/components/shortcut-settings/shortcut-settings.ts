import { Component, DOCUMENT, inject } from '@angular/core';
import { t } from '../../../../shared/i18n/translate';

interface Shortcut {
  action: string;
  // cada item é uma combinação; as teclas de uma combinação vão juntas
  keys: string[][];
}

@Component({
  selector: 'app-shortcut-settings',
  templateUrl: './shortcut-settings.html',
  styleUrl: './shortcut-settings.scss',
})
export class ShortcutSettings {
  private navigator = inject(DOCUMENT).defaultView?.navigator;

  // no Mac o Ctrl dos atalhos é o Command
  private mod = /Mac|iPhone|iPad/.test(this.navigator?.userAgent ?? '') ? '⌘' : 'Ctrl';

  // as letras são a inicial do que fazem (B de Buscar, N de Nova...);
  // quem faz cada uma funcionar é o ShortcutService
  readonly groups: { title: string; items: Shortcut[] }[] = [
    {
      title: t('Geral'),
      items: [
        { action: t('Buscar tarefas e projetos'), keys: [['B']] },
        { action: t('Nova tarefa (em Meus Projetos, novo projeto; no Marketplace, novo template)'), keys: [['N']] },
        { action: t('Abrir ou recolher o menu lateral'), keys: [['M']] },
        { action: t('Fechar janela ou painel aberto'), keys: [['Esc']] },
      ],
    },
    {
      title: t('Ir para'),
      items: [
        { action: t('Quadro'), keys: [['Q']] },
        { action: t('Meus Projetos'), keys: [['P']] },
        { action: t('Marketplace de templates'), keys: [['T']] },
        { action: t('Estatísticas'), keys: [['E']] },
        { action: t('Configurações'), keys: [['C']] },
        { action: t('Esta lista de atalhos'), keys: [['A']] },
      ],
    },
    {
      title: t('Tarefas'),
      items: [
        { action: t('Salvar ou criar a tarefa'), keys: [[this.mod, 'S'], [this.mod, 'Enter']] },
        { action: t('Sair do título sem quebrar linha'), keys: [['Enter']] },
      ],
    },
    {
      title: t('Busca'),
      items: [
        { action: t('Andar pelos resultados'), keys: [['↑'], ['↓']] },
        { action: t('Abrir o resultado escolhido'), keys: [['Enter']] },
      ],
    },
  ];
}
