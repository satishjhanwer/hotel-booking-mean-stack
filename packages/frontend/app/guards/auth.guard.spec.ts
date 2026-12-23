import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";

import { AuthGuard } from "./auth.guard";
import { SessionService } from "../services/session.service";

describe("authGuard", () => {
  const run = () => TestBed.runInInjectionContext(() => AuthGuard({} as any, {} as any));
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    router = jasmine.createSpyObj("Router", ["navigate"]);
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: router }] });
  });

  afterEach(() => sessionStorage.clear());

  it("should let logged-in users in", () => {
    TestBed.inject(SessionService).setToken("abc");
    expect(run()).toBeTrue();
  });

  it("should send visitors to /login", () => {
    expect(run()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(["/login"]);
  });
});
