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

  // as letras são a inicial do que fazem (B de Buscar, N de Nova...);
  // quem faz cada uma funcionar é o ShortcutService
  readonly groups: { title: string; icon: string; items: Shortcut[] }[] = [
    {
      title: 'Geral',
      icon: 'explore',
      items: [
        { action: 'Buscar tarefas e projetos', keys: [['B']] },
        { action: 'Nova tarefa (em Meus Projetos, novo projeto)', keys: [['N']] },
        { action: 'Abrir ou recolher o menu lateral', keys: [['M']] },
        { action: 'Fechar janela ou painel aberto', keys: [['Esc']] },
      ],
    },
    {
      title: 'Ir para',
      icon: 'signpost',
      items: [
        { action: 'Quadro', keys: [['Q']] },
        { action: 'Meus Projetos', keys: [['P']] },
        { action: 'Estatísticas', keys: [['E']] },
        { action: 'Configurações', keys: [['C']] },
        { action: 'Esta lista de atalhos', keys: [['A']] },
      ],
    },
    {
      title: 'Tarefas',
      icon: 'task_alt',
      items: [
        { action: 'Salvar ou criar a tarefa', keys: [[this.mod, 'S'], [this.mod, 'Enter']] },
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
