import { Component, computed, inject } from '@angular/core';
import { ACTIVITY_TYPES, ActivityType } from '../../../../shared/models/activity';
import { SettingsDraft } from '../../settings-draft';
import { t } from '../../../../shared/i18n/translate';

const TYPES: Record<ActivityType, { label: string; hint: string; icon: string }> = {
  created: { label: t('Tarefas criadas'), hint: t('Alguém criou uma tarefa num quadro seu.'), icon: 'add' },
  moved: {
    label: t('Tarefas movidas'),
    hint: t('Uma tarefa mudou de coluna, como de "A Fazer" pra "Em Andamento".'),
    icon: 'arrow_forward',
  },
  edited: { label: t('Edições'), hint: t('Mudaram o texto, as etiquetas ou a checklist.'), icon: 'edit' },
  priority: { label: t('Prioridade'), hint: t('A prioridade de uma tarefa mudou.'), icon: 'flag' },
  attached: { label: t('Anexos'), hint: t('Anexaram um arquivo.'), icon: 'attach_file' },
  assigned: { label: t('Responsável'), hint: t('Uma tarefa foi passada para alguém.'), icon: 'person_add' },
  commented: { label: t('Comentários'), hint: t('Alguém comentou numa tarefa.'), icon: 'chat_bubble' },
  deleted: { label: t('Tarefas excluídas'), hint: t('Alguém excluiu uma tarefa.'), icon: 'delete' },
};

@Component({
  selector: 'app-notification-settings',
  templateUrl: './notification-settings.html',
  styleUrl: './notification-settings.scss',
})
export class NotificationSettings {
  readonly draft = inject(SettingsDraft);

  readonly types = ACTIVITY_TYPES.map((type) => ({ type, ...TYPES[type] }));

  readonly activeCount = computed(
    () => ACTIVITY_TYPES.length - this.draft.notifications().muted.length,
  );

  setEnabled(enabled: boolean) {
    this.draft.notifications.update((n) => ({ ...n, enabled }));
  }

  setType(type: ActivityType, on: boolean) {
    this.draft.notifications.update((n) => {
      const muted = new Set(n.muted);
      if (on) muted.delete(type);
      else muted.add(type);
      return { ...n, muted: ACTIVITY_TYPES.filter((t) => muted.has(t)) };
    });
  }

  setAll(on: boolean) {
    this.draft.notifications.update((n) => ({ ...n, muted: on ? [] : [...ACTIVITY_TYPES] }));
  }
}
