import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { environment } from "../../environments/environment";

interface Hotel {
  id: string;
  name: string;
}

export interface HotelSearch {
  query?: string;
  checkInDate?: string;
  checkOutDate?: string;
}

interface Booking {
  hotelId: string;
  checkInDate: string;
  checkOutDate: string;
}

@Injectable({
  providedIn: "root",
})
export class HotelService {
  private apiUrl = `${environment.apiUrl}/hotels`;
  private adminAPIUrl = `${environment.apiUrl}/admin/hotels`;

  constructor(private http: HttpClient) {}

  addHotel(hotelData: any): Observable<any> {
    return this.http.post(`${this.adminAPIUrl}`, hotelData);
  }

  updateHotel(hotelId: string, hotelData: any): Observable<any> {
    return this.http.put(`${this.adminAPIUrl}/${hotelId}`, hotelData);
  }

  deleteHotel(hotelId: string): Observable<any> {
    return this.http.delete(`${this.adminAPIUrl}/${hotelId}`);
  }

  removeReview(hotelId: string, reviewId: string): Observable<any> {
    return this.http.delete(`${this.adminAPIUrl}/${hotelId}/reviews/${reviewId}`);
  }

  getHotels(): Observable<any> {
    return this.http.get(this.apiUrl);
  }

  getHotelDetails(hotelId: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/${hotelId}`);
  }

  searchHotels(search: HotelSearch, page: number): Observable<{ hotels: Hotel[]; total: number }> {
    return this.http.get<{ hotels: Hotel[]; total: number }>(`${this.apiUrl}/search`, { params: { ...search, page } });
  }
}
