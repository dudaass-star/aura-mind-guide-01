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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_billing_provider_snapshots: {
        Row: {
          fetched_at: string
          id: string
          installments: NonNullable<Json>
          provider: string
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          id: string
          installments?: NonNullable<Json>
          provider: string
        }
        Update: {
          fetched_at?: string
          id?: string
          installments?: NonNullable<Json>
          provider?: string
        }
        Relationships: []
      }
      admin_forecast_ad_spend: {
        Row: {
          amount_cents: number
          month: string
          non_sales_cents: number
          observation: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          month: string
          non_sales_cents?: number
          observation?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          month?: string
          non_sales_cents?: number
          observation?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      admin_forecast_baseline_snapshots: {
        Row: {
          computed_at: string
          day: string
          duration_ms: number
          payload: NonNullable<Json>
          rpc_version: number
        }
        ComputedFields: never
        Insert: {
          computed_at: string
          day: string
          duration_ms: number
          payload: NonNullable<Json>
          rpc_version: number
        }
        Update: {
          computed_at?: string
          day?: string
          duration_ms?: number
          payload?: NonNullable<Json>
          rpc_version?: number
        }
        Relationships: []
      }
      admin_forecast_business_assumptions: {
        Row: {
          card_fee_fixed_cents: number | null
          card_fee_percent: number | null
          fixed_costs_cents: number | null
          id: boolean
          pix_fee_fixed_cents: number | null
          pix_fee_percent: number | null
          tax_percent: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_fee_fixed_cents?: number | null
          card_fee_percent?: number | null
          fixed_costs_cents?: number | null
          id?: boolean
          pix_fee_fixed_cents?: number | null
          pix_fee_percent?: number | null
          tax_percent?: number | null
          updated_at?: string
        }
        Update: {
          card_fee_fixed_cents?: number | null
          card_fee_percent?: number | null
          fixed_costs_cents?: number | null
          id?: boolean
          pix_fee_fixed_cents?: number | null
          pix_fee_percent?: number | null
          tax_percent?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      admin_metrics_daily: {
        Row: {
          computed_at: string
          day: string
          metrics_version: number
          paying_subscribers: number
          reconciliation_complete: boolean
          recurring_brl: number
          recurring_contracts: number
        }
        ComputedFields: never
        Insert: {
          computed_at: string
          day: string
          metrics_version: number
          paying_subscribers: number
          reconciliation_complete: boolean
          recurring_brl: number
          recurring_contracts: number
        }
        Update: {
          computed_at?: string
          day?: string
          metrics_version?: number
          paying_subscribers?: number
          reconciliation_complete?: boolean
          recurring_brl?: number
          recurring_contracts?: number
        }
        Relationships: []
      }
      admin_metrics_snapshots: {
        Row: {
          compute_ms: number | null
          computed_at: string
          date_from: string
          date_to: string
          payload: NonNullable<Json>
          window_key: string
        }
        ComputedFields: never
        Insert: {
          compute_ms?: number | null
          computed_at?: string
          date_from: string
          date_to: string
          payload: NonNullable<Json>
          window_key: string
        }
        Update: {
          compute_ms?: number | null
          computed_at?: string
          date_from?: string
          date_to?: string
          payload?: NonNullable<Json>
          window_key?: string
        }
        Relationships: []
      }
      admin_page_metrics_daily: {
        Row: {
          ad: number
          card_clicked: number
          card_declined: number
          card_mounted: number
          card_paid: number
          checkout: number
          computed_at: string
          coverage_complete: boolean
          cta: number
          day: string
          engaged: number
          humans: number
          metrics_version: number
          mobile: number
          observed_events: number
          page: string
          paid: number
          pix_abandoned: number
          pix_copied: number
          pix_generated: number
          pix_modal: number
          pix_paid: number
          registered: number
          scroll50: number
          suspicious: number
          type: string
        }
        ComputedFields: never
        Insert: {
          ad?: number
          card_clicked?: number
          card_declined?: number
          card_mounted?: number
          card_paid?: number
          checkout?: number
          computed_at?: string
          coverage_complete?: boolean
          cta?: number
          day: string
          engaged?: number
          humans?: number
          metrics_version?: number
          mobile?: number
          observed_events?: number
          page: string
          paid?: number
          pix_abandoned?: number
          pix_copied?: number
          pix_generated?: number
          pix_modal?: number
          pix_paid?: number
          registered?: number
          scroll50?: number
          suspicious?: number
          type: string
        }
        Update: {
          ad?: number
          card_clicked?: number
          card_declined?: number
          card_mounted?: number
          card_paid?: number
          checkout?: number
          computed_at?: string
          coverage_complete?: boolean
          cta?: number
          day?: string
          engaged?: number
          humans?: number
          metrics_version?: number
          mobile?: number
          observed_events?: number
          page?: string
          paid?: number
          pix_abandoned?: number
          pix_copied?: number
          pix_generated?: number
          pix_modal?: number
          pix_paid?: number
          registered?: number
          scroll50?: number
          suspicious?: number
          type?: string
        }
        Relationships: []
      }
      admin_page_metrics_daily_versions: {
        Row: {
          ad: number
          card_clicked: number
          card_declined: number
          card_mounted: number
          card_paid: number
          checkout: number
          computed_at: string
          coverage_complete: boolean
          cta: number
          day: string
          engaged: number
          humans: number
          metrics_version: number
          mobile: number
          observed_events: number
          page: string
          paid: number
          pix_abandoned: number
          pix_copied: number
          pix_generated: number
          pix_modal: number
          pix_paid: number
          registered: number
          scroll50: number
          suspicious: number
          type: string
        }
        ComputedFields: never
        Insert: {
          ad?: number
          card_clicked?: number
          card_declined?: number
          card_mounted?: number
          card_paid?: number
          checkout?: number
          computed_at?: string
          coverage_complete?: boolean
          cta?: number
          day: string
          engaged?: number
          humans?: number
          metrics_version?: number
          mobile?: number
          observed_events?: number
          page: string
          paid?: number
          pix_abandoned?: number
          pix_copied?: number
          pix_generated?: number
          pix_modal?: number
          pix_paid?: number
          registered?: number
          scroll50?: number
          suspicious?: number
          type: string
        }
        Update: {
          ad?: number
          card_clicked?: number
          card_declined?: number
          card_mounted?: number
          card_paid?: number
          checkout?: number
          computed_at?: string
          coverage_complete?: boolean
          cta?: number
          day?: string
          engaged?: number
          humans?: number
          metrics_version?: number
          mobile?: number
          observed_events?: number
          page?: string
          paid?: number
          pix_abandoned?: number
          pix_copied?: number
          pix_generated?: number
          pix_modal?: number
          pix_paid?: number
          registered?: number
          scroll50?: number
          suspicious?: number
          type?: string
        }
        Relationships: []
      }
      annual_upgrade_offers: {
        Row: {
          created_at: string
          cycle_key: string
          dismissed_at: string | null
          expires_at: string
          id: string
          plan: string
          push_due_at: string
          push_status: string
          trigger_kind: string
          user_id: string
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cycle_key: string
          dismissed_at?: string | null
          expires_at: string
          id?: string
          plan: string
          push_due_at: string
          push_status?: string
          trigger_kind: string
          user_id: string
          viewed_at?: string | null
        }
        Update: {
          created_at?: string
          cycle_key?: string
          dismissed_at?: string | null
          expires_at?: string
          id?: string
          plan?: string
          push_due_at?: string
          push_status?: string
          trigger_kind?: string
          user_id?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "annual_upgrade_offers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      annual_upgrade_states: {
        Row: {
          dismissed_count: number
          last_offered_at: string | null
          last_push_at: string | null
          last_push_cycle: string | null
          suppressed_until: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dismissed_count?: number
          last_offered_at?: string | null
          last_push_at?: string | null
          last_push_cycle?: string | null
          suppressed_until?: string | null
          user_id: string
        }
        Update: {
          dismissed_count?: number
          last_offered_at?: string | null
          last_push_at?: string | null
          last_push_cycle?: string | null
          suppressed_until?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "annual_upgrade_states_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      asaas_payments: {
        Row: {
          amount_cents: number
          asaas_customer_id: string
          asaas_payment_id: string
          asaas_subscription_id: string | null
          billing_period: string
          created_at: string
          customer_cpf: string
          customer_email: string
          customer_name: string
          customer_phone: string | null
          fbc: string | null
          fbp: string | null
          ga_client_id: string | null
          id: string
          invoice_url: string | null
          is_trial: boolean
          paid_at: string | null
          payment_method: string
          pix_copy_paste: string | null
          pix_expires_at: string | null
          pix_qr_code: string | null
          plan: string
          raw_payload: Json | null
          status: string
          updated_at: string
          user_id: string | null
          whatsapp_recovery_15min_sent_at: string | null
          whatsapp_recovery_24h_sent_at: string | null
          whatsapp_recovery_last_error: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          asaas_customer_id: string
          asaas_payment_id: string
          asaas_subscription_id?: string | null
          billing_period: string
          created_at?: string
          customer_cpf: string
          customer_email: string
          customer_name: string
          customer_phone?: string | null
          fbc?: string | null
          fbp?: string | null
          ga_client_id?: string | null
          id?: string
          invoice_url?: string | null
          is_trial?: boolean
          paid_at?: string | null
          payment_method?: string
          pix_copy_paste?: string | null
          pix_expires_at?: string | null
          pix_qr_code?: string | null
          plan: string
          raw_payload?: Json | null
          status?: string
          updated_at?: string
          user_id?: string | null
          whatsapp_recovery_15min_sent_at?: string | null
          whatsapp_recovery_24h_sent_at?: string | null
          whatsapp_recovery_last_error?: string | null
        }
        Update: {
          amount_cents?: number
          asaas_customer_id?: string
          asaas_payment_id?: string
          asaas_subscription_id?: string | null
          billing_period?: string
          created_at?: string
          customer_cpf?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string | null
          fbc?: string | null
          fbp?: string | null
          ga_client_id?: string | null
          id?: string
          invoice_url?: string | null
          is_trial?: boolean
          paid_at?: string | null
          payment_method?: string
          pix_copy_paste?: string | null
          pix_expires_at?: string | null
          pix_qr_code?: string | null
          plan?: string
          raw_payload?: Json | null
          status?: string
          updated_at?: string
          user_id?: string | null
          whatsapp_recovery_15min_sent_at?: string | null
          whatsapp_recovery_24h_sent_at?: string | null
          whatsapp_recovery_last_error?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asaas_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      asaas_pix_authorizations: {
        Row: {
          activated_at: string | null
          asaas_authorization_id: string
          asaas_customer_id: string
          asaas_subscription_id: string | null
          autodebit_alert_sent_at: string | null
          billing_period: string
          cancellation_reason: string | null
          cancelled_at: string | null
          contract_id: string
          created_at: string
          customer_cpf: string | null
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          fbc: string | null
          fbp: string | null
          finish_date: string | null
          frequency: string
          ga_client_id: string | null
          id: string
          is_trial: boolean
          last_synced_at: string | null
          plan: string
          qr_encoded_image: string | null
          qr_expires_at: string | null
          qr_payload: string | null
          raw_payload: Json | null
          reauth_link_sent_at: string | null
          reauth_notified_at: string | null
          recovery_email_2_sent_at: string | null
          recovery_email_sent_at: string | null
          replaced_by_authorization_id: string | null
          start_date: string
          status: string
          trial_value_cents: number | null
          updated_at: string
          user_id: string | null
          value_cents: number
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          asaas_authorization_id: string
          asaas_customer_id: string
          asaas_subscription_id?: string | null
          autodebit_alert_sent_at?: string | null
          billing_period: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          contract_id: string
          created_at?: string
          customer_cpf?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          fbc?: string | null
          fbp?: string | null
          finish_date?: string | null
          frequency: string
          ga_client_id?: string | null
          id?: string
          is_trial?: boolean
          last_synced_at?: string | null
          plan: string
          qr_encoded_image?: string | null
          qr_expires_at?: string | null
          qr_payload?: string | null
          raw_payload?: Json | null
          reauth_link_sent_at?: string | null
          reauth_notified_at?: string | null
          recovery_email_2_sent_at?: string | null
          recovery_email_sent_at?: string | null
          replaced_by_authorization_id?: string | null
          start_date: string
          status?: string
          trial_value_cents?: number | null
          updated_at?: string
          user_id?: string | null
          value_cents: number
        }
        Update: {
          activated_at?: string | null
          asaas_authorization_id?: string
          asaas_customer_id?: string
          asaas_subscription_id?: string | null
          autodebit_alert_sent_at?: string | null
          billing_period?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          contract_id?: string
          created_at?: string
          customer_cpf?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          fbc?: string | null
          fbp?: string | null
          finish_date?: string | null
          frequency?: string
          ga_client_id?: string | null
          id?: string
          is_trial?: boolean
          last_synced_at?: string | null
          plan?: string
          qr_encoded_image?: string | null
          qr_expires_at?: string | null
          qr_payload?: string | null
          raw_payload?: Json | null
          reauth_link_sent_at?: string | null
          reauth_notified_at?: string | null
          recovery_email_2_sent_at?: string | null
          recovery_email_sent_at?: string | null
          replaced_by_authorization_id?: string | null
          start_date?: string
          status?: string
          trial_value_cents?: number | null
          updated_at?: string
          user_id?: string | null
          value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "asaas_pix_authorizations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      aura_response_state: {
        Row: {
          is_responding: boolean | null
          last_user_context: Json | null
          last_user_message_id: string | null
          owner_token: string | null
          pending_content: string | null
          pending_context: string | null
          pending_expires_at: string | null
          processed_user_message_id: string | null
          response_started_at: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_responding?: boolean | null
          last_user_context?: Json | null
          last_user_message_id?: string | null
          owner_token?: string | null
          pending_content?: string | null
          pending_context?: string | null
          pending_expires_at?: string | null
          processed_user_message_id?: string | null
          response_started_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          is_responding?: boolean | null
          last_user_context?: Json | null
          last_user_message_id?: string | null
          owner_token?: string | null
          pending_content?: string | null
          pending_context?: string | null
          pending_expires_at?: string | null
          processed_user_message_id?: string | null
          response_started_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      blog_clusters: {
        Row: {
          created_at: string
          cta_copy: string
          description: string | null
          display_order: number
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cta_copy: string
          description?: string | null
          display_order?: number
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          cta_copy?: string
          description?: string | null
          display_order?: number
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      blog_posts: {
        Row: {
          cluster_id: string | null
          content_md: string
          cover_alt: string | null
          cover_url: string | null
          created_at: string
          excerpt: string
          faq: NonNullable<Json>
          id: string
          is_pillar: boolean
          json_ld: NonNullable<Json>
          meta_description: string
          meta_title: string
          published_at: string | null
          reading_minutes: number
          slug: string
          status: string
          tags: string[]
          title: string
          updated_at: string
          word_count: number
        }
        ComputedFields: never
        Insert: {
          cluster_id?: string | null
          content_md: string
          cover_alt?: string | null
          cover_url?: string | null
          created_at?: string
          excerpt: string
          faq?: NonNullable<Json>
          id?: string
          is_pillar?: boolean
          json_ld?: NonNullable<Json>
          meta_description: string
          meta_title: string
          published_at?: string | null
          reading_minutes?: number
          slug: string
          status?: string
          tags?: string[]
          title: string
          updated_at?: string
          word_count?: number
        }
        Update: {
          cluster_id?: string | null
          content_md?: string
          cover_alt?: string | null
          cover_url?: string | null
          created_at?: string
          excerpt?: string
          faq?: NonNullable<Json>
          id?: string
          is_pillar?: boolean
          json_ld?: NonNullable<Json>
          meta_description?: string
          meta_title?: string
          published_at?: string | null
          reading_minutes?: number
          slug?: string
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
          word_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "blog_posts_cluster_id_fkey"
            columns: ["cluster_id"]
            isOneToOne: false
            referencedRelation: "blog_clusters"
            referencedColumns: ["id"]
          },
        ]
      }
      cancellation_feedback: {
        Row: {
          action_taken: string
          created_at: string
          gateway: string | null
          id: string
          offer_id: string | null
          pause_until: string | null
          phone: string
          reason: string
          reason_detail: string | null
          save_offer_accepted: boolean | null
          save_tier: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_taken: string
          created_at?: string
          gateway?: string | null
          id?: string
          offer_id?: string | null
          pause_until?: string | null
          phone: string
          reason: string
          reason_detail?: string | null
          save_offer_accepted?: boolean | null
          save_tier?: string | null
          user_id?: string | null
        }
        Update: {
          action_taken?: string
          created_at?: string
          gateway?: string | null
          id?: string
          offer_id?: string | null
          pause_until?: string | null
          phone?: string
          reason?: string
          reason_detail?: string | null
          save_offer_accepted?: boolean | null
          save_tier?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cancellation_feedback_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "retention_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_response_recovery: {
        Row: {
          attempts: number
          client_message_id: string
          created_at: string
          expires_at: string
          id: string
          last_error: string | null
          lease_until: string | null
          next_attempt_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          client_message_id: string
          created_at?: string
          expires_at?: string
          id?: string
          last_error?: string | null
          lease_until?: string | null
          next_attempt_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          client_message_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          last_error?: string | null
          lease_until?: string | null
          next_attempt_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_turn_metrics: {
        Row: {
          channel: string
          client_message_id: string
          client_sent_at: string | null
          completed_at: string | null
          created_at: string
          error_code: string | null
          first_response_at: string | null
          id: string
          model: string | null
          performance_breakdown: NonNullable<Json>
          processing_started_at: string | null
          server_received_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          client_message_id: string
          client_sent_at?: string | null
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          first_response_at?: string | null
          id?: string
          model?: string | null
          performance_breakdown?: NonNullable<Json>
          processing_started_at?: string | null
          server_received_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          channel?: string
          client_message_id?: string
          client_sent_at?: string | null
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          first_response_at?: string | null
          id?: string
          model?: string | null
          performance_breakdown?: NonNullable<Json>
          processing_started_at?: string | null
          server_received_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      checkins: {
        Row: {
          created_at: string | null
          energy: number | null
          id: string
          mood: number | null
          notes: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          energy?: number | null
          id?: string
          mood?: number | null
          notes?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          energy?: number | null
          id?: string
          mood?: number | null
          notes?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      checkout_access_claims: {
        Row: {
          billing: string
          checkout_session_id: string | null
          consumed_at: string | null
          created_at: string
          email: string
          expires_at: string
          gateway: string
          id: string
          name: string | null
          paid_at: string | null
          phone: string
          plan: string
          profile_id: string | null
          provider_reference: string | null
          status: string
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing: string
          checkout_session_id?: string | null
          consumed_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          gateway: string
          id?: string
          name?: string | null
          paid_at?: string | null
          phone: string
          plan: string
          profile_id?: string | null
          provider_reference?: string | null
          status?: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          billing?: string
          checkout_session_id?: string | null
          consumed_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          gateway?: string
          id?: string
          name?: string | null
          paid_at?: string | null
          phone?: string
          plan?: string
          profile_id?: string | null
          provider_reference?: string | null
          status?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkout_access_claims_checkout_session_id_fkey"
            columns: ["checkout_session_id"]
            isOneToOne: false
            referencedRelation: "checkout_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkout_access_claims_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      checkout_funnel_events: {
        Row: {
          anon_session_id: string | null
          billing: string | null
          created_at: string
          detail: string | null
          id: string
          meta: Json | null
          payment_method: string | null
          plan: string | null
          step: string
        }
        ComputedFields: never
        Insert: {
          anon_session_id?: string | null
          billing?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          meta?: Json | null
          payment_method?: string | null
          plan?: string | null
          step: string
        }
        Update: {
          anon_session_id?: string | null
          billing?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          meta?: Json | null
          payment_method?: string | null
          plan?: string | null
          step?: string
        }
        Relationships: []
      }
      checkout_recovery_attempts: {
        Row: {
          checkout_session_id: string
          created_at: string
          error_message: string | null
          id: string
          phone_normalized: string | null
          phone_raw: string | null
          provider_response: Json | null
          status: string
        }
        ComputedFields: never
        Insert: {
          checkout_session_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          phone_normalized?: string | null
          phone_raw?: string | null
          provider_response?: Json | null
          status?: string
        }
        Update: {
          checkout_session_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          phone_normalized?: string | null
          phone_raw?: string | null
          provider_response?: Json | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkout_recovery_attempts_checkout_session_id_fkey"
            columns: ["checkout_session_id"]
            isOneToOne: false
            referencedRelation: "checkout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      checkout_sessions: {
        Row: {
          billing: string | null
          completed_at: string | null
          created_at: string
          email: string | null
          id: string
          name: string | null
          payment_method: string | null
          phone: string
          pix_copied_at: string | null
          plan: string | null
          recovery_attempts_count: number
          recovery_last_error: string | null
          recovery_sent: boolean
          recovery_sent_at: string | null
          recovery_stage: number
          recovery_stage1_sent_at: string | null
          recovery_stage2_sent_at: string | null
          recovery_stage3_sent_at: string | null
          sale_origin: Json | null
          status: string
          stripe_session_id: string | null
          wa_copiou_20min_sent_at: string | null
          wa_copiou_2h_sent_at: string | null
          wa_copiou_taster_sent_at: string | null
          whatsapp_recovery_15min_sent_at: string | null
          whatsapp_recovery_24h_sent_at: string | null
          whatsapp_recovery_last_error: string | null
        }
        ComputedFields: never
        Insert: {
          billing?: string | null
          completed_at?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string | null
          payment_method?: string | null
          phone: string
          pix_copied_at?: string | null
          plan?: string | null
          recovery_attempts_count?: number
          recovery_last_error?: string | null
          recovery_sent?: boolean
          recovery_sent_at?: string | null
          recovery_stage?: number
          recovery_stage1_sent_at?: string | null
          recovery_stage2_sent_at?: string | null
          recovery_stage3_sent_at?: string | null
          sale_origin?: Json | null
          status?: string
          stripe_session_id?: string | null
          wa_copiou_20min_sent_at?: string | null
          wa_copiou_2h_sent_at?: string | null
          wa_copiou_taster_sent_at?: string | null
          whatsapp_recovery_15min_sent_at?: string | null
          whatsapp_recovery_24h_sent_at?: string | null
          whatsapp_recovery_last_error?: string | null
        }
        Update: {
          billing?: string | null
          completed_at?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string | null
          payment_method?: string | null
          phone?: string
          pix_copied_at?: string | null
          plan?: string | null
          recovery_attempts_count?: number
          recovery_last_error?: string | null
          recovery_sent?: boolean
          recovery_sent_at?: string | null
          recovery_stage?: number
          recovery_stage1_sent_at?: string | null
          recovery_stage2_sent_at?: string | null
          recovery_stage3_sent_at?: string | null
          sale_origin?: Json | null
          status?: string
          stripe_session_id?: string | null
          wa_copiou_20min_sent_at?: string | null
          wa_copiou_2h_sent_at?: string | null
          wa_copiou_taster_sent_at?: string | null
          whatsapp_recovery_15min_sent_at?: string | null
          whatsapp_recovery_24h_sent_at?: string | null
          whatsapp_recovery_last_error?: string | null
        }
        Relationships: []
      }
      commitments: {
        Row: {
          commitment_status: string | null
          completed: boolean | null
          created_at: string | null
          description: string | null
          due_date: string | null
          follow_up_count: number | null
          id: string
          reminder_sent: boolean | null
          session_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          commitment_status?: string | null
          completed?: boolean | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          follow_up_count?: number | null
          id?: string
          reminder_sent?: boolean | null
          session_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          commitment_status?: string | null
          completed?: boolean | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          follow_up_count?: number | null
          id?: string
          reminder_sent?: boolean | null
          session_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commitments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commitments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      content_journeys: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          next_journey_id: string | null
          title: string
          topic: string
          total_episodes: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id: string
          is_active?: boolean | null
          next_journey_id?: string | null
          title: string
          topic: string
          total_episodes?: number
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          next_journey_id?: string | null
          title?: string
          topic?: string
          total_episodes?: number
        }
        Relationships: []
      }
      conversation_followups: {
        Row: {
          conversation_context: string | null
          created_at: string
          followup_count: number
          id: string
          last_followup_at: string | null
          last_reengagement_at: string | null
          last_user_message_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_context?: string | null
          created_at?: string
          followup_count?: number
          id?: string
          last_followup_at?: string | null
          last_reengagement_at?: string | null
          last_user_message_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_context?: string | null
          created_at?: string
          followup_count?: number
          id?: string
          last_followup_at?: string | null
          last_reengagement_at?: string | null
          last_user_message_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_user"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      data_erasure_audits: {
        Row: {
          admin_id: string | null
          counts: NonNullable<Json>
          id: string
          performed_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          counts?: NonNullable<Json>
          id?: string
          performed_at?: string
        }
        Update: {
          admin_id?: string | null
          counts?: NonNullable<Json>
          id?: string
          performed_at?: string
        }
        Relationships: []
      }
      data_retention_states: {
        Row: {
          first_observed_at: string
          manifest: NonNullable<Json>
          profile_id: string | null
          subject_key: string
        }
        ComputedFields: never
        Insert: {
          first_observed_at?: string
          manifest?: NonNullable<Json>
          profile_id?: string | null
          subject_key: string
        }
        Update: {
          first_observed_at?: string
          manifest?: NonNullable<Json>
          profile_id?: string | null
          subject_key?: string
        }
        Relationships: []
      }
      demo_access_invites: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          id: string
          last_used_at: string | null
          profile_id: string
          revoked_at: string | null
          token_hash: string
          updated_at: string
          use_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          last_used_at?: string | null
          profile_id: string
          revoked_at?: string | null
          token_hash: string
          updated_at?: string
          use_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          last_used_at?: string | null
          profile_id?: string
          revoked_at?: string | null
          token_hash?: string
          updated_at?: string
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "demo_access_invites_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dunning_attempts: {
        Row: {
          attempt_number: number | null
          channel: string | null
          created_at: string
          customer_id: string | null
          days_past_due: number | null
          delivery_status: string | null
          error_message: string | null
          error_stage: string | null
          event_id: string
          id: string
          invoice_id: string | null
          link_generated: boolean
          message_sid: string | null
          offer_accepted: boolean | null
          offer_id: string | null
          offer_tier: string | null
          offer_token_code: string | null
          payment_id: string | null
          phone_raw: string | null
          phone_resolved: string | null
          profile_found: boolean
          profile_user_id: string | null
          provider: string | null
          subscription_id: string | null
          template_sid: string | null
          whatsapp_sent: boolean
        }
        ComputedFields: never
        Insert: {
          attempt_number?: number | null
          channel?: string | null
          created_at?: string
          customer_id?: string | null
          days_past_due?: number | null
          delivery_status?: string | null
          error_message?: string | null
          error_stage?: string | null
          event_id: string
          id?: string
          invoice_id?: string | null
          link_generated?: boolean
          message_sid?: string | null
          offer_accepted?: boolean | null
          offer_id?: string | null
          offer_tier?: string | null
          offer_token_code?: string | null
          payment_id?: string | null
          phone_raw?: string | null
          phone_resolved?: string | null
          profile_found?: boolean
          profile_user_id?: string | null
          provider?: string | null
          subscription_id?: string | null
          template_sid?: string | null
          whatsapp_sent?: boolean
        }
        Update: {
          attempt_number?: number | null
          channel?: string | null
          created_at?: string
          customer_id?: string | null
          days_past_due?: number | null
          delivery_status?: string | null
          error_message?: string | null
          error_stage?: string | null
          event_id?: string
          id?: string
          invoice_id?: string | null
          link_generated?: boolean
          message_sid?: string | null
          offer_accepted?: boolean | null
          offer_id?: string | null
          offer_tier?: string | null
          offer_token_code?: string | null
          payment_id?: string | null
          phone_raw?: string | null
          phone_resolved?: string | null
          profile_found?: boolean
          profile_user_id?: string | null
          provider?: string | null
          subscription_id?: string | null
          template_sid?: string | null
          whatsapp_sent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "dunning_attempts_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "retention_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      editorial_calendar: {
        Row: {
          attempts: number
          blog_post_id: string | null
          briefing: string
          cluster_id: string
          created_at: string
          error_message: string | null
          id: string
          is_pillar: boolean
          keyword: string
          proposed_title: string
          requires_manual_review: boolean
          scheduled_for: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          blog_post_id?: string | null
          briefing: string
          cluster_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          is_pillar?: boolean
          keyword: string
          proposed_title: string
          requires_manual_review?: boolean
          scheduled_for: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          blog_post_id?: string | null
          briefing?: string
          cluster_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          is_pillar?: boolean
          keyword?: string
          proposed_title?: string
          requires_manual_review?: boolean
          scheduled_for?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "editorial_calendar_blog_post_id_fkey"
            columns: ["blog_post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "editorial_calendar_cluster_id_fkey"
            columns: ["cluster_id"]
            isOneToOne: false
            referencedRelation: "blog_clusters"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      failed_message_log: {
        Row: {
          content: string
          created_at: string
          error: string | null
          function_name: string
          id: string
          phone: string | null
          resolved: boolean
          retry_count: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          error?: string | null
          function_name?: string
          id?: string
          phone?: string | null
          resolved?: boolean
          retry_count?: number
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          error?: string | null
          function_name?: string
          id?: string
          phone?: string | null
          resolved?: boolean
          retry_count?: number
          user_id?: string | null
        }
        Relationships: []
      }
      gemini_cache: {
        Row: {
          cache_name: string
          created_at: string | null
          expires_at: string
          id: string
          model: string
          prompt_hash: string
        }
        ComputedFields: never
        Insert: {
          cache_name: string
          created_at?: string | null
          expires_at: string
          id?: string
          model: string
          prompt_hash: string
        }
        Update: {
          cache_name?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          model?: string
          prompt_hash?: string
        }
        Relationships: []
      }
      instagram_config: {
        Row: {
          comment_keywords: string[] | null
          comment_response_enabled: boolean
          daily_count: number
          dm_response_enabled: boolean
          id: number
          ig_account_id: string | null
          last_reset_date: string
          max_daily_responses: number
          meta_access_token: string | null
          page_id: string | null
          response_enabled: boolean
          token_expires_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment_keywords?: string[] | null
          comment_response_enabled?: boolean
          daily_count?: number
          dm_response_enabled?: boolean
          id?: number
          ig_account_id?: string | null
          last_reset_date?: string
          max_daily_responses?: number
          meta_access_token?: string | null
          page_id?: string | null
          response_enabled?: boolean
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          comment_keywords?: string[] | null
          comment_response_enabled?: boolean
          daily_count?: number
          dm_response_enabled?: boolean
          id?: number
          ig_account_id?: string | null
          last_reset_date?: string
          max_daily_responses?: number
          meta_access_token?: string | null
          page_id?: string | null
          response_enabled?: boolean
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      instagram_interactions: {
        Row: {
          comment_id: string | null
          created_at: string
          error_message: string | null
          id: string
          ig_user_id: string
          ig_username: string | null
          interaction_type: string
          original_text: string
          post_id: string | null
          responded: boolean
          response_text: string | null
          sentiment: string | null
        }
        ComputedFields: never
        Insert: {
          comment_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          ig_user_id: string
          ig_username?: string | null
          interaction_type: string
          original_text: string
          post_id?: string | null
          responded?: boolean
          response_text?: string | null
          sentiment?: string | null
        }
        Update: {
          comment_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          ig_user_id?: string
          ig_username?: string | null
          interaction_type?: string
          original_text?: string
          post_id?: string | null
          responded?: boolean
          response_text?: string | null
          sentiment?: string | null
        }
        Relationships: []
      }
      instance_health_logs: {
        Row: {
          alert_sent: boolean
          checked_at: string
          error_message: string | null
          id: string
          instance_id: string
          is_connected: boolean
          response_raw: Json | null
          smartphone_connected: boolean
        }
        ComputedFields: never
        Insert: {
          alert_sent?: boolean
          checked_at?: string
          error_message?: string | null
          id?: string
          instance_id: string
          is_connected?: boolean
          response_raw?: Json | null
          smartphone_connected?: boolean
        }
        Update: {
          alert_sent?: boolean
          checked_at?: string
          error_message?: string | null
          id?: string
          instance_id?: string
          is_connected?: boolean
          response_raw?: Json | null
          smartphone_connected?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "instance_health_logs_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      inter_pix_charges: {
        Row: {
          access_activated_at: string | null
          created_at: string
          cycle_index: number | null
          due_date: string
          e2e_id: string | null
          id: string
          id_rec: string
          last_error: string | null
          paid_at: string | null
          raw_payload: Json | null
          retry_count: number
          status: string
          txid: string
          updated_at: string
          user_id: string | null
          value_cents: number
        }
        ComputedFields: never
        Insert: {
          access_activated_at?: string | null
          created_at?: string
          cycle_index?: number | null
          due_date: string
          e2e_id?: string | null
          id?: string
          id_rec: string
          last_error?: string | null
          paid_at?: string | null
          raw_payload?: Json | null
          retry_count?: number
          status?: string
          txid: string
          updated_at?: string
          user_id?: string | null
          value_cents: number
        }
        Update: {
          access_activated_at?: string | null
          created_at?: string
          cycle_index?: number | null
          due_date?: string
          e2e_id?: string | null
          id?: string
          id_rec?: string
          last_error?: string | null
          paid_at?: string | null
          raw_payload?: Json | null
          retry_count?: number
          status?: string
          txid?: string
          updated_at?: string
          user_id?: string | null
          value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "inter_pix_charges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      inter_pix_recurrences: {
        Row: {
          access_granted_at: string | null
          authorization_url: string | null
          billing_period: string
          contract_id: string | null
          created_at: string
          creation_status: string
          customer_cpf: string | null
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          fbc: string | null
          fbp: string | null
          finish_date: string | null
          ga_client_id: string | null
          id: string
          id_rec: string | null
          id_solic_rec: string | null
          is_trial: boolean
          last_error: string | null
          next_charge_date: string | null
          periodicidade: string
          plan: string
          qr_encoded_image: string | null
          qr_expires_at: string | null
          qr_payload: string | null
          raw_payload: Json | null
          replaced_by_id_rec: string | null
          request_key: string | null
          start_date: string | null
          status: string
          trial_value_cents: number | null
          updated_at: string
          user_id: string | null
          value_cents: number
        }
        ComputedFields: never
        Insert: {
          access_granted_at?: string | null
          authorization_url?: string | null
          billing_period: string
          contract_id?: string | null
          created_at?: string
          creation_status?: string
          customer_cpf?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          fbc?: string | null
          fbp?: string | null
          finish_date?: string | null
          ga_client_id?: string | null
          id?: string
          id_rec?: string | null
          id_solic_rec?: string | null
          is_trial?: boolean
          last_error?: string | null
          next_charge_date?: string | null
          periodicidade: string
          plan: string
          qr_encoded_image?: string | null
          qr_expires_at?: string | null
          qr_payload?: string | null
          raw_payload?: Json | null
          replaced_by_id_rec?: string | null
          request_key?: string | null
          start_date?: string | null
          status?: string
          trial_value_cents?: number | null
          updated_at?: string
          user_id?: string | null
          value_cents: number
        }
        Update: {
          access_granted_at?: string | null
          authorization_url?: string | null
          billing_period?: string
          contract_id?: string | null
          created_at?: string
          creation_status?: string
          customer_cpf?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          fbc?: string | null
          fbp?: string | null
          finish_date?: string | null
          ga_client_id?: string | null
          id?: string
          id_rec?: string | null
          id_solic_rec?: string | null
          is_trial?: boolean
          last_error?: string | null
          next_charge_date?: string | null
          periodicidade?: string
          plan?: string
          qr_encoded_image?: string | null
          qr_expires_at?: string | null
          qr_payload?: string | null
          raw_payload?: Json | null
          replaced_by_id_rec?: string | null
          request_key?: string | null
          start_date?: string | null
          status?: string
          trial_value_cents?: number | null
          updated_at?: string
          user_id?: string | null
          value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "inter_pix_recurrences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      inter_webhook_events: {
        Row: {
          attempts: number
          created_at: string
          event_key: string
          id: string
          kind: string
          last_error: string | null
          payload: Json | null
          processed_at: string | null
          processing_started_at: string
          processing_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          event_key: string
          id?: string
          kind: string
          last_error?: string | null
          payload?: Json | null
          processed_at?: string | null
          processing_started_at?: string
          processing_status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          event_key?: string
          id?: string
          kind?: string
          last_error?: string | null
          payload?: Json | null
          processed_at?: string | null
          processing_started_at?: string
          processing_status?: string
          updated_at?: string
        }
        Relationships: []
      }
      journey_episode_progress: {
        Row: {
          completed_at: string | null
          created_at: string
          discussed_at: string | null
          episode_id: string
          episode_number: number
          id: string
          journey_id: string
          last_read_at: string | null
          opened_at: string | null
          progress_percent: number
          reflection_saved_at: string | null
          reflection_text: string | null
          released_at: string
          reminder_sent_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          discussed_at?: string | null
          episode_id: string
          episode_number: number
          id?: string
          journey_id: string
          last_read_at?: string | null
          opened_at?: string | null
          progress_percent?: number
          reflection_saved_at?: string | null
          reflection_text?: string | null
          released_at?: string
          reminder_sent_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          discussed_at?: string | null
          episode_id?: string
          episode_number?: number
          id?: string
          journey_id?: string
          last_read_at?: string | null
          opened_at?: string | null
          progress_percent?: number
          reflection_saved_at?: string | null
          reflection_text?: string | null
          released_at?: string
          reminder_sent_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journey_episode_progress_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "journey_episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journey_episode_progress_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "content_journeys"
            referencedColumns: ["id"]
          },
        ]
      }
      journey_episodes: {
        Row: {
          content_prompt: string
          context_prompt: string | null
          core_truth: string | null
          created_at: string | null
          episode_number: number
          essay_content: string | null
          hook_text: string
          hook_to_next: string | null
          id: string
          journey_id: string | null
          manifesto_lines: string[] | null
          progression_theme: string | null
          stage_title: string | null
          title: string
          tool_description: string | null
          tool_prompt: string | null
        }
        ComputedFields: never
        Insert: {
          content_prompt: string
          context_prompt?: string | null
          core_truth?: string | null
          created_at?: string | null
          episode_number: number
          essay_content?: string | null
          hook_text: string
          hook_to_next?: string | null
          id?: string
          journey_id?: string | null
          manifesto_lines?: string[] | null
          progression_theme?: string | null
          stage_title?: string | null
          title: string
          tool_description?: string | null
          tool_prompt?: string | null
        }
        Update: {
          content_prompt?: string
          context_prompt?: string | null
          core_truth?: string | null
          created_at?: string | null
          episode_number?: number
          essay_content?: string | null
          hook_text?: string
          hook_to_next?: string | null
          id?: string
          journey_id?: string | null
          manifesto_lines?: string[] | null
          progression_theme?: string | null
          stage_title?: string | null
          title?: string
          tool_description?: string | null
          tool_prompt?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journey_episodes_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "content_journeys"
            referencedColumns: ["id"]
          },
        ]
      }
      journey_reflection_feedback: {
        Row: {
          created_at: string
          id: string
          response: string
          source_id: string
          source_kind: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          response: string
          source_id: string
          source_kind: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          response?: string
          source_id?: string
          source_kind?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      meditation_audio_chunks: {
        Row: {
          chunk_index: number
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          id: string
          meditation_id: string
          status: string | null
          storage_path: string | null
          total_chunks: number
        }
        ComputedFields: never
        Insert: {
          chunk_index: number
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          meditation_id: string
          status?: string | null
          storage_path?: string | null
          total_chunks: number
        }
        Update: {
          chunk_index?: number
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          meditation_id?: string
          status?: string | null
          storage_path?: string | null
          total_chunks?: number
        }
        Relationships: []
      }
      meditation_audios: {
        Row: {
          duration_seconds: number | null
          generated_at: string | null
          id: string
          meditation_id: string
          public_url: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          duration_seconds?: number | null
          generated_at?: string | null
          id?: string
          meditation_id: string
          public_url: string
          storage_path: string
        }
        Update: {
          duration_seconds?: number | null
          generated_at?: string | null
          id?: string
          meditation_id?: string
          public_url?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "meditation_audios_meditation_id_fkey"
            columns: ["meditation_id"]
            isOneToOne: false
            referencedRelation: "meditations"
            referencedColumns: ["id"]
          },
        ]
      }
      meditations: {
        Row: {
          best_for: string | null
          category: string
          created_at: string | null
          description: string | null
          duration_seconds: number
          id: string
          is_active: boolean | null
          script: string
          title: string
          triggers: string[] | null
        }
        ComputedFields: never
        Insert: {
          best_for?: string | null
          category: string
          created_at?: string | null
          description?: string | null
          duration_seconds?: number
          id: string
          is_active?: boolean | null
          script: string
          title: string
          triggers?: string[] | null
        }
        Update: {
          best_for?: string | null
          category?: string
          created_at?: string | null
          description?: string | null
          duration_seconds?: number
          id?: string
          is_active?: boolean | null
          script?: string
          title?: string
          triggers?: string[] | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          audio_url: string | null
          channel: string
          client_message_id: string | null
          content: string
          created_at: string | null
          delivery_status: string
          id: string
          is_audio: boolean
          metadata: NonNullable<Json>
          role: string
          sequence_no: number
          source_message_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          channel?: string
          client_message_id?: string | null
          content: string
          created_at?: string | null
          delivery_status?: string
          id?: string
          is_audio?: boolean
          metadata?: NonNullable<Json>
          role: string
          sequence_no?: number
          source_message_id?: string | null
          user_id: string
        }
        Update: {
          audio_url?: string | null
          channel?: string
          client_message_id?: string | null
          content?: string
          created_at?: string | null
          delivery_status?: string
          id?: string
          is_audio?: boolean
          metadata?: NonNullable<Json>
          role?: string
          sequence_no?: number
          source_message_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      meta_capi_log: {
        Row: {
          created_at: string
          email_present: boolean | null
          event_id: string | null
          event_name: string
          external_id_present: boolean | null
          fbc_present: boolean | null
          fbp_present: boolean | null
          id: string
          is_first_purchase: boolean | null
          meta_error: string | null
          meta_fbtrace_id: string | null
          meta_status: number | null
          phone_present: boolean | null
          raw_response: Json | null
          request_value: number | null
          source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_present?: boolean | null
          event_id?: string | null
          event_name: string
          external_id_present?: boolean | null
          fbc_present?: boolean | null
          fbp_present?: boolean | null
          id?: string
          is_first_purchase?: boolean | null
          meta_error?: string | null
          meta_fbtrace_id?: string | null
          meta_status?: number | null
          phone_present?: boolean | null
          raw_response?: Json | null
          request_value?: number | null
          source?: string | null
        }
        Update: {
          created_at?: string
          email_present?: boolean | null
          event_id?: string | null
          event_name?: string
          external_id_present?: boolean | null
          fbc_present?: boolean | null
          fbp_present?: boolean | null
          id?: string
          is_first_purchase?: boolean | null
          meta_error?: string | null
          meta_fbtrace_id?: string | null
          meta_status?: number | null
          phone_present?: boolean | null
          raw_response?: Json | null
          request_value?: number | null
          source?: string | null
        }
        Relationships: []
      }
      meta_identity_cache: {
        Row: {
          created_at: string
          email: string | null
          external_id: string | null
          fbc: string | null
          fbp: string | null
          id: string
          last_source: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          external_id?: string | null
          fbc?: string | null
          fbp?: string | null
          id?: string
          last_source?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          external_id?: string | null
          fbc?: string | null
          fbp?: string | null
          id?: string
          last_source?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      monthly_letters: {
        Row: {
          created_at: string
          delivered_at: string | null
          id: string
          letter_month: string
          letter_text: string
          preview_text: string
          sent_at: string | null
          trigger_message_sid: string | null
          trigger_sent_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivered_at?: string | null
          id?: string
          letter_month: string
          letter_text: string
          preview_text: string
          sent_at?: string | null
          trigger_message_sid?: string | null
          trigger_sent_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delivered_at?: string | null
          id?: string
          letter_month?: string
          letter_text?: string
          preview_text?: string
          sent_at?: string | null
          trigger_message_sid?: string | null
          trigger_sent_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      monthly_reports: {
        Row: {
          analysis_text: string | null
          created_at: string
          id: string
          metrics_json: Json | null
          report_html: string | null
          report_month: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_text?: string | null
          created_at?: string
          id?: string
          metrics_json?: Json | null
          report_html?: string | null
          report_month: string
          user_id: string
        }
        Update: {
          analysis_text?: string | null
          created_at?: string
          id?: string
          metrics_json?: Json | null
          report_html?: string | null
          report_month?: string
          user_id?: string
        }
        Relationships: []
      }
      movement_members: {
        Row: {
          ambassador_since: string | null
          commitment_accepted_at: string
          created_at: string
          display_mode: string
          id: string
          public_name: string
          receive_updates: boolean
          referral_code: string
          show_achievements: boolean
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ambassador_since?: string | null
          commitment_accepted_at?: string
          created_at?: string
          display_mode?: string
          id?: string
          public_name: string
          receive_updates?: boolean
          referral_code?: string
          show_achievements?: boolean
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ambassador_since?: string | null
          commitment_accepted_at?: string
          created_at?: string
          display_mode?: string
          id?: string
          public_name?: string
          receive_updates?: boolean
          referral_code?: string
          show_achievements?: boolean
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      movement_recognitions: {
        Row: {
          body: string
          consent_decision: string
          consented_at: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          member_id: string
          published_at: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          consent_decision?: string
          consented_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          member_id: string
          published_at?: string | null
          status?: string
          title: string
        }
        Update: {
          body?: string
          consent_decision?: string
          consented_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          member_id?: string
          published_at?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "movement_recognitions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "movement_members"
            referencedColumns: ["id"]
          },
        ]
      }
      movement_referrals: {
        Row: {
          continued_at: string | null
          id: string
          invalid_reason: string | null
          is_valid: boolean
          member_id: string
          reached_at: string
          referred_user_id: string | null
          source: string
          started_at: string | null
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          continued_at?: string | null
          id?: string
          invalid_reason?: string | null
          is_valid?: boolean
          member_id: string
          reached_at?: string
          referred_user_id?: string | null
          source?: string
          started_at?: string | null
          visitor_hash: string
        }
        Update: {
          continued_at?: string | null
          id?: string
          invalid_reason?: string | null
          is_valid?: boolean
          member_id?: string
          reached_at?: string
          referred_user_id?: string | null
          source?: string
          started_at?: string | null
          visitor_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "movement_referrals_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "movement_members"
            referencedColumns: ["id"]
          },
        ]
      }
      movement_usage_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          session_hash: string
          surface: string
          user_id: string | null
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id: string
          metadata?: NonNullable<Json>
          session_hash: string
          surface: string
          user_id?: string | null
          visitor_hash: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          session_hash?: string
          surface?: string
          user_id?: string | null
          visitor_hash?: string
        }
        Relationships: []
      }
      notification_deliveries: {
        Row: {
          category: string
          conversion_type: string | null
          created_at: string
          expires_at: string | null
          fallback_after: string | null
          id: string
          idempotency_key: string
          metadata: NonNullable<Json>
          notification_type: string
          path: string | null
          priority: string
          scheduled_for: string | null
          selected_channel: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          conversion_type?: string | null
          created_at?: string
          expires_at?: string | null
          fallback_after?: string | null
          id?: string
          idempotency_key: string
          metadata?: NonNullable<Json>
          notification_type: string
          path?: string | null
          priority?: string
          scheduled_for?: string | null
          selected_channel?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          conversion_type?: string | null
          created_at?: string
          expires_at?: string | null
          fallback_after?: string | null
          id?: string
          idempotency_key?: string
          metadata?: NonNullable<Json>
          notification_type?: string
          path?: string | null
          priority?: string
          scheduled_for?: string | null
          selected_channel?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      plan_configs: {
        Row: {
          created_at: string
          daily_message_target: number
          id: string
          name: string
          plan_id: string
          price_monthly_cents: number
          session_duration_minutes: number
          sessions_per_month: number
          stripe_price_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_message_target?: number
          id?: string
          name: string
          plan_id: string
          price_monthly_cents: number
          session_duration_minutes?: number
          sessions_per_month?: number
          stripe_price_id: string
        }
        Update: {
          created_at?: string
          daily_message_target?: number
          id?: string
          name?: string
          plan_id?: string
          price_monthly_cents?: number
          session_duration_minutes?: number
          sessions_per_month?: number
          stripe_price_id?: string
        }
        Relationships: []
      }
      portal_access_requests: {
        Row: {
          action_hash: string | null
          created_at: string
          delivery_message_id: string | null
          delivery_provider: string | null
          destination: string
          email_hash: string | null
          expires_at: string
          id: string
          phone_hash: string
          profile_id: string | null
          sent_at: string | null
          status: string
          updated_at: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          action_hash?: string | null
          created_at?: string
          delivery_message_id?: string | null
          delivery_provider?: string | null
          destination?: string
          email_hash?: string | null
          expires_at?: string
          id?: string
          phone_hash: string
          profile_id?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          used_at?: string | null
        }
        Update: {
          action_hash?: string | null
          created_at?: string
          delivery_message_id?: string | null
          delivery_provider?: string | null
          destination?: string
          email_hash?: string | null
          expires_at?: string
          id?: string
          phone_hash?: string
          profile_id?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portal_access_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_value_events: {
        Row: {
          created_at: string
          event_type: string
          feature: string
          id: string
          metadata: NonNullable<Json>
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          feature: string
          id?: string
          metadata?: NonNullable<Json>
          source?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          feature?: string
          id?: string
          metadata?: NonNullable<Json>
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          asaas_customer_id: string | null
          audio_mirror_enabled: boolean
          audio_reset_date: string | null
          audio_seconds_used_this_month: number | null
          awaiting_time_capsule: string | null
          billing_cycle: string | null
          canceled_at: string | null
          capsule_prompt_count: number
          capsule_state_set_at: string | null
          card_gateway: string | null
          converted_at: string | null
          created_at: string | null
          current_episode: number | null
          current_journey_id: string | null
          current_session_id: string | null
          degustacao_converted_at: string | null
          degustacao_meditation_id: string | null
          degustacao_prayer_id: string | null
          degustacao_source: string | null
          degustacao_started_at: string | null
          do_not_disturb_until: string | null
          email: string | null
          expectations: string | null
          extractor_pending: boolean
          extractor_pending_at: string | null
          first_session_invite_attempts: number
          id: string
          journey_paused: boolean
          journey_selected_goal: string | null
          journeys_completed: number | null
          last_app_invite_sent_at: string | null
          last_checkin_sent_at: string | null
          last_content_sent_at: string | null
          last_interaction_closure_at: string | null
          last_interaction_closure_state: string | null
          last_message_date: string | null
          last_proactive_insight_at: string | null
          last_reactivation_sent: string | null
          last_user_message_at: string | null
          last_winback_reactive_sent_at: string | null
          main_challenges: string[] | null
          messages_reset_month: string | null
          messages_today: number | null
          messages_used_this_month: number
          name: string | null
          needs_schedule_setup: boolean | null
          onboarding_completed: boolean | null
          payment_failed_at: string | null
          pending_capsule_audio_url: string | null
          pending_first_session_invite: boolean
          pending_insight: string | null
          phone: string | null
          pix_consent_lost_at: string | null
          plan: string | null
          plan_expires_at: string | null
          plan_tier: string | null
          preferred_session_time: string | null
          preferred_support_style: string | null
          primary_topic: string | null
          promotional_push_disabled_at: string | null
          schedule_reminder_first_sent_at: string | null
          schedule_reminder_urgent_sent_at: string | null
          sessions_paused_until: string | null
          sessions_reset_date: string | null
          sessions_used_this_month: number | null
          status: string | null
          taster_closed_at: string | null
          taster_expires_at: string | null
          taster_offered_at: string | null
          taster_paid_at: string | null
          taster_session_id: string | null
          taster_source: string | null
          therapy_experience: string | null
          tier_limit_notified_month: string | null
          trial_aha_at_count: number | null
          trial_conversations_count: number
          trial_insight_sent_at: string | null
          trial_nudge_active: boolean | null
          trial_phase: string | null
          trial_started_at: string | null
          twilio_redirect_notice_sent_at: string | null
          updated_at: string | null
          upgrade_refusal_count: number
          upgrade_refusal_type: string | null
          upgrade_suggested_at: string | null
          user_id: string
          voice_mode: string
          voice_mode_set_at: string | null
          welcome_sent_at: string | null
          whatsapp_app_migration_sent_at: string | null
          whatsapp_app_redirect_count: number
          whatsapp_app_redirect_last_sent_at: string | null
          whatsapp_instance_id: string | null
          whatsapp_provider: string | null
          winback_d14_sent_at: string | null
          winback_d3_sent_at: string | null
          winback_d30_sent_at: string | null
          winback_opted_out_at: string | null
        }
        ComputedFields: never
        Insert: {
          asaas_customer_id?: string | null
          audio_mirror_enabled?: boolean
          audio_reset_date?: string | null
          audio_seconds_used_this_month?: number | null
          awaiting_time_capsule?: string | null
          billing_cycle?: string | null
          canceled_at?: string | null
          capsule_prompt_count?: number
          capsule_state_set_at?: string | null
          card_gateway?: string | null
          converted_at?: string | null
          created_at?: string | null
          current_episode?: number | null
          current_journey_id?: string | null
          current_session_id?: string | null
          degustacao_converted_at?: string | null
          degustacao_meditation_id?: string | null
          degustacao_prayer_id?: string | null
          degustacao_source?: string | null
          degustacao_started_at?: string | null
          do_not_disturb_until?: string | null
          email?: string | null
          expectations?: string | null
          extractor_pending?: boolean
          extractor_pending_at?: string | null
          first_session_invite_attempts?: number
          id?: string
          journey_paused?: boolean
          journey_selected_goal?: string | null
          journeys_completed?: number | null
          last_app_invite_sent_at?: string | null
          last_checkin_sent_at?: string | null
          last_content_sent_at?: string | null
          last_interaction_closure_at?: string | null
          last_interaction_closure_state?: string | null
          last_message_date?: string | null
          last_proactive_insight_at?: string | null
          last_reactivation_sent?: string | null
          last_user_message_at?: string | null
          last_winback_reactive_sent_at?: string | null
          main_challenges?: string[] | null
          messages_reset_month?: string | null
          messages_today?: number | null
          messages_used_this_month?: number
          name?: string | null
          needs_schedule_setup?: boolean | null
          onboarding_completed?: boolean | null
          payment_failed_at?: string | null
          pending_capsule_audio_url?: string | null
          pending_first_session_invite?: boolean
          pending_insight?: string | null
          phone?: string | null
          pix_consent_lost_at?: string | null
          plan?: string | null
          plan_expires_at?: string | null
          plan_tier?: string | null
          preferred_session_time?: string | null
          preferred_support_style?: string | null
          primary_topic?: string | null
          promotional_push_disabled_at?: string | null
          schedule_reminder_first_sent_at?: string | null
          schedule_reminder_urgent_sent_at?: string | null
          sessions_paused_until?: string | null
          sessions_reset_date?: string | null
          sessions_used_this_month?: number | null
          status?: string | null
          taster_closed_at?: string | null
          taster_expires_at?: string | null
          taster_offered_at?: string | null
          taster_paid_at?: string | null
          taster_session_id?: string | null
          taster_source?: string | null
          therapy_experience?: string | null
          tier_limit_notified_month?: string | null
          trial_aha_at_count?: number | null
          trial_conversations_count?: number
          trial_insight_sent_at?: string | null
          trial_nudge_active?: boolean | null
          trial_phase?: string | null
          trial_started_at?: string | null
          twilio_redirect_notice_sent_at?: string | null
          updated_at?: string | null
          upgrade_refusal_count?: number
          upgrade_refusal_type?: string | null
          upgrade_suggested_at?: string | null
          user_id: string
          voice_mode?: string
          voice_mode_set_at?: string | null
          welcome_sent_at?: string | null
          whatsapp_app_migration_sent_at?: string | null
          whatsapp_app_redirect_count?: number
          whatsapp_app_redirect_last_sent_at?: string | null
          whatsapp_instance_id?: string | null
          whatsapp_provider?: string | null
          winback_d14_sent_at?: string | null
          winback_d3_sent_at?: string | null
          winback_d30_sent_at?: string | null
          winback_opted_out_at?: string | null
        }
        Update: {
          asaas_customer_id?: string | null
          audio_mirror_enabled?: boolean
          audio_reset_date?: string | null
          audio_seconds_used_this_month?: number | null
          awaiting_time_capsule?: string | null
          billing_cycle?: string | null
          canceled_at?: string | null
          capsule_prompt_count?: number
          capsule_state_set_at?: string | null
          card_gateway?: string | null
          converted_at?: string | null
          created_at?: string | null
          current_episode?: number | null
          current_journey_id?: string | null
          current_session_id?: string | null
          degustacao_converted_at?: string | null
          degustacao_meditation_id?: string | null
          degustacao_prayer_id?: string | null
          degustacao_source?: string | null
          degustacao_started_at?: string | null
          do_not_disturb_until?: string | null
          email?: string | null
          expectations?: string | null
          extractor_pending?: boolean
          extractor_pending_at?: string | null
          first_session_invite_attempts?: number
          id?: string
          journey_paused?: boolean
          journey_selected_goal?: string | null
          journeys_completed?: number | null
          last_app_invite_sent_at?: string | null
          last_checkin_sent_at?: string | null
          last_content_sent_at?: string | null
          last_interaction_closure_at?: string | null
          last_interaction_closure_state?: string | null
          last_message_date?: string | null
          last_proactive_insight_at?: string | null
          last_reactivation_sent?: string | null
          last_user_message_at?: string | null
          last_winback_reactive_sent_at?: string | null
          main_challenges?: string[] | null
          messages_reset_month?: string | null
          messages_today?: number | null
          messages_used_this_month?: number
          name?: string | null
          needs_schedule_setup?: boolean | null
          onboarding_completed?: boolean | null
          payment_failed_at?: string | null
          pending_capsule_audio_url?: string | null
          pending_first_session_invite?: boolean
          pending_insight?: string | null
          phone?: string | null
          pix_consent_lost_at?: string | null
          plan?: string | null
          plan_expires_at?: string | null
          plan_tier?: string | null
          preferred_session_time?: string | null
          preferred_support_style?: string | null
          primary_topic?: string | null
          promotional_push_disabled_at?: string | null
          schedule_reminder_first_sent_at?: string | null
          schedule_reminder_urgent_sent_at?: string | null
          sessions_paused_until?: string | null
          sessions_reset_date?: string | null
          sessions_used_this_month?: number | null
          status?: string | null
          taster_closed_at?: string | null
          taster_expires_at?: string | null
          taster_offered_at?: string | null
          taster_paid_at?: string | null
          taster_session_id?: string | null
          taster_source?: string | null
          therapy_experience?: string | null
          tier_limit_notified_month?: string | null
          trial_aha_at_count?: number | null
          trial_conversations_count?: number
          trial_insight_sent_at?: string | null
          trial_nudge_active?: boolean | null
          trial_phase?: string | null
          trial_started_at?: string | null
          twilio_redirect_notice_sent_at?: string | null
          updated_at?: string | null
          upgrade_refusal_count?: number
          upgrade_refusal_type?: string | null
          upgrade_suggested_at?: string | null
          user_id?: string
          voice_mode?: string
          voice_mode_set_at?: string | null
          welcome_sent_at?: string | null
          whatsapp_app_migration_sent_at?: string | null
          whatsapp_app_redirect_count?: number
          whatsapp_app_redirect_last_sent_at?: string | null
          whatsapp_instance_id?: string | null
          whatsapp_provider?: string | null
          winback_d14_sent_at?: string | null
          winback_d3_sent_at?: string | null
          winback_d30_sent_at?: string | null
          winback_opted_out_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_current_journey_id_fkey"
            columns: ["current_journey_id"]
            isOneToOne: false
            referencedRelation: "content_journeys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_current_session_id_fkey"
            columns: ["current_session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_whatsapp_instance_id_fkey"
            columns: ["whatsapp_instance_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      push_devices: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          is_foreground: boolean
          last_seen_at: string
          permission: string
          platform: string
          token: string
          token_hash: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          is_foreground?: boolean
          last_seen_at?: string
          permission?: string
          platform?: string
          token: string
          token_hash: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          is_foreground?: boolean
          last_seen_at?: string
          permission?: string
          platform?: string
          token?: string
          token_hash?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      push_notification_events: {
        Row: {
          created_at: string
          delivery_id: string | null
          device_id: string | null
          event_type: string
          id: string
          metadata: NonNullable<Json>
          notification_type: string | null
          path: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_id?: string | null
          device_id?: string | null
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          notification_type?: string | null
          path?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delivery_id?: string | null
          device_id?: string | null
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          notification_type?: string | null
          path?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_notification_events_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "notification_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_notification_events_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "push_devices"
            referencedColumns: ["id"]
          },
        ]
      }
      recovery_agent_config: {
        Row: {
          created_at: string
          enabled: boolean
          id: number
          max_auto_replies: number
          model: string
          silent_hours_end: number
          silent_hours_start: number
          system_prompt: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: number
          max_auto_replies?: number
          model?: string
          silent_hours_end?: number
          silent_hours_start?: number
          system_prompt?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: number
          max_auto_replies?: number
          model?: string
          silent_hours_end?: number
          silent_hours_start?: number
          system_prompt?: string
          updated_at?: string
        }
        Relationships: []
      }
      recovery_conversations: {
        Row: {
          auto_paused_reason: string | null
          auto_reply_count: number
          checkout_session_id: string | null
          created_at: string
          human_takeover_at: string | null
          human_takeover_by: string | null
          last_admin_read_at: string | null
          last_bot_reply_at: string | null
          last_inbound_at: string | null
          last_message_preview: string | null
          last_outbound_at: string | null
          name: string | null
          needs_human: boolean
          pending_inbound: string | null
          pending_reply_at: string | null
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_paused_reason?: string | null
          auto_reply_count?: number
          checkout_session_id?: string | null
          created_at?: string
          human_takeover_at?: string | null
          human_takeover_by?: string | null
          last_admin_read_at?: string | null
          last_bot_reply_at?: string | null
          last_inbound_at?: string | null
          last_message_preview?: string | null
          last_outbound_at?: string | null
          name?: string | null
          needs_human?: boolean
          pending_inbound?: string | null
          pending_reply_at?: string | null
          phone: string
          updated_at?: string
        }
        Update: {
          auto_paused_reason?: string | null
          auto_reply_count?: number
          checkout_session_id?: string | null
          created_at?: string
          human_takeover_at?: string | null
          human_takeover_by?: string | null
          last_admin_read_at?: string | null
          last_bot_reply_at?: string | null
          last_inbound_at?: string | null
          last_message_preview?: string | null
          last_outbound_at?: string | null
          name?: string | null
          needs_human?: boolean
          pending_inbound?: string | null
          pending_reply_at?: string | null
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      recovery_knowledge_base: {
        Row: {
          answer: string
          approved_count: number
          category: string
          created_at: string
          id: string
          is_active: boolean
          keywords: string[]
          priority: number
          question: string
          rejected_count: number
          updated_at: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          answer: string
          approved_count?: number
          category: string
          created_at?: string
          id?: string
          is_active?: boolean
          keywords?: string[]
          priority?: number
          question: string
          rejected_count?: number
          updated_at?: string
          usage_count?: number
        }
        Update: {
          answer?: string
          approved_count?: number
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          keywords?: string[]
          priority?: number
          question?: string
          rejected_count?: number
          updated_at?: string
          usage_count?: number
        }
        Relationships: []
      }
      recovery_messages: {
        Row: {
          body: string | null
          created_at: string
          direction: string
          id: string
          media_url: string | null
          message_sid: string | null
          metadata: Json | null
          phone: string
          sent_by_admin: boolean
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          direction: string
          id?: string
          media_url?: string | null
          message_sid?: string | null
          metadata?: Json | null
          phone: string
          sent_by_admin?: boolean
        }
        Update: {
          body?: string | null
          created_at?: string
          direction?: string
          id?: string
          media_url?: string | null
          message_sid?: string | null
          metadata?: Json | null
          phone?: string
          sent_by_admin?: boolean
        }
        Relationships: []
      }
      retention_events: {
        Row: {
          action: string
          amount_cents: number | null
          channel: string | null
          created_at: string
          gateway: string | null
          id: string
          metadata: NonNullable<Json>
          offer_id: string | null
          origin: string
          phone: string | null
          tier: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          amount_cents?: number | null
          channel?: string | null
          created_at?: string
          gateway?: string | null
          id?: string
          metadata?: NonNullable<Json>
          offer_id?: string | null
          origin: string
          phone?: string | null
          tier: string
          user_id?: string | null
        }
        Update: {
          action?: string
          amount_cents?: number | null
          channel?: string | null
          created_at?: string
          gateway?: string | null
          id?: string
          metadata?: NonNullable<Json>
          offer_id?: string | null
          origin?: string
          phone?: string | null
          tier?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "retention_events_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "retention_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      retention_offer_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          offer_id: string
          provider_reference: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          offer_id: string
          provider_reference?: string | null
          source: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          offer_id?: string
          provider_reference?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "retention_offer_events_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "retention_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      retention_offers: {
        Row: {
          accepted_at: string | null
          amount_cents: number | null
          applied_at: string | null
          billing_cycle: string | null
          channel: string
          created_at: string
          declined_at: string | null
          delivered_at: string | null
          email_normalized: string | null
          expires_at: string
          failed_at: string | null
          gateway: string
          id: string
          metadata: NonNullable<Json>
          opened_at: string | null
          origin: string
          paid_at: string | null
          payment_pending_at: string | null
          phone_normalized: string | null
          plan: string | null
          profile_id: string | null
          profile_user_id: string
          provider_checkout_id: string | null
          provider_message_id: string | null
          provider_payment_id: string | null
          provider_subscription_id: string | null
          public_code_hash: string
          reason: string | null
          sent_at: string | null
          status: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          amount_cents?: number | null
          applied_at?: string | null
          billing_cycle?: string | null
          channel?: string
          created_at?: string
          declined_at?: string | null
          delivered_at?: string | null
          email_normalized?: string | null
          expires_at?: string
          failed_at?: string | null
          gateway: string
          id?: string
          metadata?: NonNullable<Json>
          opened_at?: string | null
          origin: string
          paid_at?: string | null
          payment_pending_at?: string | null
          phone_normalized?: string | null
          plan?: string | null
          profile_id?: string | null
          profile_user_id: string
          provider_checkout_id?: string | null
          provider_message_id?: string | null
          provider_payment_id?: string | null
          provider_subscription_id?: string | null
          public_code_hash: string
          reason?: string | null
          sent_at?: string | null
          status?: string
          tier: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          amount_cents?: number | null
          applied_at?: string | null
          billing_cycle?: string | null
          channel?: string
          created_at?: string
          declined_at?: string | null
          delivered_at?: string | null
          email_normalized?: string | null
          expires_at?: string
          failed_at?: string | null
          gateway?: string
          id?: string
          metadata?: NonNullable<Json>
          opened_at?: string | null
          origin?: string
          paid_at?: string | null
          payment_pending_at?: string | null
          phone_normalized?: string | null
          plan?: string | null
          profile_id?: string | null
          profile_user_id?: string
          provider_checkout_id?: string | null
          provider_message_id?: string | null
          provider_payment_id?: string | null
          provider_subscription_id?: string | null
          public_code_hash?: string
          reason?: string | null
          sent_at?: string | null
          status?: string
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      retention_tokens: {
        Row: {
          channel: string
          code: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          gateway: string
          id: string
          payload: NonNullable<Json>
          tier: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          code: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          gateway: string
          id?: string
          payload?: NonNullable<Json>
          tier: string
          user_id: string
        }
        Update: {
          channel?: string
          code?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          gateway?: string
          id?: string
          payload?: NonNullable<Json>
          tier?: string
          user_id?: string
        }
        Relationships: []
      }
      scheduled_tasks: {
        Row: {
          created_at: string
          execute_at: string
          executed_at: string | null
          id: string
          payload: NonNullable<Json>
          status: string
          task_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          execute_at: string
          executed_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          status?: string
          task_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          execute_at?: string
          executed_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          status?: string
          task_type?: string
          user_id?: string
        }
        Relationships: []
      }
      session_coverage_analyses: {
        Row: {
          analyzed_at: string
          coverage: NonNullable<Json>
          diagnosis: string | null
          id: string
          model: string
          overall_score: number | null
          red_flags: string[]
          session_id: string
        }
        ComputedFields: never
        Insert: {
          analyzed_at?: string
          coverage: NonNullable<Json>
          diagnosis?: string | null
          id?: string
          model: string
          overall_score?: number | null
          red_flags?: string[]
          session_id: string
        }
        Update: {
          analyzed_at?: string
          coverage?: NonNullable<Json>
          diagnosis?: string | null
          id?: string
          model?: string
          overall_score?: number | null
          red_flags?: string[]
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_coverage_analyses_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_ratings: {
        Row: {
          created_at: string
          id: string
          rating: number
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          rating: number
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          rating?: number
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_ratings_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_themes: {
        Row: {
          created_at: string
          first_mentioned_at: string
          id: string
          last_mentioned_at: string
          resolution_notes: string | null
          session_count: number
          status: string
          theme_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_mentioned_at?: string
          id?: string
          last_mentioned_at?: string
          resolution_notes?: string | null
          session_count?: number
          status?: string
          theme_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          first_mentioned_at?: string
          id?: string
          last_mentioned_at?: string
          resolution_notes?: string | null
          session_count?: number
          status?: string
          theme_name?: string
          user_id?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          audio_sent_count: number | null
          closure_mode: string | null
          closure_text: string | null
          closure_type: string | null
          commitment_confirmed: boolean | null
          commitments: Json | null
          confirmation_requested: boolean | null
          continuity_thread: string | null
          created_at: string
          created_by: string
          duration_minutes: number
          ended_at: string | null
          focus_topic: string | null
          had_dated_bridge: boolean | null
          id: string
          is_taster: boolean
          key_insights: Json | null
          last_user_emotional_state: string | null
          post_session_sent: boolean | null
          preparation_note: string | null
          quota_exempt: boolean
          quota_exempt_reason: string | null
          rating_requested: boolean | null
          reframe_feedback: string | null
          reframe_feedback_at: string | null
          reframe_feedback_text: string | null
          reframe_text: string | null
          reminder_15m_sent: boolean | null
          reminder_1h_sent: boolean | null
          reminder_24h_sent: boolean | null
          reminder_5m_sent: boolean | null
          resumption_count: number
          scheduled_at: string
          session_start_notified: boolean | null
          session_summary: string | null
          session_type: Database["public"]["Enums"]["session_type"]
          started_at: string | null
          status: Database["public"]["Enums"]["session_status"]
          theme_label: string | null
          user_confirmed: boolean | null
          user_id: string
          waiting_for_scheduled_time: boolean | null
        }
        ComputedFields: never
        Insert: {
          audio_sent_count?: number | null
          closure_mode?: string | null
          closure_text?: string | null
          closure_type?: string | null
          commitment_confirmed?: boolean | null
          commitments?: Json | null
          confirmation_requested?: boolean | null
          continuity_thread?: string | null
          created_at?: string
          created_by?: string
          duration_minutes?: number
          ended_at?: string | null
          focus_topic?: string | null
          had_dated_bridge?: boolean | null
          id?: string
          is_taster?: boolean
          key_insights?: Json | null
          last_user_emotional_state?: string | null
          post_session_sent?: boolean | null
          preparation_note?: string | null
          quota_exempt?: boolean
          quota_exempt_reason?: string | null
          rating_requested?: boolean | null
          reframe_feedback?: string | null
          reframe_feedback_at?: string | null
          reframe_feedback_text?: string | null
          reframe_text?: string | null
          reminder_15m_sent?: boolean | null
          reminder_1h_sent?: boolean | null
          reminder_24h_sent?: boolean | null
          reminder_5m_sent?: boolean | null
          resumption_count?: number
          scheduled_at: string
          session_start_notified?: boolean | null
          session_summary?: string | null
          session_type?: Database["public"]["Enums"]["session_type"]
          started_at?: string | null
          status?: Database["public"]["Enums"]["session_status"]
          theme_label?: string | null
          user_confirmed?: boolean | null
          user_id: string
          waiting_for_scheduled_time?: boolean | null
        }
        Update: {
          audio_sent_count?: number | null
          closure_mode?: string | null
          closure_text?: string | null
          closure_type?: string | null
          commitment_confirmed?: boolean | null
          commitments?: Json | null
          confirmation_requested?: boolean | null
          continuity_thread?: string | null
          created_at?: string
          created_by?: string
          duration_minutes?: number
          ended_at?: string | null
          focus_topic?: string | null
          had_dated_bridge?: boolean | null
          id?: string
          is_taster?: boolean
          key_insights?: Json | null
          last_user_emotional_state?: string | null
          post_session_sent?: boolean | null
          preparation_note?: string | null
          quota_exempt?: boolean
          quota_exempt_reason?: string | null
          rating_requested?: boolean | null
          reframe_feedback?: string | null
          reframe_feedback_at?: string | null
          reframe_feedback_text?: string | null
          reframe_text?: string | null
          reminder_15m_sent?: boolean | null
          reminder_1h_sent?: boolean | null
          reminder_24h_sent?: boolean | null
          reminder_5m_sent?: boolean | null
          resumption_count?: number
          scheduled_at?: string
          session_start_notified?: boolean | null
          session_summary?: string | null
          session_type?: Database["public"]["Enums"]["session_type"]
          started_at?: string | null
          status?: Database["public"]["Enums"]["session_status"]
          theme_label?: string | null
          user_confirmed?: boolean | null
          user_id?: string
          waiting_for_scheduled_time?: boolean | null
        }
        Relationships: []
      }
      short_links: {
        Row: {
          code: string
          created_at: string | null
          expires_at: string | null
          id: string
          phone: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          phone?: string | null
          url: string
        }
        Update: {
          code?: string
          created_at?: string | null
          expires_at?: string | null
          id?: string
          phone?: string | null
          url?: string
        }
        Relationships: []
      }
      stripe_webhook_events: {
        Row: {
          amount: number | null
          event_type: string
          id: string
          processed_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          event_type: string
          id: string
          processed_at?: string
        }
        Update: {
          amount?: number | null
          event_type?: string
          id?: string
          processed_at?: string
        }
        Relationships: []
      }
      support_kb_gaps: {
        Row: {
          best_kb_score: number | null
          created_at: string
          first_seen_at: string
          id: string
          last_seen_at: string
          occurrence_count: number
          question_text: string
          resolved_at: string | null
          resolved_by: string | null
          resolved_kb_id: string | null
          source_ticket_id: string | null
          status: string
          ticket_subject: string | null
        }
        ComputedFields: never
        Insert: {
          best_kb_score?: number | null
          created_at?: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          occurrence_count?: number
          question_text: string
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_kb_id?: string | null
          source_ticket_id?: string | null
          status?: string
          ticket_subject?: string | null
        }
        Update: {
          best_kb_score?: number | null
          created_at?: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          occurrence_count?: number
          question_text?: string
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_kb_id?: string | null
          source_ticket_id?: string | null
          status?: string
          ticket_subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_kb_gaps_resolved_kb_id_fkey"
            columns: ["resolved_kb_id"]
            isOneToOne: false
            referencedRelation: "support_knowledge_base"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_kb_gaps_source_ticket_id_fkey"
            columns: ["source_ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_knowledge_base: {
        Row: {
          answer: string
          approved_count: number
          category: string
          created_at: string
          created_by: string | null
          edited_count: number
          embedding: string | null
          id: string
          is_active: boolean
          keywords: string[]
          question: string
          rejected_count: number
          title: string
          updated_at: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          answer: string
          approved_count?: number
          category: string
          created_at?: string
          created_by?: string | null
          edited_count?: number
          embedding?: string | null
          id?: string
          is_active?: boolean
          keywords?: string[]
          question: string
          rejected_count?: number
          title: string
          updated_at?: string
          usage_count?: number
        }
        Update: {
          answer?: string
          approved_count?: number
          category?: string
          created_at?: string
          created_by?: string | null
          edited_count?: number
          embedding?: string | null
          id?: string
          is_active?: boolean
          keywords?: string[]
          question?: string
          rejected_count?: number
          title?: string
          updated_at?: string
          usage_count?: number
        }
        Relationships: []
      }
      support_ticket_actions: {
        Row: {
          action_type: string
          error_message: string | null
          executed_at: string
          executed_by: string | null
          id: string
          payload: Json | null
          stripe_response: Json | null
          success: boolean
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          error_message?: string | null
          executed_at?: string
          executed_by?: string | null
          id?: string
          payload?: Json | null
          stripe_response?: Json | null
          success?: boolean
          ticket_id: string
        }
        Update: {
          action_type?: string
          error_message?: string | null
          executed_at?: string
          executed_by?: string | null
          id?: string
          payload?: Json | null
          stripe_response?: Json | null
          success?: boolean
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_actions_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_drafts: {
        Row: {
          ai_model: string
          auto_eligible: boolean
          context_snapshot: Json | null
          draft_body: string
          edit_distance: number | null
          feedback_at: string | null
          feedback_status: string
          final_body: string | null
          generated_at: string
          hint: string | null
          id: string
          is_current: boolean
          kb_top_score: number | null
          suggested_action: Json | null
          suggested_actions: Json | null
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          ai_model: string
          auto_eligible?: boolean
          context_snapshot?: Json | null
          draft_body: string
          edit_distance?: number | null
          feedback_at?: string | null
          feedback_status?: string
          final_body?: string | null
          generated_at?: string
          hint?: string | null
          id?: string
          is_current?: boolean
          kb_top_score?: number | null
          suggested_action?: Json | null
          suggested_actions?: Json | null
          ticket_id: string
        }
        Update: {
          ai_model?: string
          auto_eligible?: boolean
          context_snapshot?: Json | null
          draft_body?: string
          edit_distance?: number | null
          feedback_at?: string | null
          feedback_status?: string
          final_body?: string | null
          generated_at?: string
          hint?: string | null
          id?: string
          is_current?: boolean
          kb_top_score?: number | null
          suggested_action?: Json | null
          suggested_actions?: Json | null
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_drafts_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_messages: {
        Row: {
          attachments: Json | null
          body_html: string | null
          body_text: string | null
          created_at: string
          direction: string
          from_email: string
          headers: Json | null
          id: string
          in_reply_to: string | null
          message_id_header: string | null
          sent_by: string | null
          subject: string | null
          ticket_id: string
          to_email: string
        }
        ComputedFields: never
        Insert: {
          attachments?: Json | null
          body_html?: string | null
          body_text?: string | null
          created_at?: string
          direction: string
          from_email: string
          headers?: Json | null
          id?: string
          in_reply_to?: string | null
          message_id_header?: string | null
          sent_by?: string | null
          subject?: string | null
          ticket_id: string
          to_email: string
        }
        Update: {
          attachments?: Json | null
          body_html?: string | null
          body_text?: string | null
          created_at?: string
          direction?: string
          from_email?: string
          headers?: Json | null
          id?: string
          in_reply_to?: string | null
          message_id_header?: string | null
          sent_by?: string | null
          subject?: string | null
          ticket_id?: string
          to_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          auto_reply_attempts: number
          auto_sent: boolean
          auto_sent_at: string | null
          category: string | null
          created_at: string
          customer_email: string
          customer_name: string | null
          email_references: string | null
          id: string
          imap_message_id: string | null
          in_reply_to: string | null
          last_inbound_at: string
          last_outbound_at: string | null
          needs_draft_regen: boolean
          profile_user_id: string | null
          recurring_customer: boolean
          reopened_at: string | null
          severity: string | null
          snooze_until: string | null
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_reply_attempts?: number
          auto_sent?: boolean
          auto_sent_at?: string | null
          category?: string | null
          created_at?: string
          customer_email: string
          customer_name?: string | null
          email_references?: string | null
          id?: string
          imap_message_id?: string | null
          in_reply_to?: string | null
          last_inbound_at?: string
          last_outbound_at?: string | null
          needs_draft_regen?: boolean
          profile_user_id?: string | null
          recurring_customer?: boolean
          reopened_at?: string | null
          severity?: string | null
          snooze_until?: string | null
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          auto_reply_attempts?: number
          auto_sent?: boolean
          auto_sent_at?: string | null
          category?: string | null
          created_at?: string
          customer_email?: string
          customer_name?: string | null
          email_references?: string | null
          id?: string
          imap_message_id?: string | null
          in_reply_to?: string | null
          last_inbound_at?: string
          last_outbound_at?: string | null
          needs_draft_regen?: boolean
          profile_user_id?: string | null
          recurring_customer?: boolean
          reopened_at?: string | null
          severity?: string | null
          snooze_until?: string | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      system_config: {
        Row: {
          key: string
          updated_at: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      taster_offers: {
        Row: {
          accepted_at: string | null
          billing_period: string | null
          charge_correlation_id: string | null
          charge_created_at: string | null
          checkout_session_id: string | null
          converted_plan: string | null
          converted_subscription_at: string | null
          created_at: string
          email: string | null
          expired_at: string | null
          expires_at: string | null
          id: string
          metadata: NonNullable<Json>
          name: string | null
          offered_at: string
          paid_at: string | null
          paid_value_cents: number | null
          phone_normalized: string
          phone_raw: string | null
          plan: string | null
          profile_user_id: string | null
          public_token: string | null
          qr_image_url: string | null
          session_completed_at: string | null
          session_id: string | null
          source: string
          updated_at: string
          value_cents: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          billing_period?: string | null
          charge_correlation_id?: string | null
          charge_created_at?: string | null
          checkout_session_id?: string | null
          converted_plan?: string | null
          converted_subscription_at?: string | null
          created_at?: string
          email?: string | null
          expired_at?: string | null
          expires_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          name?: string | null
          offered_at?: string
          paid_at?: string | null
          paid_value_cents?: number | null
          phone_normalized: string
          phone_raw?: string | null
          plan?: string | null
          profile_user_id?: string | null
          public_token?: string | null
          qr_image_url?: string | null
          session_completed_at?: string | null
          session_id?: string | null
          source?: string
          updated_at?: string
          value_cents?: number
        }
        Update: {
          accepted_at?: string | null
          billing_period?: string | null
          charge_correlation_id?: string | null
          charge_created_at?: string | null
          checkout_session_id?: string | null
          converted_plan?: string | null
          converted_subscription_at?: string | null
          created_at?: string
          email?: string | null
          expired_at?: string | null
          expires_at?: string | null
          id?: string
          metadata?: NonNullable<Json>
          name?: string | null
          offered_at?: string
          paid_at?: string | null
          paid_value_cents?: number | null
          phone_normalized?: string
          phone_raw?: string | null
          plan?: string | null
          profile_user_id?: string | null
          public_token?: string | null
          qr_image_url?: string | null
          session_completed_at?: string | null
          session_id?: string | null
          source?: string
          updated_at?: string
          value_cents?: number
        }
        Relationships: []
      }
      template_definitions: {
        Row: {
          button_text: string
          content_sid: string
          created_at: string
          delivers_content_type: string
          id: string
          is_active: boolean
          notes: string | null
          template_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          button_text: string
          content_sid: string
          created_at?: string
          delivers_content_type: string
          id?: string
          is_active?: boolean
          notes?: string | null
          template_name: string
          updated_at?: string
        }
        Update: {
          button_text?: string
          content_sid?: string
          created_at?: string
          delivers_content_type?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          template_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      thematic_snapshots: {
        Row: {
          confidence: string
          created_at: string
          evidence_date: string | null
          evidence_message_id: string | null
          evidence_quote: string | null
          id: string
          message_count_in_period: number
          period_end: string
          period_start: string
          snapshot_before: string | null
          snapshot_change: string | null
          theme: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence: string
          created_at?: string
          evidence_date?: string | null
          evidence_message_id?: string | null
          evidence_quote?: string | null
          id?: string
          message_count_in_period?: number
          period_end: string
          period_start: string
          snapshot_before?: string | null
          snapshot_change?: string | null
          theme: string
          updated_at?: string
          user_id: string
        }
        Update: {
          confidence?: string
          created_at?: string
          evidence_date?: string | null
          evidence_message_id?: string | null
          evidence_quote?: string | null
          id?: string
          message_count_in_period?: number
          period_end?: string
          period_start?: string
          snapshot_before?: string | null
          snapshot_change?: string | null
          theme?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "thematic_snapshots_evidence_message_id_fkey"
            columns: ["evidence_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      time_capsules: {
        Row: {
          audio_url: string
          context_message: string | null
          created_at: string
          deliver_at: string
          delivered: boolean
          delivered_at: string | null
          id: string
          transcription: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_url: string
          context_message?: string | null
          created_at?: string
          deliver_at: string
          delivered?: boolean
          delivered_at?: string | null
          id?: string
          transcription?: string | null
          user_id: string
        }
        Update: {
          audio_url?: string
          context_message?: string | null
          created_at?: string
          deliver_at?: string
          delivered?: boolean
          delivered_at?: string | null
          id?: string
          transcription?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_capsules_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      token_usage_logs: {
        Row: {
          cached_tokens: number
          call_type: string
          completion_tokens: number
          created_at: string
          function_name: string
          id: string
          model: string
          prompt_tokens: number
          total_tokens: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cached_tokens?: number
          call_type: string
          completion_tokens?: number
          created_at?: string
          function_name: string
          id?: string
          model: string
          prompt_tokens?: number
          total_tokens?: number
          user_id?: string | null
        }
        Update: {
          cached_tokens?: number
          call_type?: string
          completion_tokens?: number
          created_at?: string
          function_name?: string
          id?: string
          model?: string
          prompt_tokens?: number
          total_tokens?: number
          user_id?: string | null
        }
        Relationships: []
      }
      user_evolution_summary: {
        Row: {
          created_at: string
          generation_count: number
          last_generated_at: string
          messages_count_at_generation: number
          summary_text: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          generation_count?: number
          last_generated_at?: string
          messages_count_at_generation?: number
          summary_text: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          generation_count?: number
          last_generated_at?: string
          messages_count_at_generation?: number
          summary_text?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_insights: {
        Row: {
          category: string
          created_at: string | null
          declared_category: string | null
          id: string
          importance: number | null
          key: string
          last_mentioned_at: string | null
          mentioned_count: number | null
          source_kind: string | null
          user_id: string
          value: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string | null
          declared_category?: string | null
          id?: string
          importance?: number | null
          key: string
          last_mentioned_at?: string | null
          mentioned_count?: number | null
          source_kind?: string | null
          user_id: string
          value: string
        }
        Update: {
          category?: string
          created_at?: string | null
          declared_category?: string | null
          id?: string
          importance?: number | null
          key?: string
          last_mentioned_at?: string | null
          mentioned_count?: number | null
          source_kind?: string | null
          user_id?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_insights_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_journey_history: {
        Row: {
          completed_at: string
          confirmation_source: string
          episode_reached: number | null
          id: string
          journey_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          confirmation_source?: string
          episode_reached?: number | null
          id?: string
          journey_id: string
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string
          confirmation_source?: string
          episode_reached?: number | null
          id?: string
          journey_id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      user_meditation_history: {
        Row: {
          context: string | null
          id: string
          meditation_id: string
          sent_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context?: string | null
          id?: string
          meditation_id: string
          sent_at?: string | null
          user_id: string
        }
        Update: {
          context?: string | null
          id?: string
          meditation_id?: string
          sent_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_meditation_history_meditation_id_fkey"
            columns: ["meditation_id"]
            isOneToOne: false
            referencedRelation: "meditations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_meditation_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_memory_corrections: {
        Row: {
          client_message_id: string | null
          confidence: number
          correction_text: string
          correction_type: string | null
          created_at: string
          id: string
          last_used_at: string | null
          source: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_message_id?: string | null
          confidence?: number
          correction_text: string
          correction_type?: string | null
          created_at?: string
          id?: string
          last_used_at?: string | null
          source?: string | null
          user_id: string
        }
        Update: {
          client_message_id?: string | null
          confidence?: number
          correction_text?: string
          correction_type?: string | null
          created_at?: string
          id?: string
          last_used_at?: string | null
          source?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_milestones: {
        Row: {
          context_excerpt: string | null
          created_at: string
          id: string
          milestone_date: string
          milestone_text: string
          session_id: string | null
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context_excerpt?: string | null
          created_at?: string
          id?: string
          milestone_date?: string
          milestone_text: string
          session_id?: string | null
          source?: string
          user_id: string
        }
        Update: {
          context_excerpt?: string | null
          created_at?: string
          id?: string
          milestone_date?: string
          milestone_text?: string
          session_id?: string | null
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      user_portal_tokens: {
        Row: {
          created_at: string
          id: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          token?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      user_portrait_feedback: {
        Row: {
          corrected_text: string | null
          created_at: string
          id: string
          item_key: string
          original_text: string
          section: string
          source_kind: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          corrected_text?: string | null
          created_at?: string
          id?: string
          item_key: string
          original_text: string
          section: string
          source_kind?: string
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          corrected_text?: string | null
          created_at?: string
          id?: string
          item_key?: string
          original_text?: string
          section?: string
          source_kind?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_portraits: {
        Row: {
          conquistas: NonNullable<Json>
          generated_at: string
          insights_version: string | null
          intro: string | null
          o_que_te_move: NonNullable<Json>
          padroes: NonNullable<Json>
          pessoas: NonNullable<Json>
          preferencias: NonNullable<Json>
          sensiveis: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conquistas?: NonNullable<Json>
          generated_at?: string
          insights_version?: string | null
          intro?: string | null
          o_que_te_move?: NonNullable<Json>
          padroes?: NonNullable<Json>
          pessoas?: NonNullable<Json>
          preferencias?: NonNullable<Json>
          sensiveis?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          conquistas?: NonNullable<Json>
          generated_at?: string
          insights_version?: string | null
          intro?: string | null
          o_que_te_move?: NonNullable<Json>
          padroes?: NonNullable<Json>
          pessoas?: NonNullable<Json>
          preferencias?: NonNullable<Json>
          sensiveis?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      v6_opening_usage_limits: {
        Row: {
          access_hash: string
          attempts: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          access_hash: string
          attempts?: number
          window_start?: string
        }
        Update: {
          access_hash?: string
          attempts?: number
          window_start?: string
        }
        Relationships: []
      }
      weekly_plans: {
        Row: {
          created_at: string | null
          goals: Json | null
          id: string
          reflections: string | null
          updated_at: string | null
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          goals?: Json | null
          id?: string
          reflections?: string | null
          updated_at?: string | null
          user_id: string
          week_start: string
        }
        Update: {
          created_at?: string | null
          goals?: Json | null
          id?: string
          reflections?: string | null
          updated_at?: string | null
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      weekly_questions: {
        Row: {
          created_at: string
          delivered_at: string | null
          id: string
          question_date: string
          question_text: string
          responded_at: string | null
          response_text: string | null
          sent_at: string | null
          trigger_message_sid: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivered_at?: string | null
          id?: string
          question_date: string
          question_text: string
          responded_at?: string | null
          response_text?: string | null
          sent_at?: string | null
          trigger_message_sid?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delivered_at?: string | null
          id?: string
          question_date?: string
          question_text?: string
          responded_at?: string | null
          response_text?: string | null
          sent_at?: string | null
          trigger_message_sid?: string | null
          user_id?: string
        }
        Relationships: []
      }
      weekly_reports: {
        Row: {
          analysis_text: string | null
          continuation_text: string | null
          created_at: string
          evidence_json: NonNullable<Json>
          highlights_json: NonNullable<Json>
          id: string
          metrics_json: NonNullable<Json>
          period_end: string
          period_start: string
          previous_period_end: string
          previous_period_start: string
          report_content: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_text?: string | null
          continuation_text?: string | null
          created_at?: string
          evidence_json?: NonNullable<Json>
          highlights_json?: NonNullable<Json>
          id?: string
          metrics_json?: NonNullable<Json>
          period_end: string
          period_start: string
          previous_period_end: string
          previous_period_start: string
          report_content?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          analysis_text?: string | null
          continuation_text?: string | null
          created_at?: string
          evidence_json?: NonNullable<Json>
          highlights_json?: NonNullable<Json>
          id?: string
          metrics_json?: NonNullable<Json>
          period_end?: string
          period_start?: string
          previous_period_end?: string
          previous_period_start?: string
          report_content?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      whatsapp_instances: {
        Row: {
          created_at: string
          current_users: number
          id: string
          last_disconnected_at: string | null
          last_health_check: string | null
          max_users: number
          name: string
          phone_number: string | null
          status: string
          zapi_client_token: string
          zapi_instance_id: string
          zapi_token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_users?: number
          id?: string
          last_disconnected_at?: string | null
          last_health_check?: string | null
          max_users?: number
          name: string
          phone_number?: string | null
          status?: string
          zapi_client_token: string
          zapi_instance_id: string
          zapi_token: string
        }
        Update: {
          created_at?: string
          current_users?: number
          id?: string
          last_disconnected_at?: string | null
          last_health_check?: string | null
          max_users?: number
          name?: string
          phone_number?: string | null
          status?: string
          zapi_client_token?: string
          zapi_instance_id?: string
          zapi_token?: string
        }
        Relationships: []
      }
      whatsapp_templates: {
        Row: {
          category: string
          created_at: string | null
          id: string
          is_active: boolean
          language_code: string
          meta_category: string
          meta_language_code: string
          meta_template_name: string | null
          meta_variable_count: number
          meta_variable_names: string[] | null
          prefix: string
          template_name: string
          twilio_content_sid: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string | null
          id?: string
          is_active?: boolean
          language_code?: string
          meta_category?: string
          meta_language_code?: string
          meta_template_name?: string | null
          meta_variable_count?: number
          meta_variable_names?: string[] | null
          prefix: string
          template_name: string
          twilio_content_sid?: string
        }
        Update: {
          category?: string
          created_at?: string | null
          id?: string
          is_active?: boolean
          language_code?: string
          meta_category?: string
          meta_language_code?: string
          meta_template_name?: string | null
          meta_variable_count?: number
          meta_variable_names?: string[] | null
          prefix?: string
          template_name?: string
          twilio_content_sid?: string
        }
        Relationships: []
      }
      woovi_charges: {
        Row: {
          access_activated_at: string | null
          cobr_id: string | null
          created_at: string
          cycle_index: number
          due_date: string | null
          id: string
          installment_id: string | null
          kind: string | null
          paid_at: string | null
          payer_bank: string | null
          raw_payload: Json | null
          status: string | null
          subscription_id: string
          updated_at: string
          user_id: string | null
          value_cents: number
        }
        ComputedFields: never
        Insert: {
          access_activated_at?: string | null
          cobr_id?: string | null
          created_at?: string
          cycle_index?: number
          due_date?: string | null
          id?: string
          installment_id?: string | null
          kind?: string | null
          paid_at?: string | null
          payer_bank?: string | null
          raw_payload?: Json | null
          status?: string | null
          subscription_id: string
          updated_at?: string
          user_id?: string | null
          value_cents: number
        }
        Update: {
          access_activated_at?: string | null
          cobr_id?: string | null
          created_at?: string
          cycle_index?: number
          due_date?: string | null
          id?: string
          installment_id?: string | null
          kind?: string | null
          paid_at?: string | null
          payer_bank?: string | null
          raw_payload?: Json | null
          status?: string | null
          subscription_id?: string
          updated_at?: string
          user_id?: string | null
          value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "woovi_charges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      woovi_disputes: {
        Row: {
          charge_id: string | null
          created_at: string
          customer_name: string | null
          defense_decision: string | null
          defense_summary: Json | null
          dispute_id: string
          dispute_reason: string | null
          dispute_type: string
          end_to_end_id: string | null
          evidence_attempts: number
          evidence_error: string | null
          evidence_sent_at: string | null
          id: string
          profile_id: string | null
          raw_payload: Json | null
          resolution: string | null
          resolved_at: string | null
          status: string | null
          subscription_id: string | null
          updated_at: string
          user_id: string | null
          value_cents: number | null
        }
        ComputedFields: never
        Insert: {
          charge_id?: string | null
          created_at?: string
          customer_name?: string | null
          defense_decision?: string | null
          defense_summary?: Json | null
          dispute_id: string
          dispute_reason?: string | null
          dispute_type?: string
          end_to_end_id?: string | null
          evidence_attempts?: number
          evidence_error?: string | null
          evidence_sent_at?: string | null
          id?: string
          profile_id?: string | null
          raw_payload?: Json | null
          resolution?: string | null
          resolved_at?: string | null
          status?: string | null
          subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
          value_cents?: number | null
        }
        Update: {
          charge_id?: string | null
          created_at?: string
          customer_name?: string | null
          defense_decision?: string | null
          defense_summary?: Json | null
          dispute_id?: string
          dispute_reason?: string | null
          dispute_type?: string
          end_to_end_id?: string | null
          evidence_attempts?: number
          evidence_error?: string | null
          evidence_sent_at?: string | null
          id?: string
          profile_id?: string | null
          raw_payload?: Json | null
          resolution?: string | null
          resolved_at?: string | null
          status?: string | null
          subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
          value_cents?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "woovi_disputes_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "woovi_charges"
            referencedColumns: ["id"]
          },
        ]
      }
      woovi_subscriptions: {
        Row: {
          access_granted_at: string | null
          authorization_url: string | null
          billing_period: string
          correlation_id: string | null
          created_at: string
          creation_mode: string
          creation_status: string
          customer_cpf: string | null
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          entry_charge_correlation_id: string | null
          entry_followup_sent_at: string | null
          entry_paid_at: string | null
          fbc: string | null
          fbp: string | null
          frequency: string
          ga_client_id: string | null
          global_id: string | null
          id: string
          is_trial: boolean
          last_error: string | null
          mandate_approved_at: string | null
          mandate_followup_sent_at: string | null
          mandate_followup2_sent_at: string | null
          next_charge_date: string | null
          payer_bank: string | null
          pix_status: string | null
          plan: string
          qr_encoded_image: string | null
          qr_expires_at: string | null
          qr_payload: string | null
          raw_payload: Json | null
          reauth_notified_at: string | null
          recurrency_id: string | null
          replaced_by_subscription_id: string | null
          replacement_access_until: string | null
          replacement_from_subscription_id: string | null
          replacement_paid_until: string | null
          request_key: string | null
          retention_offer_id: string | null
          start_date: string | null
          status: string
          subscription_id: string | null
          trial_value_cents: number | null
          updated_at: string
          user_id: string | null
          value_cents: number
        }
        ComputedFields: never
        Insert: {
          access_granted_at?: string | null
          authorization_url?: string | null
          billing_period: string
          correlation_id?: string | null
          created_at?: string
          creation_mode?: string
          creation_status?: string
          customer_cpf?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          entry_charge_correlation_id?: string | null
          entry_followup_sent_at?: string | null
          entry_paid_at?: string | null
          fbc?: string | null
          fbp?: string | null
          frequency: string
          ga_client_id?: string | null
          global_id?: string | null
          id?: string
          is_trial?: boolean
          last_error?: string | null
          mandate_approved_at?: string | null
          mandate_followup_sent_at?: string | null
          mandate_followup2_sent_at?: string | null
          next_charge_date?: string | null
          payer_bank?: string | null
          pix_status?: string | null
          plan: string
          qr_encoded_image?: string | null
          qr_expires_at?: string | null
          qr_payload?: string | null
          raw_payload?: Json | null
          reauth_notified_at?: string | null
          recurrency_id?: string | null
          replaced_by_subscription_id?: string | null
          replacement_access_until?: string | null
          replacement_from_subscription_id?: string | null
          replacement_paid_until?: string | null
          request_key?: string | null
          retention_offer_id?: string | null
          start_date?: string | null
          status?: string
          subscription_id?: string | null
          trial_value_cents?: number | null
          updated_at?: string
          user_id?: string | null
          value_cents: number
        }
        Update: {
          access_granted_at?: string | null
          authorization_url?: string | null
          billing_period?: string
          correlation_id?: string | null
          created_at?: string
          creation_mode?: string
          creation_status?: string
          customer_cpf?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          entry_charge_correlation_id?: string | null
          entry_followup_sent_at?: string | null
          entry_paid_at?: string | null
          fbc?: string | null
          fbp?: string | null
          frequency?: string
          ga_client_id?: string | null
          global_id?: string | null
          id?: string
          is_trial?: boolean
          last_error?: string | null
          mandate_approved_at?: string | null
          mandate_followup_sent_at?: string | null
          mandate_followup2_sent_at?: string | null
          next_charge_date?: string | null
          payer_bank?: string | null
          pix_status?: string | null
          plan?: string
          qr_encoded_image?: string | null
          qr_expires_at?: string | null
          qr_payload?: string | null
          raw_payload?: Json | null
          reauth_notified_at?: string | null
          recurrency_id?: string | null
          replaced_by_subscription_id?: string | null
          replacement_access_until?: string | null
          replacement_from_subscription_id?: string | null
          replacement_paid_until?: string | null
          request_key?: string | null
          retention_offer_id?: string | null
          start_date?: string | null
          status?: string
          subscription_id?: string | null
          trial_value_cents?: number | null
          updated_at?: string
          user_id?: string | null
          value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "woovi_subscriptions_retention_offer_id_fkey"
            columns: ["retention_offer_id"]
            isOneToOne: false
            referencedRelation: "retention_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "woovi_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      woovi_webhook_events: {
        Row: {
          attempts: number
          created_at: string
          event_key: string
          id: string
          kind: string | null
          last_error: string | null
          payload: Json | null
          processed_at: string | null
          processing_started_at: string | null
          processing_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          event_key: string
          id?: string
          kind?: string | null
          last_error?: string | null
          payload?: Json | null
          processed_at?: string | null
          processing_started_at?: string | null
          processing_status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          event_key?: string
          id?: string
          kind?: string | null
          last_error?: string | null
          payload?: Json | null
          processed_at?: string | null
          processing_started_at?: string | null
          processing_status?: string
          updated_at?: string
        }
        Relationships: []
      }
      zapi_message_dedup: {
        Row: {
          created_at: string
          message_id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          message_id: string
          phone?: string | null
        }
        Update: {
          created_at?: string
          message_id?: string
          phone?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _forecast_human_session: {
        Args: {
          _interaction: boolean
          _lp: string
          _sid: string
          _viewport: string
        }
        Returns: boolean
      }
      _forecast_is_return: {
        Args: { _coverage: string; _paid: string }
        Returns: boolean
      }
      _forecast_payment_ledger: {
        Args: Record<PropertyKey, never>
        Returns: {
          covered_until: string
          kind: string
          months: number
          paid_at: string
          person: string
          plan: string
          profile_id: string
          provider: string
          reference: string
          value_cents: number
        }[]
      }
      _forecast_retention_curve: {
        Args: { _now: string; _payments: Json }
        Returns: Json
      }
      admin_ai_usage_aggregates: {
        Args: { _date_from: string; _date_to: string }
        Returns: {
          cached_tokens: number
          call_type: string
          calls: number
          completion_tokens: number
          function_name: string
          model: string
          prompt_tokens: number
        }[]
      }
      admin_billing_retention_conversion: {
        Args: { _date_from: string; _date_to: string }
        Returns: Json
      }
      admin_checkout_recovery_summary: {
        Args: { _limit?: number }
        Returns: Json
      }
      admin_forecast_baseline: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_movement_usage: {
        Args: { _days?: number; _include_tests?: boolean }
        Returns: Json
      }
      admin_page_metrics: {
        Args: { _daily?: boolean; _from: string; _to: string }
        Returns: Json
      }
      admin_recovery_conversion: {
        Args: { _date_from: string; _date_to: string }
        Returns: Json
      }
      allocate_whatsapp_instance: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      annual_upgrade_context: { Args: { _user_id: string }; Returns: Json }
      annual_upgrade_practice_ready: {
        Args: { _count: number; _latest: string; _now: string }
        Returns: boolean
      }
      claim_chat_response_recovery: {
        Args: Record<PropertyKey, never>
        Returns: {
          attempts: number
          client_message_id: string
          created_at: string
          expires_at: string
          id: string
          last_error: string | null
          lease_until: string | null
          next_attempt_at: string
          status: string
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "chat_response_recovery"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_degustacao_content: {
        Args: { _content_id: string; _kind: string }
        Returns: Json
      }
      claim_movement_referral: {
        Args: { _visitor_key: string }
        Returns: boolean
      }
      claim_movement_referral_internal: {
        Args: { _user_id: string; _visitor_key: string }
        Returns: boolean
      }
      claim_pending_tasks: {
        Args: { max_tasks?: number }
        Returns: {
          created_at: string
          execute_at: string
          executed_at: string | null
          id: string
          payload: NonNullable<Json>
          status: string
          task_type: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "scheduled_tasks"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      consolidate_portal_identity: {
        Args: { _new_user_id: string; _profile_id: string }
        Returns: Json
      }
      consume_portal_access_request: {
        Args: { _action_hash: string }
        Returns: {
          destination: string
          profile_id: string
          request_id: string
        }[]
      }
      consume_v6_opening_attempt: {
        Args: { p_access_hash: string }
        Returns: boolean
      }
      count_recent_tickets: {
        Args: { _days?: number; _email: string }
        Returns: number
      }
      data_retention_apply: {
        Args: {
          _expected_profile: Json
          _operations: Json
          _profile_id: string
        }
        Returns: undefined
      }
      data_retention_delete_queue_item: {
        Args: { _archive: boolean; _before: Json; _id: number; _queue: string }
        Returns: boolean
      }
      data_retention_queue_items: {
        Args: { _email: string; _phone: string; _uid: string }
        Returns: Json
      }
      data_retention_schema: { Args: Record<PropertyKey, never>; Returns: Json }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      enqueue_woovi_recovery: {
        Args: {
          _execute_at: string
          _payload: Json
          _subscription_id: string
          _user_id: string
        }
        Returns: boolean
      }
      get_admin_metrics_snapshot_secret: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_customer_ticket_history: {
        Args: { _days?: number; _email: string; _limit?: number }
        Returns: {
          category: string
          created_at: string
          id: string
          severity: string
          status: string
          subject: string
        }[]
      }
      has_portal_entitlement: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_kb_usage: { Args: { kb_ids: string[] }; Returns: undefined }
      increment_recovery_kb_usage: {
        Args: { _ids: string[] }
        Returns: undefined
      }
      manage_annual_upgrade: {
        Args: {
          _action: string
          _cycle?: string
          _hot_at?: string
          _offer_id?: string
          _plan?: string
          _trigger?: string
          _user_id: string
        }
        Returns: Json
      }
      manage_portal_journey_internal: {
        Args: {
          _action: string
          _episode_id?: string
          _goal?: string
          _journey_id?: string
          _progress_percent?: number
          _reflection_text?: string
          _user_id: string
        }
        Returns: Json
      }
      manage_portal_session_internal: {
        Args: {
          _action: string
          _scheduled_at?: string
          _session_id?: string
          _user_id: string
        }
        Returns: Json
      }
      match_support_kb: {
        Args: {
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          answer: string
          category: string
          id: string
          keywords: string[]
          question: string
          similarity: number
          title: string
        }[]
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      movement_public_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      movement_recognition_consent_internal: {
        Args: { _decision: string; _recognition_id: string; _user_id: string }
        Returns: Json
      }
      movement_safe_name: {
        Args: { _mode: string; _name: string }
        Returns: string
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      record_kb_feedback: {
        Args: { feedback: string; kb_ids: string[] }
        Returns: undefined
      }
      record_kb_gap: {
        Args: {
          _best_score: number
          _question: string
          _subject: string
          _ticket_id: string
        }
        Returns: string
      }
      record_movement_reach: {
        Args: { _referral_code: string; _visitor_key: string }
        Returns: Json
      }
      record_movement_usage: {
        Args: {
          _event_type: string
          _id: string
          _metadata?: Json
          _session_id: string
          _surface: string
          _visitor_id: string
        }
        Returns: boolean
      }
      record_portal_session_experience: {
        Args: {
          _action: string
          _rating?: number
          _session_id: string
          _user_id: string
          _value?: string
        }
        Returns: Json
      }
      record_retention_offer_event: {
        Args: {
          _event_type: string
          _metadata?: Json
          _offer_id: string
          _provider_reference?: string
          _source: string
        }
        Returns: undefined
      }
      recovery_phone_key: { Args: { _phone: string }; Returns: string }
      refresh_admin_forecast_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      release_next_journey_episode: {
        Args: { _user_id: string }
        Returns: Json
      }
      wake_chat_response_recovery: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
      session_status:
        | "scheduled"
        | "in_progress"
        | "completed"
        | "cancelled"
        | "no_show"
      session_type: "clareza" | "padroes" | "proposito" | "livre"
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
      app_role: ["admin", "user"],
      session_status: [
        "scheduled",
        "in_progress",
        "completed",
        "cancelled",
        "no_show",
      ],
      session_type: ["clareza", "padroes", "proposito", "livre"],
    },
  },
} as const
