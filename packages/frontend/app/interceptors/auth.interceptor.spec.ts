import { HttpClient, provideHttpClient, withInterceptors } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";

import { SessionService } from "../services/session.service";
import { SnackbarService } from "../services/snackbar.service";
import { authInterceptor } from "./auth.interceptor";

describe("AuthInterceptor", () => {
  let session: SessionService;
  let router: jasmine.SpyObj<Router>;

  const respond = (url: string, status: number, beforeReply = () => {}) => {
    TestBed.inject(HttpClient).get(url).subscribe({ error: () => {} });
    const request = TestBed.inject(HttpTestingController).expectOne(url);
    beforeReply();
    request.flush({}, { status, statusText: "Error" });
    return request.request;
  };

  beforeEach(() => {
    router = jasmine.createSpyObj("Router", ["navigate"]);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
        { provide: SnackbarService, useValue: jasmine.createSpyObj("SnackbarService", ["showMessage"]) },
      ],
    });
    session = TestBed.inject(SessionService);
    session.setToken("abc");
  });

  afterEach(() => sessionStorage.clear());

  it("should send the token, and log out on 401", () => {
    expect(respond("/bookings", 401).headers.get("Authorization")).toBe("Bearer abc");
    expect(session.isAuthenticated()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(["/login"]);
  });

  it("should keep the session on other errors and on a wrong password", () => {
    respond("/bookings", 403);
    respond("/auth/login", 401);
    expect(session.isAuthenticated()).toBeTrue();
  });

  it("should keep a session that was renewed while the request was running", () => {
    respond("/bookings", 401, () => session.setToken("new"));
    expect(session.getToken()).toBe("new");
  });
});
