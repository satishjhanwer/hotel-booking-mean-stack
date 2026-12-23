import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth.service';

import { RegisterComponent } from './register.component';

describe('RegisterComponent', () => {
  let component: RegisterComponent;
  let fixture: ComponentFixture<RegisterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [provideRouter([])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should register valid details only, then open the login page', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    const register = spyOn(TestBed.inject(AuthService), 'register').and.returnValue(of({ message: '' }));
    const user = { firstName: 'Ann', lastName: 'Lee', email: 'a@example.com', password: 'secret1' };

    component.registerForm.setValue({ ...user, password: 'short' });
    component.register();
    expect(register).not.toHaveBeenCalled();

    component.registerForm.setValue(user);
    component.register();
    expect(register).toHaveBeenCalledOnceWith(user);
    expect(navigate).toHaveBeenCalledOnceWith(['/login']);
  });
});
