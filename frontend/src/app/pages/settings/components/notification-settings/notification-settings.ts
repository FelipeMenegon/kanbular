import { Component, computed, inject } from '@angular/core';
import { ACTIVITY_TYPES, ActivityType } from '../../../../shared/models/activity';
import { SettingsDraft } from '../../settings-draft';

const TYPES: Record<ActivityType, { label: string; hint: string; icon: string }> = {
  created: { label: 'Tarefas criadas', hint: 'Alguém criou uma tarefa num quadro seu.', icon: 'add' },
  moved: {
    label: 'Tarefas movidas',
    hint: 'Uma tarefa mudou de coluna, como de "A Fazer" pra "Em Andamento".',
    icon: 'arrow_forward',
  },
  edited: { label: 'Edições', hint: 'Mudaram o texto, as etiquetas ou a checklist.', icon: 'edit' },
  priority: { label: 'Prioridade', hint: 'A prioridade de uma tarefa mudou.', icon: 'flag' },
  attached: { label: 'Anexos', hint: 'Anexaram um arquivo.', icon: 'attach_file' },
  assigned: { label: 'Responsável', hint: 'Uma tarefa foi passada para alguém.', icon: 'person_add' },
  commented: { label: 'Comentários', hint: 'Alguém comentou numa tarefa.', icon: 'chat_bubble' },
  deleted: { label: 'Tarefas excluídas', hint: 'Alguém excluiu uma tarefa.', icon: 'delete' },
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
