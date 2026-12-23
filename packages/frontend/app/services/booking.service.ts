import { Injectable } from "@angular/core";
import { environment } from "../../environments/environment";
import { Observable } from "rxjs";
import { HttpClient } from "@angular/common/http";

@Injectable({
  providedIn: "root",
})
export class BookingService {
  private apiUrl = environment.apiUrl + "/bookings";

  constructor(private http: HttpClient) {}

  getAllBookings(): Observable<any> {
    return this.http.get(`${this.apiUrl}`);
  }

  createBooking(bookingData: any): Observable<any> {
    return this.http.post(this.apiUrl, bookingData);
  }

  payBooking(bookingId: string): Observable<any> {
    return this.http.post(`${environment.apiUrl}/payment/${bookingId}/payment`, {});
  }

  cancelBooking(bookingId: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${bookingId}`);
  }

  reviewStay(bookingId: string, review: { rating: number; comment: string }): Observable<any> {
    return this.http.post(`${this.apiUrl}/${bookingId}/review`, review);
  }

  getEveryonesBookings(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/admin/bookings`);
  }

  updateAsAdmin(bookingId: string, changes: object): Observable<any> {
    return this.http.put(`${environment.apiUrl}/admin/bookings/${bookingId}`, changes);
  }

  cancelAsAdmin(bookingId: string): Observable<any> {
    return this.updateAsAdmin(bookingId, { status: "cancelled" });
  }
}
