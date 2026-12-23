import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withNavigationErrorHandler, withPreloading } from '@angular/router';
import { routes } from './app.routes';
import { sessionInterceptor } from './shared/interceptors/session.interceptor';
import { PreloadPages } from './shared/services/preload-pages';
import { StaleTabService } from './shared/services/stale-tab.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withPreloading(PreloadPages),
      withNavigationErrorHandler((error) => {
        inject(StaleTabService).recover(error);
      }),
    ),
    provideHttpClient(withInterceptors([sessionInterceptor])),
  ],
};