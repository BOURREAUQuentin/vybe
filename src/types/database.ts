export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      artists: {
        Row: {
          created_at: string
          description: string | null
          external_id: string | null
          genre_id: string | null
          id: string
          image_url: string | null
          is_hidden: boolean
          name: string
          source: Database["public"]["Enums"]["data_source"]
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          external_id?: string | null
          genre_id?: string | null
          id?: string
          image_url?: string | null
          is_hidden?: boolean
          name: string
          source: Database["public"]["Enums"]["data_source"]
          updated_at?: string
          url?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          external_id?: string | null
          genre_id?: string | null
          id?: string
          image_url?: string | null
          is_hidden?: boolean
          name?: string
          source?: Database["public"]["Enums"]["data_source"]
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "artists_genre_id_fkey"
            columns: ["genre_id"]
            isOneToOne: false
            referencedRelation: "genres"
            referencedColumns: ["id"]
          },
        ]
      }
      cities: {
        Row: {
          country_code: string
          created_at: string
          id: string
          image_credit: string | null
          image_path: string | null
          image_source_url: string | null
          is_user_created: boolean
          latitude: number | null
          longitude: number | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string
          created_at?: string
          id?: string
          image_credit?: string | null
          image_path?: string | null
          image_source_url?: string | null
          is_user_created?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          updated_at?: string
        }
        Update: {
          country_code?: string
          created_at?: string
          id?: string
          image_credit?: string | null
          image_path?: string | null
          image_source_url?: string | null
          is_user_created?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      event_artists: {
        Row: {
          artist_id: string
          created_at: string
          event_id: string
          position: number
          role: Database["public"]["Enums"]["artist_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          event_id: string
          position?: number
          role?: Database["public"]["Enums"]["artist_role"]
          updated_at?: string
        }
        Update: {
          artist_id?: string
          created_at?: string
          event_id?: string
          position?: number
          role?: Database["public"]["Enums"]["artist_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_artists_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "artists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_artists_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_changes: {
        Row: {
          created_at: string
          detected_at: string
          event_id: string
          id: string
          new_starts_at: string
          new_status: Database["public"]["Enums"]["event_status"]
          old_starts_at: string | null
          old_status: Database["public"]["Enums"]["event_status"] | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detected_at?: string
          event_id: string
          id?: string
          new_starts_at: string
          new_status: Database["public"]["Enums"]["event_status"]
          old_starts_at?: string | null
          old_status?: Database["public"]["Enums"]["event_status"] | null
        }
        Update: {
          created_at?: string
          detected_at?: string
          event_id?: string
          id?: string
          new_starts_at?: string
          new_status?: Database["public"]["Enums"]["event_status"]
          old_starts_at?: string | null
          old_status?: Database["public"]["Enums"]["event_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "event_changes_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          external_id: string | null
          genre_id: string | null
          id: string
          image_url: string | null
          is_hidden: boolean
          last_seen_at: string | null
          missed_syncs: number
          name: string
          on_sale_at: string | null
          price_max: number | null
          price_min: number | null
          source: Database["public"]["Enums"]["data_source"]
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          ticket_url: string | null
          time_tba: boolean
          timezone: string
          type: Database["public"]["Enums"]["event_type"]
          updated_at: string
          venue_id: string | null
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          external_id?: string | null
          genre_id?: string | null
          id?: string
          image_url?: string | null
          is_hidden?: boolean
          last_seen_at?: string | null
          missed_syncs?: number
          name: string
          on_sale_at?: string | null
          price_max?: number | null
          price_min?: number | null
          source: Database["public"]["Enums"]["data_source"]
          starts_at: string
          status?: Database["public"]["Enums"]["event_status"]
          ticket_url?: string | null
          time_tba?: boolean
          timezone?: string
          type?: Database["public"]["Enums"]["event_type"]
          updated_at?: string
          venue_id?: string | null
          withdrawn_at?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          external_id?: string | null
          genre_id?: string | null
          id?: string
          image_url?: string | null
          is_hidden?: boolean
          last_seen_at?: string | null
          missed_syncs?: number
          name?: string
          on_sale_at?: string | null
          price_max?: number | null
          price_min?: number | null
          source?: Database["public"]["Enums"]["data_source"]
          starts_at?: string
          status?: Database["public"]["Enums"]["event_status"]
          ticket_url?: string | null
          time_tba?: boolean
          timezone?: string
          type?: Database["public"]["Enums"]["event_type"]
          updated_at?: string
          venue_id?: string | null
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_genre_id_fkey"
            columns: ["genre_id"]
            isOneToOne: false
            referencedRelation: "genres"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      genre_mappings: {
        Row: {
          created_at: string
          external_genre: string
          external_sub_genre: string | null
          genre_id: string
          id: string
          source: Database["public"]["Enums"]["data_source"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_genre: string
          external_sub_genre?: string | null
          genre_id: string
          id?: string
          source: Database["public"]["Enums"]["data_source"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          external_genre?: string
          external_sub_genre?: string | null
          genre_id?: string
          id?: string
          source?: Database["public"]["Enums"]["data_source"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "genre_mappings_genre_id_fkey"
            columns: ["genre_id"]
            isOneToOne: false
            referencedRelation: "genres"
            referencedColumns: ["id"]
          },
        ]
      }
      genres: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_log: {
        Row: {
          body: string | null
          created_at: string
          detail: string
          error: string | null
          event_id: string
          id: string
          kind: Database["public"]["Enums"]["notification_kind"]
          push_ticket_id: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["notification_status"]
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          detail?: string
          error?: string | null
          event_id: string
          id?: string
          kind: Database["public"]["Enums"]["notification_kind"]
          push_ticket_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          detail?: string
          error?: string | null
          event_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["notification_kind"]
          push_ticket_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_log_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_runs: {
        Row: {
          created_at: string
          errors: NonNullable<Json>
          failed: number
          finished_at: string | null
          forced: boolean
          id: string
          messages: number
          receipts_checked: number
          send_hour: boolean
          sent: number
          skipped: number
          started_at: string
          tokens_removed: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          errors?: NonNullable<Json>
          failed?: number
          finished_at?: string | null
          forced?: boolean
          id?: string
          messages?: number
          receipts_checked?: number
          send_hour?: boolean
          sent?: number
          skipped?: number
          started_at?: string
          tokens_removed?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          errors?: NonNullable<Json>
          failed?: number
          finished_at?: string | null
          forced?: boolean
          id?: string
          messages?: number
          receipts_checked?: number
          send_hour?: boolean
          sent?: number
          skipped?: number
          started_at?: string
          tokens_removed?: number
          updated_at?: string
        }
        Relationships: []
      }
      push_tickets: {
        Row: {
          created_at: string
          ticket_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ticket_id: string
          token: string
        }
        Update: {
          created_at?: string
          ticket_id?: string
          token?: string
        }
        Relationships: []
      }
      sync_runs: {
        Row: {
          api_calls: number
          changes: NonNullable<Json>
          created_at: string
          errors: NonNullable<Json>
          events_changed: number
          events_created: number
          events_purged: number
          events_removed: number
          events_updated: number
          finished_at: string | null
          id: string
          notifications_queued: Json | null
          source: Database["public"]["Enums"]["data_source"]
          started_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_calls?: number
          changes?: NonNullable<Json>
          created_at?: string
          errors?: NonNullable<Json>
          events_changed?: number
          events_created?: number
          events_purged?: number
          events_removed?: number
          events_updated?: number
          finished_at?: string | null
          id?: string
          notifications_queued?: Json | null
          source: Database["public"]["Enums"]["data_source"]
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          api_calls?: number
          changes?: NonNullable<Json>
          created_at?: string
          errors?: NonNullable<Json>
          events_changed?: number
          events_created?: number
          events_purged?: number
          events_removed?: number
          events_updated?: number
          finished_at?: string | null
          id?: string
          notifications_queued?: Json | null
          source?: Database["public"]["Enums"]["data_source"]
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_artist_follows: {
        Row: {
          artist_id: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          artist_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_artist_follows_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "artists"
            referencedColumns: ["id"]
          },
        ]
      }
      user_contributions: {
        Row: {
          artist_id: string | null
          city_id: string | null
          created_at: string
          event_id: string | null
          id: string
          kind: string
          updated_at: string
          user_id: string
          venue_id: string | null
        }
        ComputedFields: never
        Insert: {
          artist_id?: string | null
          city_id?: string | null
          created_at?: string
          event_id?: string | null
          id?: string
          kind: string
          updated_at?: string
          user_id: string
          venue_id?: string | null
        }
        Update: {
          artist_id?: string | null
          city_id?: string | null
          created_at?: string
          event_id?: string | null
          id?: string
          kind?: string
          updated_at?: string
          user_id?: string
          venue_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_contributions_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "artists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_contributions_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_contributions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_contributions_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      user_events: {
        Row: {
          created_at: string
          event_id: string
          id: string
          status: Database["public"]["Enums"]["user_event_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          status?: Database["public"]["Enums"]["user_event_status"]
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          status?: Database["public"]["Enums"]["user_event_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_events_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      user_favorite_cities: {
        Row: {
          city_id: string
          created_at: string
          id: string
          is_main: boolean
          radius_km: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city_id: string
          created_at?: string
          id?: string
          is_main?: boolean
          radius_km?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          city_id?: string
          created_at?: string
          id?: string
          is_main?: boolean
          radius_km?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_favorite_cities_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      user_genre_preferences: {
        Row: {
          created_at: string
          genre_id: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          genre_id: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          genre_id?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_genre_preferences_genre_id_fkey"
            columns: ["genre_id"]
            isOneToOne: false
            referencedRelation: "genres"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notification_settings: {
        Row: {
          created_at: string
          favorite_city: boolean
          favorite_venue: boolean
          followed_artist: boolean
          id: string
          reminder: boolean
          updated_at: string
          user_id: string
          wishlist_change: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          favorite_city?: boolean
          favorite_venue?: boolean
          followed_artist?: boolean
          id?: string
          reminder?: boolean
          updated_at?: string
          user_id?: string
          wishlist_change?: boolean
        }
        Update: {
          created_at?: string
          favorite_city?: boolean
          favorite_venue?: boolean
          followed_artist?: boolean
          id?: string
          reminder?: boolean
          updated_at?: string
          user_id?: string
          wishlist_change?: boolean
        }
        Relationships: []
      }
      user_push_tokens: {
        Row: {
          created_at: string
          id: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          platform: string
          token: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_venue_follows: {
        Row: {
          created_at: string
          id: string
          updated_at: string
          user_id: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
          venue_id: string
        }
        Update: {
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_venue_follows_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venues: {
        Row: {
          address: string | null
          city_id: string
          created_at: string
          external_id: string | null
          id: string
          is_hidden: boolean
          latitude: number | null
          longitude: number | null
          name: string
          postal_code: string | null
          source: Database["public"]["Enums"]["data_source"]
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city_id: string
          created_at?: string
          external_id?: string | null
          id?: string
          is_hidden?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          postal_code?: string | null
          source: Database["public"]["Enums"]["data_source"]
          updated_at?: string
          url?: string | null
        }
        Update: {
          address?: string | null
          city_id?: string
          created_at?: string
          external_id?: string | null
          id?: string
          is_hidden?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          postal_code?: string | null
          source?: Database["public"]["Enums"]["data_source"]
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "venues_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_past_concert: {
        Args: {
          p_artist_id?: string
          p_artist_name?: string
          p_city_id?: string
          p_city_name?: string
          p_date: string
          p_venue_id?: string
          p_venue_name?: string
        }
        Returns: Json
      }
      can_edit_my_concert: { Args: { p_event_id: string }; Returns: boolean }
      city_event_counts: {
        Args: { p_limit?: number }
        Returns: {
          event_count: number
          fallback_image_url: string
          id: string
          image_path: string
          name: string
        }[]
      }
      clean_name: { Args: { value: string }; Returns: string }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      delete_my_concert: { Args: { p_event_id: string }; Returns: undefined }
      discover_featured: {
        Args: { p_genre_slug?: string; p_limit?: number }
        Returns: {
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          external_id: string | null
          genre_id: string | null
          id: string
          image_url: string | null
          is_hidden: boolean
          last_seen_at: string | null
          missed_syncs: number
          name: string
          on_sale_at: string | null
          price_max: number | null
          price_min: number | null
          source: Database["public"]["Enums"]["data_source"]
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          ticket_url: string | null
          time_tba: boolean
          timezone: string
          type: Database["public"]["Enums"]["event_type"]
          updated_at: string
          venue_id: string | null
          withdrawn_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      discover_this_week: {
        Args: { p_limit?: number; p_priority_slug?: string }
        Returns: {
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          external_id: string | null
          genre_id: string | null
          id: string
          image_url: string | null
          is_hidden: boolean
          last_seen_at: string | null
          missed_syncs: number
          name: string
          on_sale_at: string | null
          price_max: number | null
          price_min: number | null
          source: Database["public"]["Enums"]["data_source"]
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          ticket_url: string | null
          time_tba: boolean
          timezone: string
          type: Database["public"]["Enums"]["event_type"]
          updated_at: string
          venue_id: string | null
          withdrawn_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      distance_km: {
        Args: { lat1: number; lat2: number; lon1: number; lon2: number }
        Returns: number
      }
      filter_events: {
        Args: {
          p_city_id?: string
          p_from?: string
          p_genre_ids?: string[]
          p_latitude?: number
          p_longitude?: number
          p_radius_km?: number
          p_to?: string
        }
        Returns: {
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          external_id: string | null
          genre_id: string | null
          id: string
          image_url: string | null
          is_hidden: boolean
          last_seen_at: string | null
          missed_syncs: number
          name: string
          on_sale_at: string | null
          price_max: number | null
          price_min: number | null
          source: Database["public"]["Enums"]["data_source"]
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          ticket_url: string | null
          time_tba: boolean
          timezone: string
          type: Database["public"]["Enums"]["event_type"]
          updated_at: string
          venue_id: string | null
          withdrawn_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      finish_ticketmaster_sync: {
        Args: {
          p_complete: boolean
          p_now?: string
          p_seen_at: string
          p_until: string
        }
        Returns: Json
      }
      genre_event_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          event_count: number
          id: string
          name: string
          slug: string
        }[]
      }
      import_ticketmaster_events: {
        Args: { p_events: Json; p_seen_at?: string }
        Returns: Json
      }
      is_in_my_wishlist: { Args: { p_event_id: string }; Returns: boolean }
      my_favorite_city_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_favorite_venue_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      my_followed_artist_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      name_key: { Args: { value: string }; Returns: string }
      normalize_search: { Args: { value: string }; Returns: string }
      notification_batch: { Args: { p_now?: string }; Returns: Json }
      past_concert_daily_limit: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      purge_unused_user_content: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      queue_notifications: {
        Args: { p_now?: string; p_since: string }
        Returns: Json
      }
      queue_reminders: { Args: { p_now?: string }; Returns: Json }
      register_push_token: {
        Args: { p_platform: string; p_token: string }
        Returns: undefined
      }
      resolve_genre: {
        Args: {
          p_genre: string
          p_source: Database["public"]["Enums"]["data_source"]
          p_sub_genre: string
        }
        Returns: string
      }
      search_artists: {
        Args: { search_query: string }
        Returns: {
          created_at: string
          description: string | null
          external_id: string | null
          genre_id: string | null
          id: string
          image_url: string | null
          is_hidden: boolean
          name: string
          source: Database["public"]["Enums"]["data_source"]
          updated_at: string
          url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "artists"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_cities: {
        Args: { search_query: string }
        Returns: {
          country_code: string
          created_at: string
          id: string
          image_credit: string | null
          image_path: string | null
          image_source_url: string | null
          is_user_created: boolean
          latitude: number | null
          longitude: number | null
          name: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "cities"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_events: {
        Args: { search_query: string }
        Returns: {
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          external_id: string | null
          genre_id: string | null
          id: string
          image_url: string | null
          is_hidden: boolean
          last_seen_at: string | null
          missed_syncs: number
          name: string
          on_sale_at: string | null
          price_max: number | null
          price_min: number | null
          source: Database["public"]["Enums"]["data_source"]
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          ticket_url: string | null
          time_tba: boolean
          timezone: string
          type: Database["public"]["Enums"]["event_type"]
          updated_at: string
          venue_id: string | null
          withdrawn_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_history_artists: {
        Args: { search_query: string }
        Returns: {
          created_at: string
          description: string | null
          external_id: string | null
          genre_id: string | null
          id: string
          image_url: string | null
          is_hidden: boolean
          name: string
          source: Database["public"]["Enums"]["data_source"]
          updated_at: string
          url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "artists"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_history_cities: {
        Args: { search_query: string }
        Returns: {
          country_code: string
          created_at: string
          id: string
          image_credit: string | null
          image_path: string | null
          image_source_url: string | null
          is_user_created: boolean
          latitude: number | null
          longitude: number | null
          name: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "cities"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_history_venues: {
        Args: { p_city_id: string; search_query?: string }
        Returns: {
          address: string | null
          city_id: string
          created_at: string
          external_id: string | null
          id: string
          is_hidden: boolean
          latitude: number | null
          longitude: number | null
          name: string
          postal_code: string | null
          source: Database["public"]["Enums"]["data_source"]
          updated_at: string
          url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "venues"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_past_concerts: {
        Args: { p_artist_id: string; p_city_id?: string; p_date?: string }
        Returns: {
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          external_id: string | null
          genre_id: string | null
          id: string
          image_url: string | null
          is_hidden: boolean
          last_seen_at: string | null
          missed_syncs: number
          name: string
          on_sale_at: string | null
          price_max: number | null
          price_min: number | null
          source: Database["public"]["Enums"]["data_source"]
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          ticket_url: string | null
          time_tba: boolean
          timezone: string
          type: Database["public"]["Enums"]["event_type"]
          updated_at: string
          venue_id: string | null
          withdrawn_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_pattern: { Args: { search_query: string }; Returns: string }
      search_venues: {
        Args: { search_query: string }
        Returns: {
          address: string | null
          city_id: string
          created_at: string
          external_id: string | null
          id: string
          is_hidden: boolean
          latitude: number | null
          longitude: number | null
          name: string
          postal_code: string | null
          source: Database["public"]["Enums"]["data_source"]
          updated_at: string
          url: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "venues"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_words: { Args: { search_query: string }; Returns: string[] }
      set_main_city: {
        Args: { p_city_id: string; p_radius_km?: number }
        Returns: undefined
      }
      top_artists: {
        Args: { p_limit?: number }
        Returns: {
          event_count: number
          id: string
          image_url: string
          name: string
        }[]
      }
      trigger_send_notifications: {
        Args: { p_force?: boolean }
        Returns: number
      }
      trigger_ticketmaster_sync: {
        Args: { p_months?: number }
        Returns: number
      }
      update_my_concert: {
        Args: {
          p_artist_id?: string
          p_artist_name?: string
          p_city_id?: string
          p_city_name?: string
          p_date: string
          p_event_id: string
          p_venue_id?: string
          p_venue_name?: string
        }
        Returns: Json
      }
      wants_notification: {
        Args: {
          p_kind: Database["public"]["Enums"]["notification_kind"]
          p_user_id: string
        }
        Returns: boolean
      }
      word_pattern: { Args: { word: string }; Returns: string }
    }
    Enums: {
      artist_role: "headliner" | "support" | "guest" | "co_headliner"
      data_source: "demo" | "ticketmaster" | "user"
      event_status:
        | "announced"
        | "on_sale"
        | "sold_out"
        | "postponed"
        | "cancelled"
        | "past"
      event_type: "concert" | "festival"
      notification_kind:
        | "followed_artist"
        | "favorite_city"
        | "favorite_venue"
        | "wishlist_change"
        | "reminder"
      notification_status: "pending" | "sent" | "failed" | "skipped"
      user_event_status: "wishlist" | "going" | "attended"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      artist_role: ["headliner", "support", "guest", "co_headliner"],
      data_source: ["demo", "ticketmaster", "user"],
      event_status: [
        "announced",
        "on_sale",
        "sold_out",
        "postponed",
        "cancelled",
        "past",
      ],
      event_type: ["concert", "festival"],
      notification_kind: [
        "followed_artist",
        "favorite_city",
        "favorite_venue",
        "wishlist_change",
        "reminder",
      ],
      notification_status: ["pending", "sent", "failed", "skipped"],
      user_event_status: ["wishlist", "going", "attended"],
    },
  },
} as const
