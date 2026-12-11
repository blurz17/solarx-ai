import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { UploadPage } from './upload-page';

describe('UploadPage', () => {
  it.each([
    [413, 'File is larger than 20 MB.'],
    [415, 'Only .csv files are supported.'],
    [0, 'Upload failed. Please try again.'],
    [503, 'The server is unavailable. Please try again later.'],
  ])('maps HTTP status %i to the required upload copy', (status, copy) => {
    TestBed.configureTestingModule({ imports: [UploadPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    const component = TestBed.createComponent(UploadPage).componentInstance;
    expect(component.uploadError(status, null, {})).toBe(copy);
  });

  it('renders actual 400 field errors and falls back to actual server detail', () => {
    TestBed.configureTestingModule({ imports: [UploadPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    const component = TestBed.createComponent(UploadPage).componentInstance;
    expect(component.uploadError(400, 'Server detail', { file: ['A non-empty CSV file is required.'] })).toBe('A non-empty CSV file is required.');
    expect(component.uploadError(400, 'Invalid plant id.', {})).toBe('Invalid plant id.');
  });

  it('pre-checks size and extension with the required copy', () => {
    TestBed.configureTestingModule({ imports: [UploadPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    const fixture = TestBed.createComponent(UploadPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.onChoose({ target: { files: [new File(['x'], 'large.csv')] } } as unknown as Event);
    // The browser File size is immutable; exercise the exact 20 MiB boundary with a File-like object.
    (component as unknown as { validate(file: File): boolean }).validate({ name: 'large.csv', size: 20 * 1024 * 1024 + 1 } as File);
    expect(component.clientError()).toBe('File is larger than 20 MB.');
    (component as unknown as { validate(file: File): boolean }).validate({ name: 'data.CsV', size: 10 } as File);
    expect(component.clientError()).toBeNull();
    expect(component.store.file()?.name).toBe('data.CsV');
    (component as unknown as { validate(file: File): boolean }).validate({ name: 'data.txt', size: 10 } as File);
    expect(component.clientError()).toBe('Only .csv files are supported.');
  });

  it('renders the dropzone, browse action, and accessible file picker', () => {
    TestBed.configureTestingModule({ imports: [UploadPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    const fixture = TestBed.createComponent(UploadPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[type="file"][aria-label="Choose a CSV file"]')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Browse files');
    expect(fixture.nativeElement.textContent).toContain('Demo limit: 20 MB per file');
  });
});
