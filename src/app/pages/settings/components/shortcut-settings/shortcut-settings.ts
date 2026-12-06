import { Component, DOCUMENT, inject } from '@angular/core';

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

  readonly groups: { title: string; icon: string; items: Shortcut[] }[] = [
    {
      title: 'Geral',
      icon: 'explore',
      items: [
        { action: 'Buscar tarefas e projetos', keys: [[this.mod, 'K'], ['/']] },
        { action: 'Abrir ou recolher o menu lateral', keys: [['[']] },
        { action: 'Fechar janela ou painel aberto', keys: [['Esc']] },
      ],
    },
    {
      title: 'Tarefas',
      icon: 'task_alt',
      items: [
        { action: 'Salvar a tarefa aberta', keys: [[this.mod, 'Enter']] },
        { action: 'Sair do título sem quebrar linha', keys: [['Enter']] },
      ],
    },
    {
      title: 'Busca',
      icon: 'search',
      items: [
        { action: 'Andar pelos resultados', keys: [['↑'], ['↓']] },
        { action: 'Abrir o resultado escolhido', keys: [['Enter']] },
      ],
    },
  ];
}
