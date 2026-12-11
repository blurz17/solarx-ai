import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ScButtonComponent, ScInputComponent, ScToggleComponent } from './auth-controls';

@Component({
  standalone: true,
  imports: [ScButtonComponent, ScInputComponent, ScToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sc-input label="Password" error="Password is required."><input type="password" /></sc-input>
    <sc-button [loading]="loading" variant="secondary">{{loading ? 'Please wait.' : 'Continue'}}</sc-button>
    <sc-toggle [checked]="checked" (changed)="checked = $event">Remember me</sc-toggle>`,
})
class ControlsHostComponent {
  loading = true;
  checked = false;
}

describe('shared auth controls', () => {
  it('renders input helper/error, disables loading buttons and emits toggle changes', () => {
    TestBed.configureTestingModule({ imports: [ControlsHostComponent] });
    const fixture = TestBed.createComponent(ControlsHostComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Password is required.');
    const button = host.querySelector('button')!;
    expect(button.disabled).toBe(true);
    expect(button.classList.contains('secondary')).toBe(true);
    expect(button.textContent).toContain('Please wait.');
    const checkbox = host.querySelector('input[type="checkbox"]') as HTMLInputElement;
    checkbox.click(); fixture.detectChanges();
    expect(checkbox.checked).toBe(true);
    expect(host.querySelector('.box')?.textContent).toContain('✓');
  });
});
