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
});
