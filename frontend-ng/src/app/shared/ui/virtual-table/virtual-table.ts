import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

export interface VirtualTableColumn<T> { key: keyof T; label: string; render?: (row: T) => string; }

@Component({
  selector: 'sc-virtual-table', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="viewport" [style.max-height.px]="height()" (scroll)="onScroll($event)" role="region" [attr.aria-label]="ariaLabel()" tabindex="0">
      <table><caption>{{ caption() }}</caption><thead><tr>@for (column of columns(); track $index) { <th scope="col">{{ column.label }}</th> }</tr></thead>
        <tbody>
          @if (topPadding() > 0) { <tr class="spacer" aria-hidden="true"><td [attr.colspan]="columns().length" [style.height.px]="topPadding()"></td></tr> }
          @for (row of visibleRows(); track $index) { <tr>@for (column of columns(); track $index) { <td>{{ cell(row, column) }}</td> }</tr> }
          @if (bottomPadding() > 0) { <tr class="spacer" aria-hidden="true"><td [attr.colspan]="columns().length" [style.height.px]="bottomPadding()"></td></tr> }
        </tbody>
      </table>
    </div>`,
  styles: [`:host{display:block;min-width:0}.viewport{overflow:auto;width:100%;border:1px solid #E2E8F0;border-radius:12px}table{width:100%;border-collapse:collapse;text-align:left;font-size:13px}caption{text-align:left;padding:10px 12px;color:#64748B;font-size:12.5px}th,td{padding:11px 12px;border-bottom:1px solid #F1F5F9;vertical-align:top}th{position:sticky;top:0;background:#F8FAFC;z-index:1;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#64748B}tbody tr:hover{background:#F8FAFC}.spacer td{padding:0;border:0}`],
})
export class ScVirtualTableComponent<T extends object> {
  readonly rows = input<T[]>([]);
  readonly columns = input<VirtualTableColumn<T>[]>([]);
  readonly rowHeight = input(44);
  readonly height = input(360);
  readonly caption = input('Data table');
  readonly ariaLabel = input('Scrollable data table');
  private readonly scrollTop = signal(0);
  readonly visibleRows = () => {
    const data = this.rows();
    if (data.length * this.rowHeight() <= this.height()) return data;
    const first = Math.max(0, Math.floor(this.scrollTop() / this.rowHeight()));
    const count = Math.ceil(this.height() / this.rowHeight()) + 2;
    return data.slice(first, first + count);
  };
  readonly topPadding = () => this.visibleRows() === this.rows() ? 0 : Math.floor(this.scrollTop() / this.rowHeight()) * this.rowHeight();
  readonly bottomPadding = () => Math.max(0, (this.rows().length - Math.floor(this.topPadding() / this.rowHeight()) - this.visibleRows().length) * this.rowHeight());
  onScroll(event: Event): void { this.scrollTop.set((event.currentTarget as HTMLElement).scrollTop); }
  cell(row: T, column: VirtualTableColumn<T>): string {
    if (column.render) return column.render(row);
    const value: unknown = row[column.key];
    return value === null || value === undefined ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  }
}
