export type Role = "admin" | "user";

export interface Profile {
  id: string;
  email: string;
  role: Role;
}

/** Account as shown on the admin page. */
export interface ManagedUser {
  id: string;
  email: string;
  role: Role;
  created_at: string;
  last_sign_in_at: string | null;
}
