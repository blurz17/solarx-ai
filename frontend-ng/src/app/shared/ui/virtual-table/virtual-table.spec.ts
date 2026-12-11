import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ScVirtualTableComponent, VirtualTableColumn } from './virtual-table';

interface Row { name: string; value: number; }

describe('ScVirtualTable', () => {
  it('renders all rows when the current dataset fits the viewport and keeps table semantics', () => {
    TestBed.configureTestingModule({ imports: [ScVirtualTableComponent] });
    const fixture = TestBed.createComponent(ScVirtualTableComponent<Row>);
    fixture.componentRef.setInput('rows', [{ name: 'one', value: 1 }, { name: 'two', value: 2 }]);
    fixture.componentRef.setInput('columns', [{ key: 'name', label: 'Name' }, { key: 'value', label: 'Value' }] satisfies VirtualTableColumn<Row>[]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('th[scope="col"]').textContent).toContain('Name');
  });

  it('updates the visible window after scrolling through a large dataset', () => {
    TestBed.configureTestingModule({ imports: [ScVirtualTableComponent] });
    const fixture = TestBed.createComponent(ScVirtualTableComponent<Row>);
    fixture.componentRef.setInput('rows', Array.from({ length: 100 }, (_, i) => ({ name: `row-${i}`, value: i })));
    fixture.componentRef.setInput('columns', [{ key: 'name', label: 'Name' }]);
    fixture.componentRef.setInput('height', 100);
    fixture.componentRef.setInput('rowHeight', 20);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('row-0');
    expect(fixture.nativeElement.textContent).not.toContain('row-99');
    const viewport = fixture.nativeElement.querySelector('.viewport') as HTMLElement;
    Object.defineProperty(viewport, 'scrollTop', { value: 1000, configurable: true });
    viewport.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('row-50');
    expect(fixture.nativeElement.textContent).not.toContain('row-0');
  });
});
