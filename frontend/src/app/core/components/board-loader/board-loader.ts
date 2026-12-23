import { Component } from '@angular/core';
import { t } from '../../../shared/i18n/translate';

// Tela de carregamento do quadro. As três hastes do "K" do logo se soltam,
// viram cartões que andam pelas colunas (a fazer → andamento → concluído)
// e, quando tudo termina, se juntam de novo formando o K. Só CSS.
@Component({
  selector: 'app-board-loader',
  styleUrl: './board-loader.scss',
  templateUrl: './board-loader.html',
  host: {
    role: 'status',
    'aria-live': 'polite',
    '[attr.aria-label]': 'label',
  },
})
export class BoardLoader {
  protected readonly label = t('Carregando tarefas');
}
