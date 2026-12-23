import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TaskComponent } from './task';

describe('TaskComponent', () => {
  let component: TaskComponent;
  let fixture: ComponentFixture<TaskComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TaskComponent],
      // o ProjectService (cor da coluna) carrega os projetos pela API
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(TaskComponent);
    component = fixture.componentInstance;
    component.task = {
      id: 1,
      projectId: 1,
      title: 'Tarefa',
      description: '',
      priority: 'low',
      status: 'todo',
      createdAt: new Date(),
      position: 0,
      assigneeId: null,
      labels: [],
      checklist: [],
    };
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows code in the title and description as plain text, never runs it', async () => {
    const attack = '<img src=x onerror=alert(1)><script>alert(1)</script>';
    fixture = TestBed.createComponent(TaskComponent);
    fixture.componentInstance.task = { ...component.task, title: attack, description: attack };
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('script, [onerror]')).toBeNull();
    expect(el.textContent).toContain(attack);
  });
});
