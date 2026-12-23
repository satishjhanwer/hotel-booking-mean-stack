import { Routes } from "@angular/router";

import { AdminGuard } from "./guards/admin.guard";
import { HomeComponent } from "./components/home/home.component";
import { AuthGuard } from "./guards/auth.guard";

// Every page but the first loads its code when it is opened, which keeps the initial bundle small
export const routes: Routes = [
  { path: "", component: HomeComponent },
  { path: "login", loadComponent: () => import("./components/login/login.component").then(m => m.LoginComponent) },
  { path: "register", loadComponent: () => import("./components/register/register.component").then(m => m.RegisterComponent) },
  { path: "reset-password", loadComponent: () => import("./components/password-reset/password-reset.component").then(m => m.PasswordResetComponent) },
  { path: "admin", loadComponent: () => import("./components/admin/admin.component").then(m => m.AdminComponent), canActivate: [AdminGuard] },
  { path: "profile", loadComponent: () => import("./components/profile/profile.component").then(m => m.ProfileComponent), canActivate: [AuthGuard] },
  { path: "account", loadComponent: () => import("./components/account/account.component").then(m => m.AccountComponent), canActivate: [AuthGuard] },
  { path: "book-hotel/:id", loadComponent: () => import("./components/booking/booking.component").then(m => m.BookingComponent), canActivate: [AuthGuard] },
  { path: "**", loadComponent: () => import("./components/not-found/not-found.component").then(m => m.NotFoundComponent) },
];
