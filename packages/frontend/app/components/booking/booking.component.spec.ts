import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../services/session.service';
import { SnackbarService } from '../../services/snackbar.service';

import { BookingComponent } from './booking.component';

// yyyy-mm-dd in local time, like a date input
const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toLocaleDateString('en-CA');
};

describe('BookingComponent', () => {
  let component: BookingComponent;
  let fixture: ComponentFixture<BookingComponent>;
  let http: HttpTestingController;
  let navigate: jasmine.Spy;
  let showMessage: jasmine.Spy;
  let queryParams: Record<string, string>;

  const hotel = { _id: 'h1', name: 'Harborview', rate: 100, roomTypes: [{ type: 'Queen', price: 150 }, { type: 'Suite', price: 250 }] };
  const valid = {
    roomType: 'Suite',
    checkInDate: day(5),
    checkOutDate: day(8),
    creditCardName: 'Ann Lee',
    creditCard: '4111111111111111',
    securityCode: '123',
  };
  const url = (path: string) => environment.apiUrl + path;
  const text = () => fixture.nativeElement.textContent;
  const click = (label: string) => {
    const buttons: HTMLButtonElement[] = [...fixture.nativeElement.querySelectorAll('button')];
    buttons.find(button => button.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };
  const open = (data: object = hotel) => {
    http.expectOne(url('/hotels/h1')).flush(data);
    click('Book Now');
  };
  // Unlike typing, patchValue does not redraw an OnPush view
  const fill = (values: object) => {
    component.paymentForm.patchValue(values);
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
  };
  const confirm = () => {
    open();
    fill(valid);
    click('Proceed');
    click('Confirm');
  };

  beforeEach(async () => {
    queryParams = {};
    await TestBed.configureTestingModule({
      imports: [BookingComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'h1' }), get queryParamMap() { return convertToParamMap(queryParams); } } } },
      ],
    })
    .compileComponents();

    http = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigate');
    showMessage = spyOn(TestBed.inject(SnackbarService), 'showMessage');
    fixture = TestBed.createComponent(BookingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('should show the nights, the total and only the last card digits before confirming', () => {
    open();
    fill(valid);
    click('Proceed');
    expect(text()).toContain('Suite, 3 night(s)');
    expect(text()).toContain('$750.00');
    expect(text()).toContain('**** **** **** 1111');
    expect(text()).not.toContain('4111111111111111');
  });

  it('should offer a Standard room at the base rate when the hotel has no room types', () => {
    open({ ...hotel, roomTypes: [] });
    fill({ ...valid, roomType: 'Standard' });
    click('Proceed');
    expect(text()).toContain('$300.00');
  });

  it('should show the reviews and their average', () => {
    const reviews = [{ rating: 5, comment: 'Lovely', user: { firstName: 'Ann' } }, { rating: 2, user: null }];
    http.expectOne(url('/hotels/h1')).flush({ ...hotel, reviews });
    expect(text()).toContain('3.5 out of 5');
    expect(text()).toContain('by Ann');
    expect(text()).toContain('Lovely');
    expect(text()).toContain('by a former guest');
    expect(text()).not.toContain('Remove');
  });

  it('should let admins remove a review after confirmation', () => {
    spyOn(TestBed.inject(SessionService), 'isAdmin').and.returnValue(true);
    const ask = spyOn(window, 'confirm').and.returnValue(false);
    http.expectOne(url('/hotels/h1')).flush(hotel);
    fixture = TestBed.createComponent(BookingComponent);
    fixture.detectChanges();
    http.expectOne(url('/hotels/h1')).flush({ ...hotel, reviews: [{ _id: 'r1', rating: 1, comment: 'Rude', user: null }] });
    const remove = () => [...fixture.nativeElement.querySelectorAll('a')].find((a: any) => a.textContent === 'Remove').click();

    remove();
    http.expectNone(url('/admin/hotels/h1/reviews/r1'));

    ask.and.returnValue(true);
    remove();
    http.expectOne({ method: 'DELETE', url: url('/admin/hotels/h1/reviews/r1') }).flush({});
    http.expectOne(url('/hotels/h1')).flush({ ...hotel, reviews: [] });
    expect(text()).toContain('No reviews yet.');
  });

  it('should say so when a hotel has no reviews', () => {
    http.expectOne(url('/hotels/h1')).flush(hotel);
    expect(text()).toContain('No reviews yet.');
  });

  it('should start with the searched dates, and ignore anything that is not a date', () => {
    open();
    const dates = () => [component.paymentForm.value.checkInDate, component.paymentForm.value.checkOutDate];
    expect(dates()).toEqual(['', '']);
    queryParams = { checkInDate: day(5), checkOutDate: day(8) };
    component.initForm();
    expect(dates()).toEqual([day(5), day(8)]);
    queryParams = { checkInDate: 'soon', checkOutDate: day(8) };
    component.initForm();
    expect(dates()).toEqual(['', day(8)]);
  });

  it('should refuse past and reversed dates', () => {
    open();
    const errorFor = (dates: object) => {
      fill({ ...valid, ...dates });
      fixture.detectChanges();
      return fixture.nativeElement.querySelector('[role=alert]')?.textContent;
    };
    expect(errorFor({ checkInDate: day(-1) })).toBe('Check-in cannot be in the past.');
    expect(errorFor({ checkOutDate: day(5) })).toBe('Check-out must be after check-in.');
    component.proceed();
    expect(component.confirmBooking).toBeFalse();
    expect(errorFor({ checkInDate: day(0) })).toBeUndefined();
  });

  it('should refuse invalid card details', () => {
    open();
    const isValid = (card: object) => {
      component.paymentForm.markAllAsTouched();
      fill({ ...valid, ...card });
      return component.paymentForm.valid;
    };
    expect(isValid({ creditCard: '4111' })).toBeFalse();
    expect(text()).toContain('Credit card must be 15-19 digits');
    expect(isValid({ creditCard: '4111-1111-1111-1111' })).toBeFalse();
    expect(isValid({ securityCode: '12' })).toBeFalse();
    expect(text()).toContain('CVV must be 3-4 digits');
    expect(isValid({ securityCode: '1234' })).toBeTrue();
    expect(text()).not.toContain('CVV must be');
    expect(isValid({})).toBeTrue();
  });

  it('should book, then pay, and never send card details', () => {
    confirm();
    const booking = http.expectOne(url('/bookings'));
    expect(booking.request.body).toEqual({ hotel: 'h1', roomType: 'Suite', checkInDate: valid.checkInDate, checkOutDate: valid.checkOutDate });
    booking.flush({ _id: 'b1' });

    const payment = http.expectOne(url('/payment/b1/payment'));
    expect(payment.request.body).toEqual({});
    payment.flush({});
    expect(showMessage).toHaveBeenCalledOnceWith('Booking confirmed and paid!');
    expect(navigate).toHaveBeenCalledOnceWith(['/profile']);
  });

  it('should keep the booking when only the payment fails', () => {
    confirm();
    http.expectOne(url('/bookings')).flush({ _id: 'b1' });
    http.expectOne(url('/payment/b1/payment')).flush({}, { status: 500, statusText: 'Error' });
    expect(showMessage.calls.mostRecent().args[0]).toContain('the payment failed');
    expect(navigate).toHaveBeenCalledOnceWith(['/profile']);
  });

  it('should show why a booking was refused, take no payment and allow another try', () => {
    confirm();
    expect(component.submitting).toBeTrue();
    http.expectOne(url('/bookings')).flush({ message: 'No rooms available for these dates' }, { status: 409, statusText: 'Conflict' });
    expect(showMessage).toHaveBeenCalledOnceWith('No rooms available for these dates');
    expect(navigate).not.toHaveBeenCalled();
    expect(component.submitting).toBeFalse();
  });
});
