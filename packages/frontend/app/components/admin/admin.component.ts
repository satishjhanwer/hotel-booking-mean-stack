import { ChangeDetectorRef, Component, OnInit } from "@angular/core";
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from "@angular/forms";
import { UserService } from "../../services/user.service";
import { HotelService } from "../../services/hotel.service";
import { SessionService } from "../../services/session.service";
import { SnackbarService } from "../../services/snackbar.service";
import { CommonModule } from "@angular/common";

@Component({
    selector: "app-admin",
    styleUrl: "./admin.component.scss",
    templateUrl: "./admin.component.html",
    imports: [FormsModule, ReactiveFormsModule, CommonModule]
})
export class AdminComponent implements OnInit {
  addHotel = false;
  users: any[] = [];
  hotels: any[] = [];
  hotelsError = "";
  usersError = "";
  hotelForm: FormGroup;
  ownId?: string;

  constructor(
    private fb: FormBuilder,
    private hotelService: HotelService,
    private userService: UserService,
    private snackbar: SnackbarService,
    private sessionService: SessionService,
    private cdr: ChangeDetectorRef,
  ) {
    this.hotelForm = this.fb.group({
      name: ["", Validators.required],
      city: ["", Validators.required],
      state: ["", Validators.required],
      address: ["", Validators.required],
      zip: ["", [Validators.required, Validators.pattern(/^[0-9]+$/)]],
      rate: ["", [Validators.required, Validators.pattern(/^[0-9]+$/)]],
      roomCount: ["", [Validators.required, Validators.pattern(/^[0-9]+$/)]],
    });
  }

  ngOnInit(): void {
    this.ownId = this.sessionService.getUserProfile()?.id;
    this.getHotels();
    this.getUsers();
  }

  getHotels(): void {
    this.hotelsError = "";
    this.hotelService.getHotels().subscribe({
      next: hotels => {
        this.hotels = Array.isArray(hotels) ? hotels : [];
        this.cdr.detectChanges();
      },
      error: error => {
        this.hotels = [];
        this.hotelsError = error.error?.message ?? "Could not load hotels. Check that the backend is running.";
        this.cdr.detectChanges();
      },
    });
  }

  getUsers(): void {
    this.usersError = "";
    this.userService.getAllUsers().subscribe({
      next: users => {
        this.users = Array.isArray(users) ? users : [];
        this.cdr.detectChanges();
      },
      error: error => {
        this.users = [];
        this.usersError = error.error?.message ?? "Could not load users. Check your admin access.";
        this.cdr.detectChanges();
      },
    });
  }

  createHotel(): void {
    if (this.hotelForm.valid) {
      this.hotelService.addHotel(this.hotelForm.value).subscribe({
        next: () => {
          this.addHotel = false;
          this.getHotels();
        },
        error: error => this.snackbar.showMessage(error.error?.message ?? "Could not add the hotel."),
      });
    } else {
      this.hotelForm.markAllAsTouched();
    }
  }

  deleteHotel(hotel: any): void {
    if (!confirm(`Delete ${hotel.name}? This cannot be undone.`)) {
      return;
    }
    this.hotelService.deleteHotel(hotel._id).subscribe({
      next: () => this.getHotels(),
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not delete the hotel."),
    });
  }

  deleteUser(user: any): void {
    if (!confirm(`Delete ${user.email} and all their bookings? This cannot be undone.`)) {
      return;
    }
    this.userService.deleteUser(user._id).subscribe({
      next: () => this.getUsers(),
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not delete the user."),
    });
  }
}
