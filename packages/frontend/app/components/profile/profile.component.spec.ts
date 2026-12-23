import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { of, Subject, throwError } from 'rxjs';
import { BookingService } from '../../services/booking.service';
import { HotelService } from '../../services/hotel.service';
import { SnackbarService } from '../../services/snackbar.service';
import { ProfileComponent } from './profile.component';

describe('ProfileComponent', () => {
  let component: ProfileComponent;
  let fixture: ComponentFixture<ProfileComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should search by trimmed name, and list all hotels for an empty search', () => {
    const service = TestBed.inject(HotelService);
    const search = spyOn(service, 'searchHotels').and.returnValue(of({ hotels: [{ id: 'h1', name: 'Harborview' }], total: 1 }));
    const all = spyOn(service, 'getHotels').and.returnValue(of([{ name: 'Harborview' }, { name: 'Lakeside' }]));

    component.term.setValue('  harbor ');
    component.searchHotels();
    expect(search).toHaveBeenCalledOnceWith({ query: 'harbor' }, 1);
    expect(fixture.nativeElement.textContent).toContain('Harborview');
    expect(fixture.nativeElement.textContent).not.toContain('Lakeside');

    component.term.setValue('   ');
    component.searchHotels();
    expect(search).toHaveBeenCalledTimes(1);
    expect(all).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('Lakeside');
  });

  it('should add more results for the same search, until all are shown', () => {
    const search = spyOn(TestBed.inject(HotelService), 'searchHotels').and.returnValue(of({ hotels: [{ id: 'h1', name: 'Inn 1' }], total: 2 }));
    const more = () => [...fixture.nativeElement.querySelectorAll('button')].find((b: any) => b.textContent === 'Show More');
    component.term.setValue('inn');
    component.searchHotels();
    expect(fixture.nativeElement.textContent).toContain('Showing 1 of 2 hotels matching "inn"');

    component.term.setValue('typed but not searched');
    search.and.returnValue(of({ hotels: [{ id: 'h2', name: 'Inn 2' }], total: 2 }));
    more().click();
    expect(search).toHaveBeenCalledWith({ query: 'inn' }, 2);
    expect(component.hotels.map(hotel => hotel.name)).toEqual(['Inn 1', 'Inn 2']);
    expect(more()).toBeUndefined();
  });

  it('should search by dates, and show why dates were refused', () => {
    const message = spyOn(TestBed.inject(SnackbarService), 'showMessage');
    const search = spyOn(TestBed.inject(HotelService), 'searchHotels').and.returnValue(of({ hotels: [{ id: 'h1', _id: 'h1', name: 'Inn' } as any], total: 1 }));
    component.checkIn.setValue('2999-01-02');
    component.checkOut.setValue('2999-01-05');
    component.searchHotels();
    expect(search).toHaveBeenCalledOnceWith({ checkInDate: '2999-01-02', checkOutDate: '2999-01-05' }, 1);
    expect(fixture.nativeElement.querySelector('[role=status]').textContent)
      .toBe('Showing 1 of 1 hotels with a free room from Jan 2, 2999 to Jan 5, 2999');
    expect(fixture.nativeElement.querySelector('tbody a').getAttribute('href'))
      .toBe('/book-hotel/h1?checkInDate=2999-01-02&checkOutDate=2999-01-05');

    search.and.returnValue(throwError(() => ({ error: { message: 'Choose both dates' } })));
    component.checkOut.setValue('');
    component.searchHotels();
    expect(message).toHaveBeenCalledOnceWith('Choose both dates');
  });

  it('should ignore a slow answer to an earlier search', () => {
    const slow = new Subject<any>();
    const search = spyOn(TestBed.inject(HotelService), 'searchHotels').and.returnValue(slow);
    component.term.setValue('old');
    component.searchHotels();
    search.and.returnValue(of({ hotels: [{ id: 'h2', name: 'New' }], total: 1 }));
    component.term.setValue('new');
    component.searchHotels();
    slow.next({ hotels: [{ id: 'h1', name: 'Old' }], total: 1 });
    expect(component.hotels.map(hotel => hotel.name)).toEqual(['New']);
  });

  it('should offer Pay Now and Cancel Booking only where they apply', () => {
    const booking = { _id: 'b1', status: 'pending', checkOutDate: '2999-01-01', hotel: null };
    spyOn(TestBed.inject(BookingService), 'getAllBookings').and.returnValue(
      of([booking, { ...booking, status: 'confirmed' }, { ...booking, status: 'cancelled' }, { ...booking, status: 'confirmed', checkOutDate: '2000-01-01' }])
    );
    component.getBookings();
    const table = fixture.nativeElement.querySelectorAll('tbody')[1];
    const actions = [...table.querySelectorAll('tr')].map((row: any) => [...row.querySelectorAll('a')].map((a: any) => a.textContent));
    expect(actions).toEqual([['Pay Now', 'Cancel Booking'], ['Cancel Booking'], [], []]);
  });

  it('should offer a review once per finished stay, and send it', () => {
    const service = TestBed.inject(BookingService);
    const message = spyOn(TestBed.inject(SnackbarService), 'showMessage');
    const stay = { _id: 'b1', status: 'confirmed', checkOutDate: '2000-01-01', hotel: { name: 'Lakeside' } };
    spyOn(service, 'getAllBookings').and.returnValue(
      of([stay, { ...stay, reviewed: true }, { ...stay, status: 'pending' }, { ...stay, checkOutDate: '2999-01-01' }, { ...stay, hotel: null }])
    );
    component.getBookings();
    const links = () => [...fixture.nativeElement.querySelectorAll('a')].filter((a: any) => a.textContent === 'Write Review') as HTMLElement[];
    expect(links().length).toBe(1);

    links()[0].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form').textContent).toContain('Review your stay at Lakeside');
    component.rating.setValue(4);
    component.comment.setValue('Nice');

    const send = spyOn(service, 'reviewStay').and.returnValue(throwError(() => ({ error: { message: 'Not now' } })));
    component.submitReview();
    expect(message).toHaveBeenCalledWith('Not now');
    expect(component.reviewing).toBe(stay);

    send.and.returnValue(of({}));
    component.submitReview();
    expect(send).toHaveBeenCalledWith('b1', { rating: 4, comment: 'Nice' });
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });

  it('should pay a pending booking, and show why a payment failed', () => {
    const service = TestBed.inject(BookingService);
    const message = spyOn(TestBed.inject(SnackbarService), 'showMessage');
    const reload = spyOn(service, 'getAllBookings').and.returnValue(of([]));
    const pay = spyOn(service, 'payBooking').and.returnValue(of({}));
    component.payBooking('b1');
    expect(pay).toHaveBeenCalledOnceWith('b1');
    expect(message).toHaveBeenCalledWith('Payment successful!');
    expect(reload).toHaveBeenCalledTimes(1);

    pay.and.returnValue(throwError(() => ({ error: { message: 'Booking not found' } })));
    component.payBooking('b1');
    expect(message).toHaveBeenCalledWith('Booking not found');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('should cancel a booking only after confirmation', () => {
    const cancel = spyOn(TestBed.inject(BookingService), 'cancelBooking').and.returnValue(of({}) as any);
    const ask = spyOn(window, 'confirm').and.returnValue(false);
    component.cancelBooking({ _id: 'b1', hotel: null });
    expect(cancel).not.toHaveBeenCalled();

    ask.and.returnValue(true);
    component.cancelBooking({ _id: 'b1', hotel: null });
    expect(cancel).toHaveBeenCalledOnceWith('b1');
  });
});
