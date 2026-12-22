import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CollabPerson } from '../../../shared/models/collaboration';
import { CollaborationService } from '../../../shared/services/collaboration.service';
import { CollaboratorsModal } from './collaborators-modal';

const person = (requestId: number, name: string, projects: CollabPerson['projects']): CollabPerson => ({
  requestId,
  userId: requestId,
  name,
  since: '2026-12-01T00:00:00Z',
  projects,
});
const blog = { id: 9, name: 'Blog', color: 'pink', style: 'solid', mine: false, owner: 'Carla', memberSince: null, isAdmin: false, blockedColumnIds: [] };

describe('CollaboratorsModal', () => {
  let fixture: ComponentFixture<CollaboratorsModal>;
  let element: HTMLElement;

  beforeEach(async () => {
    const collab = {
      collaborators: signal([person(1, 'Ana', [blog]), person(2, 'Bruno', [])]),
      received: signal([]),
      sent: signal([]),
    };
    await TestBed.configureTestingModule({
      imports: [CollaboratorsModal],
      providers: [{ provide: CollaborationService, useValue: collab }],
    }).compileComponents();

    fixture = TestBed.createComponent(CollaboratorsModal);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('only opens the shared projects on demand, with the real owner', async () => {
    const toggles = element.querySelectorAll<HTMLButtonElement>('.shared-toggle');
    expect(toggles.length).toBe(1); // o Bruno não tem projeto em comum
    expect(element.querySelector('.shared')).toBeNull();

    toggles[0].click();
    await fixture.whenStable();
    expect(toggles[0].getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('.shared')?.textContent).toContain('Projeto de Carla');

    toggles[0].click();
    await fixture.whenStable();
    expect(element.querySelector('.shared')).toBeNull();
  });
});
