import { CommonModule } from "@angular/common";
import { ChangeDetectorRef, Component, OnInit } from "@angular/core";
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from "@angular/forms";
import { SessionService } from "../../services/session.service";
import { SnackbarService } from "../../services/snackbar.service";
import { UserService } from "../../services/user.service";

@Component({
    selector: "app-account",
    templateUrl: "./account.component.html",
    imports: [CommonModule, FormsModule, ReactiveFormsModule]
})
export class AccountComponent implements OnInit {
  email = "";
  profileForm: FormGroup;
  passwordForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private userService: UserService,
    private snackbar: SnackbarService,
    private sessionService: SessionService,
    private cdr: ChangeDetectorRef
  ) {
    this.profileForm = this.fb.group({
      firstName: ["", Validators.required],
      lastName: ["", Validators.required],
    });
    this.passwordForm = this.fb.group(
      {
        currentPassword: ["", Validators.required],
        newPassword: ["", [Validators.required, Validators.minLength(6)]],
        confirmPassword: ["", Validators.required],
      },
      { validators: form => (form.value.newPassword === form.value.confirmPassword ? null : { mismatch: true }) }
    );
  }

  ngOnInit(): void {
    this.userService.getProfile().subscribe({
      next: ({ email, firstName, lastName }) => {
        this.email = email;
        this.profileForm.setValue({ firstName, lastName });
        this.cdr.detectChanges();
      },
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not load your account."),
    });
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      return;
    }
    this.userService.updateProfile(this.profileForm.value).subscribe({
      next: () => this.snackbar.showMessage("Profile updated."),
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not update your profile."),
    });
  }

  changePassword(): void {
    if (this.passwordForm.invalid) {
      return;
    }
    const { currentPassword, newPassword } = this.passwordForm.value;
    this.userService.changePassword({ currentPassword, newPassword }).subscribe({
      next: ({ token }) => {
        this.sessionService.setToken(token); // the old token stopped working
        this.passwordForm.reset();
        this.cdr.detectChanges();
        this.snackbar.showMessage("Password changed.");
      },
      error: error => this.snackbar.showMessage(error.error?.message ?? "Could not change your password."),
    });
  }
}
