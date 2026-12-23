import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PANEL_API } from '../../shared/config/api.config';
import { sessionInterceptor } from '../../shared/interceptors/session.interceptor';
import { Panel } from './panel';
import { panelGuard } from './panel.guard';

@Component({ template: 'site' })
class Site {}

const PATH = 'endereco-de-teste-1';

async function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: '', component: Site },
        { path: 'login', component: Site },
        { path: ':panel', component: Panel, canMatch: [panelGuard] },
        { path: '**', redirectTo: '' },
      ]),
      provideHttpClient(withInterceptors([sessionInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const harness = await RouterTestingHarness.create('/');
  return { http, harness, router: TestBed.inject(Router) };
}

describe('Panel', () => {
  it('sends short addresses back to the site without even asking the API', async () => {
    const { http, harness, router } = await setup();

    await harness.navigateByUrl('/admin');

    expect(router.url).toBe('/');
    http.expectNone(PANEL_API);
  });

  it('sends a wrong address back to the site', async () => {
    const { http, harness, router } = await setup();

    const navigation = harness.navigateByUrl(`/${PATH}`);
    (await vi.waitFor(() => http.expectOne(PANEL_API))).flush(null, {
      status: 404,
      statusText: 'Not Found',
    });
    await navigation;

    expect(router.url).toBe('/');
  });

  it('asks for the password on the right address and stays there when it is wrong', async () => {
    const { http, harness, router } = await setup();

    const navigation = harness.navigateByUrl(`/${PATH}`);
    (await vi.waitFor(() => http.expectOne(PANEL_API))).flush({ signedIn: false });
    await navigation;
    harness.detectChanges();

    const el = harness.routeNativeElement!;
    el.querySelector<HTMLInputElement>('#panel-password')!.value = 'errada';
    el.querySelector<HTMLButtonElement>('button')!.click();
    const login = http.expectOne(`${PANEL_API}/login`);
    expect(login.request.headers.get('X-Panel')).toBe(PATH);
    login.flush(null, { status: 401, statusText: 'Unauthorized' });
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(router.url).toBe(`/${PATH}`);
    expect(el.querySelector('[role=alert]')!.textContent).toContain('Senha incorreta.');
  });

  it('removes the photo of an account, and only of who has one', async () => {
    HTMLDialogElement.prototype.showModal ??= () => undefined;
    const { http, harness } = await setup();
    const navigation = harness.navigateByUrl(`/${PATH}`);
    (await vi.waitFor(() => http.expectOne(PANEL_API))).flush({ signedIn: true });
    await navigation;
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await harness.fixture.whenStable();
    };
    const person = (id: number, photo: string | null) => ({
      id, name: `Pessoa ${id}`, email: `p${id}@example.com`, avatar: { initials: 'P', color: 'teal', photo },
      createdAt: '2026-12-23T10:00:00Z', lastSeenAt: null, blocked: false, hasPassword: true,
      projects: 1, sessions: 0, isOwner: false,
    });
    const users = await vi.waitFor(() => http.expectOne((r) => r.url === `${PANEL_API}/users`));
    users.flush({ items: [person(2, '/api/photos/x'), person(3, null)], total: 2 });
    await settle();

    const el = harness.routeNativeElement!;
    const button = (id: number) =>
      el.querySelector<HTMLButtonElement>(`[aria-label="Remover a foto de Pessoa ${id}"]`)!;
    expect(button(3).disabled).toBe(true);
    button(2).click();
    await settle();
    el.querySelector('app-dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }));

    expect(http.expectOne(`${PANEL_API}/users/2/photo`).request.method).toBe('DELETE');
  });

  it('lists the reports and deletes what was reported', async () => {
    HTMLDialogElement.prototype.showModal ??= () => undefined;
    const { http, harness } = await setup();
    const navigation = harness.navigateByUrl(`/${PATH}`);
    (await vi.waitFor(() => http.expectOne(PANEL_API))).flush({ signedIn: true });
    await navigation;
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await harness.fixture.whenStable();
    };
    const answer = async (method: string, path: string, body: object | null) => {
      http
        .match((r) => r.method === method && r.url === PANEL_API + path)
        .forEach((request) => request.flush(body));
      await settle();
    };
    const el = harness.routeNativeElement!;
    const summary = { users: 1, newUsers: 0, activeUsers: 1, blockedUsers: 0, projects: 1, tasks: 0, reports: 2 };
    await answer('GET', '/summary', summary);
    expect(el.querySelector('.waiting')!.textContent).toBe('2');

    [...el.querySelectorAll<HTMLButtonElement>('.ui-segmented button')]
      .find((b) => b.textContent!.includes('Denúncias'))!
      .click();
    await settle();
    const report = {
      id: 4, createdAt: '2026-12-23T10:00:00Z', reason: 'other', details: 'É golpe', reporter: 'Ana',
      templateId: 7, templateTitle: 'Rotina', templateSummary: 'Resumo', commentId: 9, comment: 'Clique aqui',
      author: 'Bia', authorEmail: 'bia@example.com',
    };
    await answer('GET', '/reports', { items: [report], total: 1 });
    const row = el.querySelector('app-panel-reports .row')!;
    for (const text of ['Outro motivo', 'É golpe', 'Clique aqui', 'bia@example.com', 'Por Ana', 'Rotina'])
      expect(row.textContent).toContain(text);

    row.querySelector<HTMLButtonElement>('.danger')!.click();
    await settle();
    el.querySelector('app-dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
    http.expectOne(`${PANEL_API}/comments/9`).flush(null);
    await settle();
    await answer('GET', '/reports', { items: [], total: 0 });
    expect(el.querySelector('app-panel-reports')!.textContent).toContain('Nenhuma denúncia esperando.');
  });
});
