import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";

import { AdminGuard } from "./admin.guard";
import { SessionService } from "../services/session.service";

describe("adminGuard", () => {
  const run = () => TestBed.runInInjectionContext(() => AdminGuard({} as any, {} as any));
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    router = jasmine.createSpyObj("Router", ["navigate"]);
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: router }] });
  });

  afterEach(() => sessionStorage.clear());

  it("should let admins in", () => {
    TestBed.inject(SessionService).setUserProfile({ isAdmin: true });
    expect(run()).toBeTrue();
  });

  it("should send other users to /profile", () => {
    TestBed.inject(SessionService).setUserProfile({ isAdmin: false });
    expect(run()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(["/profile"]);
  });
});
