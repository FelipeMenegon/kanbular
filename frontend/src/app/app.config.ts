import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withNavigationErrorHandler } from '@angular/router';
import { routes } from './app.routes';
import { sessionInterceptor } from './shared/interceptors/session.interceptor';
import { StaleTabService } from './shared/services/stale-tab.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withNavigationErrorHandler((error) => {
        inject(StaleTabService).recover(error);
      }),
    ),
    provideHttpClient(withInterceptors([sessionInterceptor])),
  ],
};