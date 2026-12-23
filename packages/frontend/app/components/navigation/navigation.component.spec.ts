import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { SessionService } from '../../services/session.service';
import { NavigationComponent } from './navigation.component';

describe('NavigationComponent', () => {
  let component: NavigationComponent;
  let fixture: ComponentFixture<NavigationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NavigationComponent],
      providers: [provideRouter([])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(NavigationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show the Admin link to admins only', () => {
    const session = TestBed.inject(SessionService);
    const links = () => fixture.nativeElement.textContent;
    session.setUserProfile({ isAdmin: false });
    session.setToken('abc');
    expect(links()).toContain('Logout');
    expect(links()).not.toContain('Admin');

    session.setUserProfile({ isAdmin: true });
    session.setToken('abc');
    expect(links()).toContain('Admin');

    session.clearToken();
    expect(links()).not.toContain('Admin');
    sessionStorage.clear();
  });
});
