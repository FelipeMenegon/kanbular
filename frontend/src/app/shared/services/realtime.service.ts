import { DOCUMENT, Service, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import type { HubConnection } from '@microsoft/signalr';
import { Observable, Subject, filter, map } from 'rxjs';
import { API_URL } from '../config/api.config';
import { Activity } from '../models/activity';
import { BoardEvent } from '../models/board-state';
import { BoardPresence } from '../models/presence';
import { AuthService } from './auth.service';

// tudo que o servidor avisa ao vivo (BoardNotifier no backend) e o que vem junto
export interface RealtimeEvents {
  BoardChanged: BoardEvent;
  AttachmentsChanged: number; // id da task
  CommentsChanged: number; // id da task
  PresenceChanged: BoardPresence;
  ProjectsChanged: void;
  ProjectRemoved: number; // id do projeto
  InvitesChanged: void;
  CollaboratorsChanged: void;
  ActivityAdded: Activity;
}

const EVENT_NAMES: (keyof RealtimeEvents)[] = [
  'BoardChanged',
  'AttachmentsChanged',
  'CommentsChanged',
  'PresenceChanged',
  'ProjectsChanged',
  'ProjectRemoved',
  'InvitesChanged',
  'CollaboratorsChanged',
  'ActivityAdded',
];

const MAX_RETRY_MS = 15_000;

// A conexão ao vivo com a API (SignalR). Fica aberta enquanto alguém está
// logado e só RECEBE avisos: as mudanças continuam indo por HTTP.
//
// Se cair (internet, servidor reiniciando), reconecta sozinha. O que mudou
// enquanto estava fora do ar não é reenviado: por isso o "reconnected", que
// avisa os services pra buscarem de novo.
@Service()
export class RealtimeService {
  private auth = inject(AuthService);
  private router = inject(Router);
  private window = inject(DOCUMENT).defaultView;

  readonly connected = signal(false);
  readonly reconnected = new Subject<void>();

  private readonly messages = new Subject<{ name: keyof RealtimeEvents; payload: unknown }>();
  private connection: HubConnection | null = null;

  // muda a cada login e logout: um laço de conexão antigo percebe e para
  private session = 0;

  constructor() {
    effect(() => {
      const loggedIn = this.auth.loggedIn();
      untracked(() => {
        this.stop();
        if (loggedIn) this.run(++this.session);
      });
    });
  }

  on<Name extends keyof RealtimeEvents>(name: Name): Observable<RealtimeEvents[Name]> {
    return this.messages.pipe(
      filter((message) => message.name === name),
      map((message) => message.payload as RealtimeEvents[Name]),
    );
  }

  // chama um método do BoardHub
  invoke<T>(method: string, ...args: unknown[]): Promise<T> {
    if (!this.connection) return Promise.reject(new Error('Sem conexão ao vivo'));
    return this.connection.invoke<T>(method, ...args);
  }

  private stop() {
    this.session++;
    this.connected.set(false);
    this.connection?.stop();
    this.connection = null;
  }

  // conecta, espera cair, conecta de novo... até a pessoa sair da conta
  private async run(session: number) {
    let wasConnected = false;
    let attempt = 0;

    while (session === this.session) {
      if (attempt > 0) {
        await this.pause(attempt);
        if (session !== this.session) return;

        // caiu porque a sessão acabou, ou foi só a internet?
        if (!(await this.auth.stillLoggedIn())) {
          this.router.navigateByUrl('/login');
          return;
        }
        if (session !== this.session) return;
      }

      attempt++;
      let connection: HubConnection;
      let closed: Promise<void>;
      try {
        ({ connection, closed } = await this.create());
        await connection.start();
      } catch {
        continue; // a próxima volta espera um pouco e tenta de novo
      }

      // saiu da conta enquanto conectava
      if (session !== this.session) {
        connection.stop();
        return;
      }

      this.connection = connection;
      this.connected.set(true);
      if (wasConnected) this.reconnected.next();
      wasConnected = true;
      attempt = 1; // se cair agora, a primeira tentativa é quase imediata

      await closed;
      if (session !== this.session) return;
      this.connection = null;
      this.connected.set(false);
    }
  }

  private async create() {
    // import() dinâmico: a biblioteca não pesa no carregamento inicial da página
    const { HubConnectionBuilder, LogLevel } = await import('@microsoft/signalr');
    const connection = new HubConnectionBuilder()
      .withUrl(`${API_URL}/hub`)
      .configureLogging(LogLevel.None) // as quedas são esperadas e tratadas aqui
      .build();

    for (const name of EVENT_NAMES) {
      connection.on(name, (payload: unknown) => this.messages.next({ name, payload }));
    }

    const closed = new Promise<void>((resolve) => connection.onclose(() => resolve()));
    return { connection, closed };
  }

  // 1ª tentativa: até 0,3 s. Depois 1, 2, 4, 8 e 15 s. O sorteio evita que todo
  // mundo bata no servidor no mesmo instante quando ele volta. Se a internet do
  // aparelho voltar no meio da espera, tenta na hora.
  private pause(attempt: number) {
    const base = attempt === 1 ? 0 : Math.min(1000 * 2 ** (attempt - 2), MAX_RETRY_MS);
    const time = base + Math.random() * Math.max(300, base * 0.3);

    return new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.window?.removeEventListener('online', done);
        resolve();
      };
      const timer = setTimeout(done, time);
      this.window?.addEventListener('online', done);
    });
  }
}
