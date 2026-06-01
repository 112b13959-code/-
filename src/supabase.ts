/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createClient } from "@supabase/supabase-js";
import { Patient, Consultation } from "./types";

// Detect public environmental variables
const SUPABASE_URL = (((import.meta as any).env || {}).VITE_SUPABASE_URL || "").trim();
const SUPABASE_ANON_KEY = (((import.meta as any).env || {}).VITE_SUPABASE_ANON_KEY || "").trim();

export const isSupabaseConfigured =
  SUPABASE_URL !== "" &&
  SUPABASE_ANON_KEY !== "" &&
  !SUPABASE_URL.includes("YOUR_") &&
  !SUPABASE_ANON_KEY.includes("YOUR_");

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

// Real clinical SQL instructions list for user to paste into their Supabase SQL editor
export const SUPABASE_SQL_SETUP = `-- CareBridge FHIR Telemedicine Database Schema Setup
-- Run this in your Supabase SQL Editor:

-- 1. Create Profiles Table (Patients & Staff)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  name TEXT NOT NULL,
  national_id TEXT UNIQUE,
  birth_date DATE,
  gender TEXT CHECK (gender IN ('male', 'female', 'other')),
  phone_number TEXT,
  insurance_card_number TEXT,
  role TEXT DEFAULT 'patient' CHECK (role IN ('patient', 'staff')) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Create Appointments Table (FHIR Encounter integration)
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id TEXT NOT NULL,
  patient_name TEXT NOT NULL,
  symptoms TEXT NOT NULL,
  blood_pressure TEXT,
  heart_rate TEXT,
  temperature TEXT,
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'active', 'completed', 'cancelled')) NOT NULL,
  notes TEXT,
  prescription TEXT,
  fhir_patient_json TEXT,
  fhir_encounter_json TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- Simple permissive policies for demonstration and development convenience
CREATE POLICY "Public Read Profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Auth Insert Projects" ON public.profiles FOR INSERT WITH CHECK (true);
CREATE POLICY "Auth Update Self Profiles" ON public.profiles FOR UPDATE USING (true);

CREATE POLICY "Public Appointments Access" ON public.appointments FOR ALL USING (true);
`;

// Local fallback keys
const FALLBACK_USERS_KEY = "carebridge_local_users";
const FALLBACK_SESSION_KEY = "carebridge_local_session";
const FALLBACK_PROFILE_KEY = "carebridge_local_profile";
const FALLBACK_APPOINTMENTS_KEY = "carebridge_local_appointments";
const FALLBACK_STORAGE_KEY = "carebridge_local_storage";

// Standard Memory Event Subscriptions
type RealtimeCallback = (payload: any) => void;
const listeners = new Set<RealtimeCallback>();

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === FALLBACK_APPOINTMENTS_KEY || e.key === FALLBACK_PROFILE_KEY) {
      listeners.forEach((fn) => fn({ event: "UPDATE", timestamp: Date.now() }));
    }
  });
}

const notifyRealtimeListeners = () => {
  listeners.forEach((fn) => fn({ event: "MUTATION", timestamp: Date.now() }));
};

// High-fidelity fallback interface
export const CareBridgeDB = {
  // --------- AUTHENTICATION SERVICE ---------
  async signUp(email: string, pass: string, meta: { name: string; role: string; nationalId?: string }): Promise<any> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: pass,
        options: {
          data: {
            name: meta.name,
            role: meta.role,
          },
        },
      });
      if (error) throw error;

      if (data?.user) {
        // Upsert into profile
        const { error: profileError } = await supabase.from("profiles").upsert({
          id: data.user.id,
          name: meta.name,
          role: meta.role,
          national_id: meta.nationalId || "",
          updated_at: new Date().toISOString(),
        });
        if (profileError) console.error("Profile saving error:", profileError);
      }
      return data;
    } else {
      const users = JSON.parse(localStorage.getItem(FALLBACK_USERS_KEY) || "[]");
      if (users.some((u: any) => u.email === email)) {
        throw new Error("此 Email 帳號已被註冊。");
      }

      const newUser = {
        id: "usr-" + Math.random().toString(36).substr(2, 9),
        email,
        password: pass,
        name: meta.name,
        role: meta.role,
        nationalId: meta.nationalId || "",
        createdAt: new Date().toISOString(),
      };

      users.push(newUser);
      localStorage.setItem(FALLBACK_USERS_KEY, JSON.stringify(users));

      // Simulate profile
      const profile = {
        id: newUser.id,
        name: newUser.name,
        national_id: newUser.nationalId,
        role: newUser.role,
        gender: "male",
        birth_date: "1995-01-01",
      };
      
      localStorage.setItem(FALLBACK_SESSION_KEY, JSON.stringify(newUser));
      localStorage.setItem(FALLBACK_PROFILE_KEY, JSON.stringify(profile));
      return { user: newUser };
    }
  },

  async signIn(email: string, pass: string): Promise<any> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: pass,
      });
      if (error) throw error;
      return data;
    } else {
      const users = JSON.parse(localStorage.getItem(FALLBACK_USERS_KEY) || "[]");
      const user = users.find((u: any) => u.email === email && u.password === pass);
      if (!user) {
        throw new Error("帳號密碼不正確，或該帳號尚未註冊。");
      }

      const profile = {
        id: user.id,
        name: user.name,
        national_id: user.nationalId,
        role: user.role,
        birth_date: "1995-01-01",
        gender: "male",
      };

      localStorage.setItem(FALLBACK_SESSION_KEY, JSON.stringify(user));
      localStorage.setItem(FALLBACK_PROFILE_KEY, JSON.stringify(profile));
      return { user };
    }
  },

  async signOut(): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem(FALLBACK_SESSION_KEY);
      localStorage.removeItem(FALLBACK_PROFILE_KEY);
    }
  },

  async getCurrentUser(): Promise<any> {
    if (isSupabaseConfigured && supabase) {
      const { data: { user } } = await supabase.auth.getUser();
      return user;
    } else {
      const session = localStorage.getItem(FALLBACK_SESSION_KEY);
      return session ? JSON.parse(session) : null;
    }
  },

  // --------- PROFILE MANAGEMENT ---------
  async getProfile(userId: string): Promise<any> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();
      if (error) return null;
      return data;
    } else {
      const profile = localStorage.getItem(FALLBACK_PROFILE_KEY);
      return profile ? JSON.parse(profile) : null;
    }
  },

  async updateProfile(userId: string, profileData: any): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from("profiles")
        .upsert({ id: userId, ...profileData, updated_at: new Date().toISOString() });
      if (error) throw error;
    } else {
      localStorage.setItem(FALLBACK_PROFILE_KEY, JSON.stringify(profileData));
      notifyRealtimeListeners();
    }
  },

  // --------- APPOINTMENTS / CLINIC ENCOUNTERS ---------
  async getAppointments(): Promise<any[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    } else {
      return JSON.parse(localStorage.getItem(FALLBACK_APPOINTMENTS_KEY) || "[]");
    }
  },

  async saveAppointment(appt: any): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from("appointments").upsert(appt);
      if (error) throw error;
    } else {
      const appts = JSON.parse(localStorage.getItem(FALLBACK_APPOINTMENTS_KEY) || "[]");
      const idx = appts.findIndex((a: any) => a.id === appt.id);
      if (idx >= 0) {
        appts[idx] = { ...appts[idx], ...appt, updated_at: new Date().toISOString() };
      } else {
        appts.unshift({ ...appt, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
      }
      localStorage.setItem(FALLBACK_APPOINTMENTS_KEY, JSON.stringify(appts));
      notifyRealtimeListeners();
    }
  },

  async updateAppointmentStatus(id: string, updates: any): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from("appointments")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    } else {
      const appts = JSON.parse(localStorage.getItem(FALLBACK_APPOINTMENTS_KEY) || "[]");
      const idx = appts.findIndex((a: any) => a.id === id);
      if (idx >= 0) {
        appts[idx] = { ...appts[idx], ...updates, updated_at: new Date().toISOString() };
        localStorage.setItem(FALLBACK_APPOINTMENTS_KEY, JSON.stringify(appts));
        notifyRealtimeListeners();
      }
    }
  },

  // --------- REALTIME SYNC LISTENER ---------
  subscribeAppointments(callback: () => void): () => void {
    if (isSupabaseConfigured && supabase) {
      const channel = supabase
        .channel("appointments-live-changes")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "appointments" },
          () => {
            callback();
          }
        )
        .subscribe();
      return () => {
        supabase.removeChannel(channel);
      };
    } else {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    }
  },

  // --------- STORAGE SIMULATION ---------
  async uploadFile(bucket: string, path: string, base64Data: string): Promise<string> {
    if (isSupabaseConfigured && supabase) {
      // Decode base64 to Blob 
      const matches = base64Data.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-+.]+);base64,(.+)$/);
      let blob = null;
      if (matches) {
        const mimeType = matches[1];
        const raw = window.atob(matches[2]);
        const u8 = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) {
          u8[i] = raw.charCodeAt(i);
        }
        blob = new Blob([u8], { type: mimeType });
      } else {
        const raw = window.atob(base64Data);
        const u8 = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) {
          u8[i] = raw.charCodeAt(i);
        }
        blob = new Blob([u8], { type: "image/png" });
      }

      // Check if bucket exists, or just try to upload
      const { data, error } = await supabase.storage
        .from(bucket)
        .upload(path, blob, { upsert: true });

      if (error) {
        console.warn("Please make sure bucket exists in your Supabase storage before uploading files. Logging error: ", error.message);
        throw error;
      }
      
      const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(path);
      return publicUrl;
    } else {
      // Emulate and store base64 inside local storage representing digital card files
      const storageObj = JSON.parse(localStorage.getItem(FALLBACK_STORAGE_KEY) || "{}");
      storageObj[`${bucket}/${path}`] = base64Data;
      localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(storageObj));
      return base64Data; // Return direct reference for sandbox preview
    }
  }
};
