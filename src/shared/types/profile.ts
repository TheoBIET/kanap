export interface Profile {
  id: number;
  name: string;
  avatar: string | null;
  is_admin: boolean;
  has_pin: boolean;
  created_at: string;
  avatar_style: string;
  avatar_seed: string;
  hide_adult: boolean;
  accent_color: string;
}

export interface Source {
  id: number;
  name: string;
  url: string;
  username: string;
  created_at: string;
}

export interface ProfileSource extends Source {
  is_active: boolean;
}
