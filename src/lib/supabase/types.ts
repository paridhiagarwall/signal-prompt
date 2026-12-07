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
          updated_at: string;
        };
        Insert: {
          user_id: string;
          default_target_model?: string;
          default_category?: string;
          default_detail?: string;
          theme?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["user_preferences"]["Insert"]>;
        Relationships: [];
      };
      user_provider_keys: {
        Row: {
          user_id: string;
          provider_id: string;
          key_ciphertext: string;
          key_last4: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          provider_id: string;
          key_ciphertext: string;
          key_last4: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["user_provider_keys"]["Insert"]>;
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          user_id: string;
          razorpay_order_id: string;
          razorpay_payment_id: string | null;
          amount: number;
          currency: string;
          receipt: string;
          status: string;
          plan_id: string | null;
          billing_cycle: string | null;
          created_at: string;
          verified_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          razorpay_order_id: string;
          razorpay_payment_id?: string | null;
          amount: number;
          currency?: string;
          receipt: string;
          status?: string;
          plan_id?: string | null;
          billing_cycle?: string | null;
          created_at?: string;
          verified_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["payments"]["Insert"]>;
        Relationships: [];
      };
      user_plans: {
        Row: {
          user_id: string;
          plan_id: string;
          started_at: string;
          expires_at: string;
          billing_cycle: string;
          updated_at: string;
          razorpay_subscription_id: string | null;
          auto_renews: boolean;
          cancel_at_period_end: boolean;
        };
        Insert: {
          user_id: string;
          plan_id: string;
          started_at?: string;
          expires_at: string;
          billing_cycle?: string;
          updated_at?: string;
          razorpay_subscription_id?: string | null;
          auto_renews?: boolean;
          cancel_at_period_end?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["user_plans"]["Insert"]>;
        Relationships: [];
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          razorpay_subscription_id: string;
          razorpay_plan_id: string;
          plan_id: string;
          billing_cycle: string;
          status: string;
          current_period_end: string | null;
          cancel_at_period_end: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          razorpay_subscription_id: string;
          razorpay_plan_id: string;
          plan_id: string;
          billing_cycle: string;
          status?: string;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["subscriptions"]["Insert"]>;
        Relationships: [];
      };
      generation_log: {
        Row: {
          id: string;
          user_id: string;
          created_at: string;
          cost_usd: number | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          created_at?: string;
          cost_usd?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["generation_log"]["Insert"]>;
        Relationships: [];
      };
      teams: {
        Row: {
          id: string;
          name: string;
          owner_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          owner_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["teams"]["Insert"]>;
        Relationships: [];
      };
      team_members: {
        Row: {
          team_id: string;
          user_id: string;
          role: "owner" | "member";
          created_at: string;
        };
        Insert: {
          team_id: string;
          user_id: string;
          role?: "owner" | "member";
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["team_members"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey";
            columns: ["team_id"];
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      team_invites: {
        Row: {
          id: string;
          team_id: string;
          email: string;
          token: string;
          invited_by: string;
          created_at: string;
          accepted_at: string | null;
        };
        Insert: {
          id?: string;
          team_id: string;
          email: string;
          token?: string;
          invited_by: string;
          created_at?: string;
          accepted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["team_invites"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      delete_own_account: {
        Args: Record<string, never>;
        Returns: void;
      };
      get_team_invite: {
        Args: { p_token: string };
        Returns: { team_name: string; email: string; already_member: boolean; valid: boolean }[];
      };
      accept_team_invite: {
        Args: { p_token: string };
        Returns: string;
      };
      get_team_members: {
        Args: { p_team_id: string };
        Returns: { member_user_id: string; email: string; role: "owner" | "member"; joined_at: string }[];
      };
    };
  };
}
