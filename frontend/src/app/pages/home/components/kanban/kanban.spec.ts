import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BoardColumn } from '../../../../shared/models/project';
import { Task } from '../../../../shared/models/task';
import { BoardService } from '../../../../shared/services/board.service';
import { ViewportService } from '../../../../shared/services/viewport.service';
import { Kanban } from './kanban';

describe('Kanban', () => {
  let component: Kanban;
  let fixture: ComponentFixture<Kanban>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Kanban],
    }).compileComponents();

    fixture = TestBed.createComponent(Kanban);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the column tabs only on the phone', async () => {
    const tabs = () => fixture.nativeElement.querySelector('app-column-tabs');
    const phone = TestBed.inject(ViewportService).phone;
    const column = { id: 1, key: 'todo', name: 'A fazer', sort: 'manual' } as BoardColumn;
    Object.assign(component, { columns: signal([column]) });

    phone.set(false);
    await fixture.whenStable();
    expect(tabs()).toBeNull();

    phone.set(true);
    await fixture.whenStable();
    expect(tabs()).not.toBeNull();
  });

  it('moves a task to the end of the column chosen in "Mover"', async () => {
    const move = vi.spyOn(TestBed.inject(BoardService), 'moveTask').mockResolvedValue(undefined as never);
    const task = { id: 1, status: 'todo' } as Task;

    await component.moveToColumn(task, { key: 'todo', name: 'A fazer' } as BoardColumn);
    expect(move).not.toHaveBeenCalled(); // já está nela

    await component.moveToColumn(task, { key: 'done', name: 'Feito' } as BoardColumn);
    expect(move).toHaveBeenCalledExactlyOnceWith(task, { status: 'done', append: true });
  });
});
