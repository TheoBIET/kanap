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

export interface CreateProfileInput {
  name: string;
  avatar?: string;
  pin?: string;
  is_admin: boolean;
  avatar_style?: string;
  avatar_seed?: string;
  hide_adult?: boolean;
  accent_color?: string;
}

export interface UpdateProfileInput {
  id: number;
  name?: string;
  avatar?: string;
  pin?: string;
  avatar_style?: string;
  avatar_seed?: string;
  hide_adult?: boolean;
  accent_color?: string;
}

export interface CreateSourceInput {
  name: string;
  url: string;
  username: string;
  password: string;
}

export interface UpdateSourceInput {
  id: number;
  name?: string;
  url?: string;
  username?: string;
  password?: string;
}
