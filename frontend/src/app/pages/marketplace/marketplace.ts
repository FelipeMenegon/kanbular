import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { FilterSelect } from '../../shared/components/filter-select/filter-select';
import {
  TEMPLATE_CATEGORIES,
  TEMPLATE_SORTS,
  TemplateCard,
  TemplateCategory,
  TemplateFilters,
  TemplateSort,
} from '../../shared/models/template';
import { TemplateService } from '../../shared/services/template.service';
import { TemplateCardComponent } from './components/template-card/template-card';

const SEARCH_DELAY = 300;

// os filtros ficam no endereço: voltar de um template mantém a busca, e dá pra
// mandar o link dela pra alguém. Valor desconhecido cai no padrão.
function filtersOf(params: ParamMap): TemplateFilters {
  const category = params.get('category');
  const sort = params.get('sort');
  return {
    search: params.get('search') ?? '',
    category: TEMPLATE_CATEGORIES.find((c) => c.value === category)?.value ?? '',
    sort: TEMPLATE_SORTS.find((s) => s.value === sort)?.value ?? 'popular',
    mine: params.get('mine') === 'true',
  };
}

// O Marketplace: os templates do Kanbular e os que a comunidade publicou
@Component({
  selector: 'app-marketplace',
  imports: [FilterSelect, RouterLink, TemplateCardComponent],
  templateUrl: './marketplace.html',
  styleUrl: './marketplace.scss',
})
export class Marketplace {
  private templates = inject(TemplateService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  protected readonly categories = TEMPLATE_CATEGORIES;
  protected readonly sorts = TEMPLATE_SORTS;

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  protected readonly filters = computed(() => filtersOf(this.params()), {
    // sem isso, um parâmetro qualquer no endereço buscaria tudo de novo
    equal: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  });
  protected readonly filtering = computed(() => {
    const { search, category, mine } = this.filters();
    return !!(search || category || mine);
  });

  protected readonly items = signal<TemplateCard[]>([]);
  protected readonly total = signal(0);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');

  private page = 0;
  private request = 0;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      this.filters();
      untracked(() => this.load(0));
    });
  }

  // page 0 troca a lista; as seguintes ("Ver mais") entram no fim
  protected async load(page: number) {
    const request = ++this.request;
    this.state.set('loading');
    try {
      const { items, total } = await this.templates.list(this.filters(), page);
      if (request !== this.request) return; // já pediram outra coisa depois

      // alguém publicou entre uma página e outra: um card já mostrado pode voltar
      const shown = new Set(page ? this.items().map((t) => t.id) : []);
      this.items.update((list) => [
        ...(page ? list : []),
        ...items.filter((t) => !shown.has(t.id)),
      ]);
      this.page = page;
      this.total.set(total);
      this.state.set('ready');
    } catch {
      if (request !== this.request) return;
      if (!page) this.items.set([]);
      this.state.set('error');
    }
  }

  protected loadMore() {
    this.load(this.page + 1);
  }

  // depois de um erro no "Ver mais", continua de onde parou
  protected retry() {
    this.load(this.items().length ? this.page + 1 : 0);
  }

  protected toggleLike(template: TemplateCard) {
    this.templates.toggleLike(template, (change) =>
      this.items.update((list) => list.map((t) => (t.id === template.id ? change(t) : t))),
    );
  }

  // espera a pessoa parar de digitar
  protected search(text: string) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.setFilters({ search: text.trim() }), SEARCH_DELAY);
  }

  protected setCategory(category: TemplateCategory | '') {
    this.setFilters({ category });
  }

  protected setSort(sort: TemplateSort) {
    this.setFilters({ sort });
  }

  protected setMine(mine: boolean) {
    this.setFilters({ mine });
  }

  protected clearFilters() {
    this.setFilters({ search: '', category: '', mine: false });
  }

  private setFilters(change: Partial<TemplateFilters>) {
    const { search, category, sort, mine } = { ...this.filters(), ...change };
    this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true, // o "voltar" sai da página, não desfaz filtro por filtro
      queryParams: {
        search: search || null,
        category: category || null,
        sort: sort === 'popular' ? null : sort,
        mine: mine || null,
      },
    });
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
  }
}
