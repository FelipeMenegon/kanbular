import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AccountService } from './account.service';
import { AuthService } from './auth.service';
import { KnownAccountsService } from './known-accounts.service';

const ACCOUNTS_KEY = 'kanbular-known-accounts';
const REMEMBER_KEY = 'kanbular-remember-accounts';
const LEGACY_CONSENT_KEY = 'kanbular-cookie-consent';

const ANA = {
  id: 7,
  name: 'Ana',
  displayName: '',
  email: 'ana@example.com',
  color: 'purple',
  photo: null,
};

function create() {
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: { user: signal(ANA) } },
      { provide: AccountService, useValue: { account: signal(ANA) } },
    ],
  });
  const service = TestBed.inject(KnownAccountsService);
  TestBed.tick();
  return service;
}

describe('KnownAccountsService', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('stores nothing until the person turns it on', () => {
    const service = create();

    expect(service.remember()).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it('stores the current account as soon as it is turned on', () => {
    const service = create();
    service.setRemember(true);
    TestBed.tick();

    expect(service.accounts().map((a) => a.email)).toEqual([ANA.email]);
    expect(localStorage.getItem(ACCOUNTS_KEY)).toContain(ANA.email);
    expect(localStorage.getItem(REMEMBER_KEY)).toBe('true');
  });

  it('erases the list when it is turned off', () => {
    const service = create();
    service.setRemember(true);
    TestBed.tick();
    service.setRemember(false);
    TestBed.tick();

    expect(service.accounts()).toEqual([]);
    expect(localStorage.length).toBe(0);
  });

  it('keeps it on for who had accepted the old cookie banner', () => {
    localStorage.setItem(LEGACY_CONSENT_KEY, 'all');
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([ANA]));

    expect(create().remember()).toBe(true);
    expect(localStorage.getItem(ACCOUNTS_KEY)).toContain(ANA.email);
    expect(localStorage.getItem(LEGACY_CONSENT_KEY)).toBeNull();
  });

  it('keeps it off for who had chosen only the essential cookies', () => {
    localStorage.setItem(LEGACY_CONSENT_KEY, 'essential');
    localStorage.setItem(REMEMBER_KEY, 'false');

    expect(create().remember()).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it('erases a list saved without an answer', () => {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([ANA]));

    expect(create().accounts()).toEqual([]);
    expect(localStorage.getItem(ACCOUNTS_KEY)).toBeNull();
  });
});
