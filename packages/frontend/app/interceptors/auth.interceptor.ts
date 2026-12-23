import { inject } from "@angular/core";
import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from "@angular/common/http";
import { Router } from "@angular/router";
import { SessionService } from "../services/session.service";
import { SnackbarService } from "../services/snackbar.service";
import { Observable, tap } from "rxjs";

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<any>, next: HttpHandlerFn): Observable<HttpEvent<any>> => {
  const router = inject(Router);
  const snackbar = inject(SnackbarService);
  const sessionService = inject(SessionService);
  const token = sessionService.getToken();

  if (token) {
    req = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  return next(req).pipe(
    tap({
      error: (error: HttpErrorResponse) => {
        // A 401 from login means a wrong password. A changed token means the session was already renewed or ended.
        if (error.status === 401 && token && token === sessionService.getToken() && !req.url.endsWith("/auth/login")) {
          sessionService.clearToken();
          sessionService.clearUserProfile();
          router.navigate(["/login"]);
          snackbar.showMessage("Your session has expired. Please log in again.");
        }
      },
    })
  );
};
