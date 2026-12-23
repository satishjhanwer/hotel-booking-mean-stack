import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { environment } from "../../environments/environment";

@Injectable({
  providedIn: "root",
})
export class UserService {
  private apiUrl = `${environment.apiUrl}/admin/users`;
  private accountUrl = `${environment.apiUrl}/user`;

  constructor(private http: HttpClient) {}

  getAllUsers(): Observable<any> {
    return this.http.get(this.apiUrl);
  }

  setAdmin(userId: string, isAdmin: boolean): Observable<any> {
    return this.http.put(`${this.apiUrl}/${userId}`, { isAdmin });
  }

  deleteUser(userId: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${userId}`);
  }

  getProfile(): Observable<any> {
    return this.http.get(`${this.accountUrl}/profile`);
  }

  updateProfile(profile: { firstName: string; lastName: string }): Observable<any> {
    return this.http.put(`${this.accountUrl}/profile`, profile);
  }

  changePassword(passwords: { currentPassword: string; newPassword: string }): Observable<any> {
    return this.http.put(`${this.accountUrl}/password`, passwords);
  }
}
