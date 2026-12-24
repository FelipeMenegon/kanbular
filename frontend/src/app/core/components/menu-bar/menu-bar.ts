import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { MENU_ITEMS } from '../../../shared/models/menu';
import { Project } from '../../../shared/models/project';
import { CollaborationService } from '../../../shared/services/collaboration.service';
import { MenuService } from '../../../shared/services/menu.service';
import { ProjectService } from '../../../shared/services/project.service';
import { ViewportService } from '../../../shared/services/viewport.service';
import { CollabCodeModal } from '../collab-code-modal/collab-code-modal';
import { CollaboratorsModal } from '../collaborators-modal/collaborators-modal';
import { CollabPanel } from '../collab-panel/collab-panel';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { t } from '../../../shared/i18n/translate';

// distância entre a ponta do cursor e a dica que o acompanha
const TIP_OFFSET_X = 16;
const TIP_MARGIN = 8; // folga mínima até a borda da janela

@Component({
  imports: [RouterLink, RouterLinkActive, CollabPanel, CollabCodeModal, CollaboratorsModal, TranslatePipe],
  selector: 'app-menu-bar',
  styleUrl: './menu-bar.scss',
  templateUrl: './menu-bar.html',
  host: {
    '[class.collapsed]': 'collapsed()',
  },
})
export class MenuBar {
  private window = inject(DOCUMENT).defaultView;
  readonly menu = inject(MenuService);
  private router = inject(Router);

  readonly projects = inject(ProjectService);
  readonly collab = inject(CollaborationService);

  readonly collapsed = this.menu.collapsed;
  readonly phone = inject(ViewportService).phone;

  // ---- dica que segue o cursor com o menu recolhido (só ícones) ----

  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private destroyRef = inject(DestroyRef);
  private tipEl = viewChild<ElementRef<HTMLElement>>('cursorTip');

  // mesma condição do estado recolhido no CSS + só em dispositivos com mouse
  private tipMedia = this.window?.matchMedia?.('(min-width: 769px) and (hover: hover)');

  // texto da dica: vem do atributo data-tip do item sob o cursor
  readonly tip = signal<string | null>(null);
  // separado do conteúdo: ao sumir, o texto fica enquanto a dica esmaece
  readonly tipVisible = signal(false);

  // páginas do menu, na ordem e com a visibilidade escolhidas nas configurações
  readonly items = computed(() =>
    this.menu
      .layout()
      .items.filter((item) => item.visible)
      .map((item) => MENU_ITEMS[item.id]),
  );

  // atalhos pros projetos: o aberto, os favoritos e, abaixo, o histórico dos
  // últimos abertos (o aberto continua nele). Grupo vazio ou desligado nas
  // configurações não aparece.
  readonly sections = computed(() => {
    const { showFavorites, showRecent, shortcuts } = this.menu.layout();
    const sections: { id: string; title: string; items: Project[] }[] = [];

    const open = this.projects.active();
    if (open) {
      sections.push({ id: 'open', title: t('Aberto'), items: [open] });
    }
    if (showFavorites) {
      sections.push({ id: 'favorites', title: t('Favoritos'), items: this.projects.favorites() });
    }
    if (showRecent) {
      sections.push({ id: 'recent', title: t('Recentes'), items: this.projects.recent() });
    }

    const visible = sections
      .map((section) => ({ ...section, items: section.items.slice(0, shortcuts) }))
      .filter((section) => section.items.length > 0);

    // dup = o projeto já apareceu num grupo de cima; recolhido, ele se junta àquele
    const seen = new Set<number>();
    return visible.map((section) => {
      const items = section.items.map((project) => ({
        project,
        dup: seen.has(project.id),
      }));
      section.items.forEach((project) => seen.add(project.id));

      return { ...section, items, allDup: items.every((item) => item.dup) };
    });
  });

  // em qual grupo do menu o projeto foi clicado por último (null = ainda não
  // clicaram em nenhum, ou o projeto foi aberto por outro lugar)
  private readonly clicked = signal<{ section: string; id: number } | null>(null);

  // grupo que leva o destaque do projeto aberto: o do clique, se o projeto
  // ainda está nele; senão, "Aberto". Recolhido, os repetidos se juntam no de
  // cima, então o destaque fica sempre em "Aberto" (o primeiro grupo).
  private readonly highlightedSection = computed(() => {
    const id = this.projects.active()?.id;
    const clicked = this.clicked();
    if (this.collapsed() || !clicked || clicked.id !== id) return 'open';

    const section = this.sections().find((s) => s.id === clicked.section);
    const stillThere = section?.items.some((item) => item.project.id === id);
    return stillThere ? clicked.section : 'open';
  });

  isHighlighted(section: string, id: number) {
    return section === this.highlightedSection() && id === this.projects.active()?.id;
  }

  // o projeto ativo só fica destacado quando o quadro ("/") está aberto
  readonly onBoard = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.isBoard(this.router.url)),
    ),
    { initialValue: this.isBoard(this.router.url) },
  );

  constructor() {
    // o pointermove fica fora do template: assim mexer o mouse só reposiciona
    // a dica direto no DOM, sem rodar a detecção de mudanças a cada pixel
    afterNextRender(() => {
      const el = this.host.nativeElement;
      const move = (e: PointerEvent) => this.onPointerMove(e);
      const leave = () => this.tipVisible.set(false);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
      this.destroyRef.onDestroy(() => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerleave', leave);
      });
    });

    // abriram outro projeto por fora do menu: o clique guardado não vale mais
    effect(() => {
      const id = this.projects.active()?.id;
      if (untracked(this.clicked)?.id !== id) this.clicked.set(null);
    });

    // abriu o menu (botão ou atalho M): os textos já aparecem, a dica sai
    effect(() => {
      if (!this.collapsed()) this.tipVisible.set(false);
    });
  }

  private onPointerMove(e: PointerEvent) {
    const target =
      e.pointerType === 'mouse' && this.collapsed() && this.tipMedia?.matches
        ? (e.target as Element | null)?.closest<HTMLElement>('[data-tip]')
        : null;

    if (!target) {
      this.tipVisible.set(false);
      return;
    }

    this.tip.set(target.dataset['tip'] ?? '');
    this.placeTip(e.clientX, e.clientY);
    this.tipVisible.set(true);
  }

  // à direita do cursor, centralizada na altura dele, sem sair da janela
  private placeTip(x: number, y: number) {
    const el = this.tipEl()?.nativeElement;
    if (!el) return;

    const half = el.offsetHeight / 2;
    const maxY = (this.window?.innerHeight ?? Infinity) - half - TIP_MARGIN;
    const top = Math.max(half + TIP_MARGIN, Math.min(y, maxY));

    el.style.transform = `translate3d(${x + TIP_OFFSET_X}px, ${top}px, 0) translateY(-50%)`;
  }

  open(id: number, section: string) {
    this.clicked.set({ section, id });
    this.projects.setActive(id);
    this.router.navigateByUrl('/');
  }

  private isBoard(url: string) {
    return url.split(/[?#]/)[0] === '/';
  }

  // os itens são <li> com routerLink, que só reage a clique; Enter navega pelo teclado
  goTo(url: string) {
    this.router.navigateByUrl(url);
  }

  // o atalho M (ShortcutService) chama o mesmo menu.toggle()
  toggle() {
    this.menu.toggle();
  }
}
