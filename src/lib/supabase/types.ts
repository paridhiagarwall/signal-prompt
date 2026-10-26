/**
 * Hand-written to match supabase/migrations/0001_init.sql, in the shape postgrest-js's
 * generic client expects (Row/Insert/Update/Relationships per table). If the schema
 * changes, update this file to match (no live project link in this environment to
 * generate it from `supabase gen types typescript`).
 */
export interface Database {
  public: {
    Tables: {
      prompts: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          category: string;
          target_model: string;
          detail: string;
          markdown: string;
          sections: unknown;
          source_refs: unknown;
          warnings: unknown;
          mode: string;
          version: number;
          project_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          category: string;
          target_model: string;
          detail: string;
          markdown: string;
          sections?: unknown;
          source_refs?: unknown;
          warnings?: unknown;
          mode?: string;
          version?: number;
          project_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["prompts"]["Insert"]>;
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["projects"]["Insert"]>;
        Relationships: [];
      };
      project_memory: {
        Row: {
          id: string;
          project_id: string;
          user_id: string;
          content: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          user_id: string;
          content: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["project_memory"]["Insert"]>;
        Relationships: [];
      };
      prompt_versions: {
        Row: {
          id: string;
          prompt_id: string;
          user_id: string;
          version: number;
          markdown: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          prompt_id: string;
          user_id: string;
          version: number;
          markdown: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["prompt_versions"]["Insert"]>;
        Relationships: [];
      };
      user_preferences: {
        Row: {
          user_id: string;
          default_target_model: string;
          default_category: string;
          default_detail: string;
          theme: string;
          provider_id: string | null;
          provider_api_key_ciphertext: string | null;
          provider_api_key_last4: string | null;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          default_target_model?: string;
          default_category?: string;
          default_detail?: string;
          theme?: string;
          provider_id?: string | null;
          provider_api_key_ciphertext?: string | null;
          provider_api_key_last4?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["user_preferences"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      delete_own_account: {
        Args: Record<string, never>;
        Returns: void;
      };
    };
  };
}
