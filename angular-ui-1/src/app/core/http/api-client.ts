import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, throwError } from 'rxjs';
import { API_BASE_URL, apiUrl } from './api-config';
import { parseProblemDetails } from './problem-details';

export interface ApiRequestOptions {
  headers?: HttpHeaders | Record<string, string | string[]>;
  params?: HttpParams | Record<string, string | number | boolean | readonly (string | number | boolean)[]>;
}

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  get<T>(path: string, options?: ApiRequestOptions): Observable<T> {
    return this.mapErrors(this.http.get<T>(apiUrl(path, this.baseUrl), options));
  }

  post<T>(path: string, body: unknown, options?: ApiRequestOptions): Observable<T> {
    return this.mapErrors(this.http.post<T>(apiUrl(path, this.baseUrl), body, options));
  }

  put<T>(path: string, body: unknown, options?: ApiRequestOptions): Observable<T> {
    return this.mapErrors(this.http.put<T>(apiUrl(path, this.baseUrl), body, options));
  }

  del<T>(path: string, options?: ApiRequestOptions): Observable<T> {
    return this.mapErrors(this.http.delete<T>(apiUrl(path, this.baseUrl), options));
  }

  private mapErrors<T>(request: Observable<T>): Observable<T> {
    return request.pipe(catchError((error: unknown) => throwError(() => parseProblemDetails(error))));
  }
}
