export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      mensalista_competencia_eventos: {
        Row: {
          anterior: Json | null
          arena_id: string
          atual: Json
          created_at: string
          id: string
          mensalidade_id: string
          registered_by: string | null
          tipo: string
        }
        Insert: {
          anterior?: Json | null
          arena_id: string
          atual: Json
          created_at?: string
          id?: string
          mensalidade_id: string
          registered_by?: string | null
          tipo: string
        }
        Update: {
          anterior?: Json | null
          arena_id?: string
          atual?: Json
          created_at?: string
          id?: string
          mensalidade_id?: string
          registered_by?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensalista_competencia_eventos_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_competencia_eventos_mensalidade_id_fkey"
            columns: ["mensalidade_id"]
            isOneToOne: false
            referencedRelation: "mensalista_mensalidades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_competencia_eventos_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      mensalista_competencias: {
        Row: {
          agenda_erro: string | null
          calculado_em: string | null
          cobranca_erro: string | null
          agenda_status: string
          arena_id: string
          competencia: string
          contrato: Json
          created_at: string
          jogos: number
          jogos_em_pausa: number
          mensalidade_id: string
          plano_id: string
          revisado_em: string | null
          revisado_por: string | null
          revisao: number
          updated_at: string
          valor_confirmado: number | null
          valor_previsto: number
        }
        Insert: {
          agenda_erro?: string | null
          calculado_em?: string | null
          cobranca_erro?: string | null
          agenda_status?: string
          arena_id: string
          competencia: string
          contrato: Json
          created_at?: string
          jogos: number
          jogos_em_pausa: number
          mensalidade_id: string
          plano_id: string
          revisado_em?: string | null
          revisado_por?: string | null
          revisao?: number
          updated_at?: string
          valor_confirmado?: number | null
          valor_previsto: number
        }
        Update: {
          agenda_erro?: string | null
          calculado_em?: string | null
          cobranca_erro?: string | null
          agenda_status?: string
          arena_id?: string
          competencia?: string
          contrato?: Json
          created_at?: string
          jogos?: number
          jogos_em_pausa?: number
          mensalidade_id?: string
          plano_id?: string
          revisado_em?: string | null
          revisado_por?: string | null
          revisao?: number
          updated_at?: string
          valor_confirmado?: number | null
          valor_previsto?: number
        }
        Relationships: [
          {
            foreignKeyName: "mensalista_competencias_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_competencias_mensalidade_id_fkey"
            columns: ["mensalidade_id"]
            isOneToOne: true
            referencedRelation: "mensalista_mensalidades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_competencias_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos_mensalista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_competencias_revisado_por_fkey"
            columns: ["revisado_por"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      app_booking_request_groups: {
        Row: {
          operation_id: string
          arena_id: string
          athlete_id: string
          request_fingerprint: string
          request_payload: Json
          quoted_total: number
          created_at: string
        }
        Insert: {
          operation_id: string
          arena_id: string
          athlete_id: string
          request_fingerprint: string
          request_payload: Json
          quoted_total?: number
          created_at?: string
        }
        Update: {
          operation_id?: string
          arena_id?: string
          athlete_id?: string
          request_fingerprint?: string
          request_payload?: Json
          quoted_total?: number
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_booking_request_groups_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_booking_request_groups_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      app_booking_request_group_items: {
        Row: {
          operation_id: string
          arena_id: string
          athlete_id: string
          request_id: string
          position: number
        }
        Insert: {
          operation_id: string
          arena_id: string
          athlete_id: string
          request_id: string
          position: number
        }
        Update: {
          operation_id?: string
          arena_id?: string
          athlete_id?: string
          request_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "app_booking_request_group_items_operation_id_arena_id_athlete_id_fkey"
            columns: ["operation_id", "arena_id", "athlete_id"]
            isOneToOne: false
            referencedRelation: "app_booking_request_groups"
            referencedColumns: ["operation_id", "arena_id", "athlete_id"]
          },
          {
            foreignKeyName: "app_booking_request_group_items_request_id_arena_id_athlete_id_fkey"
            columns: ["request_id", "arena_id", "athlete_id"]
            isOneToOne: true
            referencedRelation: "app_booking_requests"
            referencedColumns: ["id", "arena_id", "athlete_id"]
          },
        ]
      }
      app_home_content: {
        Row: {
          arena_id: string | null
          archived: boolean
          blocked_reason: string | null
          revision: number
          active: boolean
          city_id: number | null
          created_at: string
          created_by: string | null
          cta_kind: string
          cta_label: string | null
          cta_url: string | null
          description: string | null
          ends_at: string | null
          id: string
          image_url: string | null
          kind: string
          priority: number
          sport_id: string | null
          starts_at: string
          title: string
          updated_at: string
        }
        Insert: {
          arena_id?: string | null
          archived?: boolean
          blocked_reason?: string | null
          revision?: number
          active?: boolean
          city_id?: number | null
          created_at?: string
          created_by?: string | null
          cta_kind?: string
          cta_label?: string | null
          cta_url?: string | null
          description?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          kind?: string
          priority?: number
          sport_id?: string | null
          starts_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          arena_id?: string | null
          archived?: boolean
          blocked_reason?: string | null
          revision?: number
          active?: boolean
          city_id?: number | null
          created_at?: string
          created_by?: string | null
          cta_kind?: string
          cta_label?: string | null
          cta_url?: string | null
          description?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          kind?: string
          priority?: number
          sport_id?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_home_content_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["codigo_ibge"]
          },
          {
            foreignKeyName: "app_home_content_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_home_content_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      app_booking_request_participants: {
        Row: {
          athlete_id: string
          created_at: string
          id: string
          request_id: string
          role: string
          team_id: string | null
        }
        Insert: {
          athlete_id: string
          created_at?: string
          id?: string
          request_id: string
          role?: string
          team_id?: string | null
        }
        Update: {
          athlete_id?: string
          created_at?: string
          id?: string
          request_id?: string
          role?: string
          team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "app_booking_request_participants_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_booking_request_participants_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "app_booking_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_booking_request_participants_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      app_booking_requests: {
        Row: {
          accepted_booking_id: string | null
          arena_id: string
          athlete_id: string
          cancelled_at: string | null
          court_id: string
          created_at: string
          duration_minutes: number
          end_time: string
          id: string
          operation_id: string
          quoted_rental_price: number
          requested_participant_ids: string[]
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sport_id: string
          start_time: string
          status: string
          team_id: string | null
          updated_at: string
        }
        Insert: {
          cancelled_at?: string | null
          accepted_booking_id?: string | null
          arena_id: string
          athlete_id: string
          court_id: string
          created_at?: string
          duration_minutes: number
          end_time: string
          id?: string
          operation_id: string
          quoted_rental_price?: number
          requested_participant_ids?: string[]
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sport_id: string
          start_time: string
          status?: string
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          accepted_booking_id?: string | null
          arena_id?: string
          athlete_id?: string
          court_id?: string
          created_at?: string
          duration_minutes?: number
          end_time?: string
          id?: string
          operation_id?: string
          quoted_rental_price?: number
          requested_participant_ids?: string[]
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sport_id?: string
          start_time?: string
          status?: string
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_booking_requests_accepted_booking_id_fkey"
            columns: ["accepted_booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_booking_requests_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_booking_requests_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_booking_requests_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_booking_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_booking_requests_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_booking_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_ai_agents: {
        Row: {
          arena_id: string
          created_at: string
          created_by: string | null
          enabled: boolean
          fallback_message: string | null
          id: string
          max_output_tokens: number
          model: string
          monthly_token_cap: number | null
          persona_prompt: string | null
          status: string
          temperature: number
          updated_at: string
        }
        Insert: {
          arena_id: string
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          fallback_message?: string | null
          id?: string
          max_output_tokens?: number
          model?: string
          monthly_token_cap?: number | null
          persona_prompt?: string | null
          status?: string
          temperature?: number
          updated_at?: string
        }
        Update: {
          arena_id?: string
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          fallback_message?: string | null
          id?: string
          max_output_tokens?: number
          model?: string
          monthly_token_cap?: number | null
          persona_prompt?: string | null
          status?: string
          temperature?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "arena_ai_agents_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: true
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_ai_agents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_comodidades: {
        Row: {
          arena_id: string
          comodidade_id: string
        }
        Insert: {
          arena_id: string
          comodidade_id: string
        }
        Update: {
          arena_id?: string
          comodidade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "arena_comodidades_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_comodidades_comodidade_id_fkey"
            columns: ["comodidade_id"]
            isOneToOne: false
            referencedRelation: "comodidades"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_highlights: {
        Row: {
          active: boolean
          arena_id: string
          city_id: number | null
          created_at: string
          description: string | null
          ends_at: string | null
          id: string
          image_url: string | null
          priority: number
          sport_id: string | null
          starts_at: string
          title: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          arena_id: string
          city_id?: number | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          priority?: number
          sport_id?: string | null
          starts_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          arena_id?: string
          city_id?: number | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          priority?: number
          sport_id?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "arena_highlights_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_highlights_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["codigo_ibge"]
          },
          {
            foreignKeyName: "arena_highlights_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_notifications: {
        Row: {
          arena_id: string
          atleta_id: string | null
          body: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          payload: Json
          read_at: string | null
          title: string
          type: string
        }
        Insert: {
          arena_id: string
          atleta_id?: string | null
          body?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          payload?: Json
          read_at?: string | null
          title: string
          type: string
        }
        Update: {
          arena_id?: string
          atleta_id?: string | null
          body?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          payload?: Json
          read_at?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "arena_notifications_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_notifications_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_payment_accounts: {
        Row: {
          commission_mode: string
          commission_fixed_cents: number
          activated_at: string | null
          arena_id: string
          asaas_account_id: string | null
          asaas_api_key_secret_id: string | null
          asaas_wallet_id: string | null
          bank_account_info_status: string
          commercial_info_status: string
          created_at: string
          credential_recovery_pending: boolean
          documentation_status: string
          holder_document: string | null
          holder_name: string | null
          id: string
          last_status_checked_at: string | null
          metadata: Json
          onboarding_status: string
          onboarding_url: string | null
          payment_flow: string
          pix_key: string | null
          platform_fee_basis_points: number
          provider: string
          status: string
          updated_at: string
          webhook_token_hash: string | null
        }
        Insert: {
          commission_mode?: string
          commission_fixed_cents?: number
          activated_at?: string | null
          arena_id: string
          asaas_account_id?: string | null
          asaas_api_key_secret_id?: string | null
          asaas_wallet_id?: string | null
          bank_account_info_status?: string
          commercial_info_status?: string
          created_at?: string
          credential_recovery_pending?: boolean
          documentation_status?: string
          holder_document?: string | null
          holder_name?: string | null
          id?: string
          last_status_checked_at?: string | null
          metadata?: Json
          onboarding_status?: string
          onboarding_url?: string | null
          payment_flow?: string
          pix_key?: string | null
          platform_fee_basis_points?: number
          provider?: string
          status?: string
          updated_at?: string
          webhook_token_hash?: string | null
        }
        Update: {
          commission_mode?: string
          commission_fixed_cents?: number
          activated_at?: string | null
          arena_id?: string
          asaas_account_id?: string | null
          asaas_api_key_secret_id?: string | null
          asaas_wallet_id?: string | null
          bank_account_info_status?: string
          commercial_info_status?: string
          created_at?: string
          credential_recovery_pending?: boolean
          documentation_status?: string
          holder_document?: string | null
          holder_name?: string | null
          id?: string
          last_status_checked_at?: string | null
          metadata?: Json
          onboarding_status?: string
          onboarding_url?: string | null
          payment_flow?: string
          pix_key?: string | null
          platform_fee_basis_points?: number
          provider?: string
          status?: string
          updated_at?: string
          webhook_token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "arena_payment_accounts_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_promotions: {
        Row: {
          active: boolean
          arena_id: string
          court_id: string | null
          created_at: string
          description: string | null
          end_time: string | null
          ends_at: string | null
          id: string
          image_url: string | null
          original_price: number | null
          price: number | null
          priority: number
          sport_id: string | null
          start_time: string | null
          starts_at: string
          title: string
          updated_at: string
          weekday: number | null
        }
        Insert: {
          active?: boolean
          arena_id: string
          court_id?: string | null
          created_at?: string
          description?: string | null
          end_time?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          original_price?: number | null
          price?: number | null
          priority?: number
          sport_id?: string | null
          start_time?: string | null
          starts_at?: string
          title: string
          updated_at?: string
          weekday?: number | null
        }
        Update: {
          active?: boolean
          arena_id?: string
          court_id?: string | null
          created_at?: string
          description?: string | null
          end_time?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          original_price?: number | null
          price?: number | null
          priority?: number
          sport_id?: string | null
          start_time?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
          weekday?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "arena_promotions_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_promotions_court_arena_consistency_fkey"
            columns: ["court_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "arena_promotions_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_promotions_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_sports: {
        Row: {
          arena_id: string
          sport_id: string
        }
        Insert: {
          arena_id: string
          sport_id: string
        }
        Update: {
          arena_id?: string
          sport_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "arena_sports_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_sports_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_subscriptions: {
        Row: {
          arena_id: string
          billing_snapshot: Json | null
          cancel_at_period_end: boolean
          canceled_at: string | null
          created_at: string
          current_period_end: string | null
          experimental_started_at: string | null
          gateway_checkout_id: string | null
          gateway_customer_id: string | null
          gateway_subscription_id: string | null
          id: string
          plan_id: string | null
          plan_key: string
          status: string
          updated_at: string
        }
        Insert: {
          arena_id: string
          billing_snapshot?: Json | null
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          experimental_started_at?: string | null
          gateway_checkout_id?: string | null
          gateway_customer_id?: string | null
          gateway_subscription_id?: string | null
          id?: string
          plan_id?: string | null
          plan_key: string
          status?: string
          updated_at?: string
        }
        Update: {
          arena_id?: string
          billing_snapshot?: Json | null
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          experimental_started_at?: string | null
          gateway_checkout_id?: string | null
          gateway_customer_id?: string | null
          gateway_subscription_id?: string | null
          id?: string
          plan_id?: string | null
          plan_key?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "arena_subscriptions_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: true
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      arena_users: {
        Row: {
          arena_id: string
          created_at: string
          id: string
          role: string
          station_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          arena_id: string
          created_at?: string
          id?: string
          role?: string
          station_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          arena_id?: string
          created_at?: string
          id?: string
          role?: string
          station_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "arena_users_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_users_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_users_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      arenas: {
        Row: {
          accepts_app_booking_requests: boolean
          address: Json | null
          app_booking_mode: string
          app_discoverable: boolean
          banner_url: string | null
          complement: string | null
          cpf_cnpj: string | null
          created_at: string
          description: string | null
          email: string | null
          facebook: string | null
          id: string
          id_municipio: number | null
          instagram: string | null
          legal_name: string | null
          location: unknown
          name: string
          neighborhood: string | null
          nome_moeda_virtual: string | null
          number: string | null
          opening_hours: Json | null
          owner_id: string | null
          phone: string | null
          platform_kind: string
          public_slug: string | null
          show_presence: boolean | null
          sports: string[] | null
          status: string | null
          tiktok: string | null
          zip_code: string | null
        }
        Insert: {
          accepts_app_booking_requests?: boolean
          address?: Json | null
          app_booking_mode?: string
          app_discoverable?: boolean
          banner_url?: string | null
          complement?: string | null
          cpf_cnpj?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          facebook?: string | null
          id?: string
          id_municipio?: number | null
          instagram?: string | null
          legal_name?: string | null
          location?: unknown
          name: string
          neighborhood?: string | null
          nome_moeda_virtual?: string | null
          number?: string | null
          opening_hours?: Json | null
          owner_id?: string | null
          phone?: string | null
          platform_kind?: string
          public_slug?: string | null
          show_presence?: boolean | null
          sports?: string[] | null
          status?: string | null
          tiktok?: string | null
          zip_code?: string | null
        }
        Update: {
          accepts_app_booking_requests?: boolean
          address?: Json | null
          app_booking_mode?: string
          app_discoverable?: boolean
          banner_url?: string | null
          complement?: string | null
          cpf_cnpj?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          facebook?: string | null
          id?: string
          id_municipio?: number | null
          instagram?: string | null
          legal_name?: string | null
          location?: unknown
          name?: string
          neighborhood?: string | null
          nome_moeda_virtual?: string | null
          number?: string | null
          opening_hours?: Json | null
          owner_id?: string | null
          phone?: string | null
          platform_kind?: string
          public_slug?: string | null
          show_presence?: boolean | null
          sports?: string[] | null
          status?: string | null
          tiktok?: string | null
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "arenas_municipio_id_fkey"
            columns: ["id_municipio"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["codigo_ibge"]
          },
          {
            foreignKeyName: "arenas_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      arenas_atleta: {
        Row: {
          data_criacao: string
          id: string
          id_arena: string
          id_atleta: string
          origem: Database["public"]["Enums"]["origem_vinculo_arena"] | null
        }
        Insert: {
          data_criacao?: string
          id?: string
          id_arena: string
          id_atleta: string
          origem?: Database["public"]["Enums"]["origem_vinculo_arena"] | null
        }
        Update: {
          data_criacao?: string
          id?: string
          id_arena?: string
          id_atleta?: string
          origem?: Database["public"]["Enums"]["origem_vinculo_arena"] | null
        }
        Relationships: [
          {
            foreignKeyName: "arenas_atleta_id_arena_fkey"
            columns: ["id_arena"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arenas_atleta_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_app_entitlements: {
        Row: {
          atleta_id: string
          created_at: string
          current_period_end: string | null
          expires_at: string | null
          id: string
          metadata: Json
          plan: string
          status: string
          updated_at: string
        }
        Insert: {
          atleta_id: string
          created_at?: string
          current_period_end?: string | null
          expires_at?: string | null
          id?: string
          metadata?: Json
          plan?: string
          status?: string
          updated_at?: string
        }
        Update: {
          atleta_id?: string
          created_at?: string
          current_period_end?: string | null
          expires_at?: string | null
          id?: string
          metadata?: Json
          plan?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "athlete_app_entitlements_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: true
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_app_plan_catalog: {
        Row: {
          billing_period: string
          created_at: string
          currency: string
          features: Json
          is_active: boolean
          key: string
          label: string
          price_cents: number
          store_product_id: string
          updated_at: string
        }
        Insert: {
          billing_period?: string
          created_at?: string
          currency?: string
          features?: Json
          is_active?: boolean
          key: string
          label: string
          price_cents: number
          store_product_id: string
          updated_at?: string
        }
        Update: {
          billing_period?: string
          created_at?: string
          currency?: string
          features?: Json
          is_active?: boolean
          key?: string
          label?: string
          price_cents?: number
          store_product_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      athlete_billing_customers: {
        Row: {
          atleta_id: string
          claim_expires_at: string | null
          created_at: string
          external_reference: string
          gateway_customer_id: string | null
          id: string
          idempotency_key: string
          last_error: Json | null
          provider: string
          provider_account_id: string
          raw_response: Json
          reconciliation_required: boolean
          status: string
          updated_at: string
        }
        Insert: {
          atleta_id: string
          claim_expires_at?: string | null
          created_at?: string
          external_reference: string
          gateway_customer_id?: string | null
          id?: string
          idempotency_key: string
          last_error?: Json | null
          provider?: string
          provider_account_id: string
          raw_response?: Json
          reconciliation_required?: boolean
          status?: string
          updated_at?: string
        }
        Update: {
          atleta_id?: string
          claim_expires_at?: string | null
          created_at?: string
          external_reference?: string
          gateway_customer_id?: string | null
          id?: string
          idempotency_key?: string
          last_error?: Json | null
          provider?: string
          provider_account_id?: string
          raw_response?: Json
          reconciliation_required?: boolean
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "athlete_billing_customers_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_store_purchase_audit: {
        Row: {
          atleta_id: string
          created_at: string
          event_type: string
          id: string
          metadata: Json
          platform: string
          provider_status: string | null
          receipt_fingerprint: string
          subscription_id: string | null
        }
        Insert: {
          atleta_id: string
          created_at?: string
          event_type: string
          id?: string
          metadata?: Json
          platform: string
          provider_status?: string | null
          receipt_fingerprint: string
          subscription_id?: string | null
        }
        Update: {
          atleta_id?: string
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json
          platform?: string
          provider_status?: string | null
          receipt_fingerprint?: string
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "athlete_store_purchase_audit_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "athlete_store_purchase_audit_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "athlete_store_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      athlete_store_subscriptions: {
        Row: {
          atleta_id: string
          created_at: string
          current_period_end: string | null
          expires_at: string | null
          id: string
          last_verified_at: string | null
          original_transaction_id: string | null
          platform: string
          product_id: string
          purchase_token: string | null
          raw_response: Json
          status: string
          transaction_id: string | null
          updated_at: string
        }
        Insert: {
          atleta_id: string
          created_at?: string
          current_period_end?: string | null
          expires_at?: string | null
          id?: string
          last_verified_at?: string | null
          original_transaction_id?: string | null
          platform: string
          product_id: string
          purchase_token?: string | null
          raw_response?: Json
          status?: string
          transaction_id?: string | null
          updated_at?: string
        }
        Update: {
          atleta_id?: string
          created_at?: string
          current_period_end?: string | null
          expires_at?: string | null
          id?: string
          last_verified_at?: string | null
          original_transaction_id?: string | null
          platform?: string
          product_id?: string
          purchase_token?: string | null
          raw_response?: Json
          status?: string
          transaction_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "athlete_store_subscriptions_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      atleta: {
        Row: {
          bairro: string | null
          cep: string | null
          compartilha_info: boolean | null
          complemento: string | null
          cpf: string | null
          created_at: string
          data_nascimento: string | null
          descricao_perfil: string | null
          endereco: string | null
          endereco_numero: string | null
          facebook: string | null
          foto_url: string | null
          id: string
          id_arena_cadastro: string | null
          id_municipio: number | null
          id_users: string
          instagram: string | null
          nome_perfil: string
          origem_cadastro: string | null
          push_last_sent_at: string | null
          push_notifications_enabled: boolean
          push_token: string | null
          telefone: string | null
          tiktok: string | null
          updated_at: string
        }
        Insert: {
          bairro?: string | null
          cep?: string | null
          compartilha_info?: boolean | null
          complemento?: string | null
          cpf?: string | null
          created_at?: string
          data_nascimento?: string | null
          descricao_perfil?: string | null
          endereco?: string | null
          endereco_numero?: string | null
          facebook?: string | null
          foto_url?: string | null
          id?: string
          id_arena_cadastro?: string | null
          id_municipio?: number | null
          id_users: string
          instagram?: string | null
          nome_perfil: string
          origem_cadastro?: string | null
          push_last_sent_at?: string | null
          push_notifications_enabled?: boolean
          push_token?: string | null
          telefone?: string | null
          tiktok?: string | null
          updated_at?: string
        }
        Update: {
          bairro?: string | null
          cep?: string | null
          compartilha_info?: boolean | null
          complemento?: string | null
          cpf?: string | null
          created_at?: string
          data_nascimento?: string | null
          descricao_perfil?: string | null
          endereco?: string | null
          endereco_numero?: string | null
          facebook?: string | null
          foto_url?: string | null
          id?: string
          id_arena_cadastro?: string | null
          id_municipio?: number | null
          id_users?: string
          instagram?: string | null
          nome_perfil?: string
          origem_cadastro?: string | null
          push_last_sent_at?: string | null
          push_notifications_enabled?: boolean
          push_token?: string | null
          telefone?: string | null
          tiktok?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "atleta_id_arena_cadastro_fkey"
            columns: ["id_arena_cadastro"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atleta_id_users_fkey"
            columns: ["id_users"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_atleta_municipio"
            columns: ["id_municipio"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["codigo_ibge"]
          },
        ]
      }
      atleta_arena_favoritos: {
        Row: {
          created_at: string
          id: string
          id_arena: string
          id_atleta: string
        }
        Insert: {
          created_at?: string
          id?: string
          id_arena: string
          id_atleta: string
        }
        Update: {
          created_at?: string
          id?: string
          id_arena?: string
          id_atleta?: string
        }
        Relationships: [
          {
            foreignKeyName: "atleta_arena_favoritos_id_arena_fkey"
            columns: ["id_arena"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atleta_arena_favoritos_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      atleta_conexoes: {
        Row: {
          data_criacao: string
          data_resposta: string | null
          id: string
          id_atleta_solicitado: string
          id_atleta_solicitante: string
          status: string
        }
        Insert: {
          data_criacao?: string
          data_resposta?: string | null
          id?: string
          id_atleta_solicitado: string
          id_atleta_solicitante: string
          status?: string
        }
        Update: {
          data_criacao?: string
          data_resposta?: string | null
          id?: string
          id_atleta_solicitado?: string
          id_atleta_solicitante?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "atleta_conexoes_solicitado_fkey"
            columns: ["id_atleta_solicitado"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atleta_conexoes_solicitante_fkey"
            columns: ["id_atleta_solicitante"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      atleta_esporte_historico: {
        Row: {
          data_criacao: string
          id: string
          id_atleta: string
          id_esporte: string | null
          id_nivel_anterior: string | null
          id_nivel_habilidade_esporte: string
          id_nivel_novo: string | null
          is_public: boolean
          metadata: Json
          origem: string
        }
        Insert: {
          data_criacao?: string
          id?: string
          id_atleta: string
          id_esporte?: string | null
          id_nivel_anterior?: string | null
          id_nivel_habilidade_esporte: string
          id_nivel_novo?: string | null
          is_public?: boolean
          metadata?: Json
          origem?: string
        }
        Update: {
          data_criacao?: string
          id?: string
          id_atleta?: string
          id_esporte?: string | null
          id_nivel_anterior?: string | null
          id_nivel_habilidade_esporte?: string
          id_nivel_novo?: string | null
          is_public?: boolean
          metadata?: Json
          origem?: string
        }
        Relationships: [
          {
            foreignKeyName: "atleta_esporte_historico_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atleta_esporte_historico_id_esporte_fkey"
            columns: ["id_esporte"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atleta_esporte_historico_id_nivel_anterior_fkey"
            columns: ["id_nivel_anterior"]
            isOneToOne: false
            referencedRelation: "nivel_habilidade_esporte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atleta_esporte_historico_id_nivel_fkey"
            columns: ["id_nivel_habilidade_esporte"]
            isOneToOne: false
            referencedRelation: "nivel_habilidade_esporte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atleta_esporte_historico_id_nivel_novo_fkey"
            columns: ["id_nivel_novo"]
            isOneToOne: false
            referencedRelation: "nivel_habilidade_esporte"
            referencedColumns: ["id"]
          },
        ]
      }
      atleta_esportes: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          id_atleta: string
          id_esporte: string
          id_nivel_habilidade_esporte: string | null
        }
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          id_atleta: string
          id_esporte: string
          id_nivel_habilidade_esporte?: string | null
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          id_atleta?: string
          id_esporte?: string
          id_nivel_habilidade_esporte?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "atleta_esportes_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atleta_esportes_id_esporte_fkey"
            columns: ["id_esporte"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "atleta_esportes_id_nivel_habilidade_esporte_fkey"
            columns: ["id_nivel_habilidade_esporte"]
            isOneToOne: false
            referencedRelation: "nivel_habilidade_esporte"
            referencedColumns: ["id"]
          },
        ]
      }
      atleta_locations: {
        Row: {
          id_atleta: string
          location: unknown
          updated_at: string | null
        }
        Insert: {
          id_atleta: string
          location: unknown
          updated_at?: string | null
        }
        Update: {
          id_atleta?: string
          location?: unknown
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "atleta_locations_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: true
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          actor_type: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          metadata: Json | null
          new_value: Json | null
          old_value: Json | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_type: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          metadata?: Json | null
          new_value?: Json | null
          old_value?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_type?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          metadata?: Json | null
          new_value?: Json | null
          old_value?: Json | null
        }
        Relationships: []
      }
      booking_participants: {
        Row: {
          atleta_id: string
          booking_id: string
          created_at: string | null
          funcao: string
          id: string
          id_time: string | null
          pago_em: string | null
          status: string
          valor: number | null
        }
        Insert: {
          atleta_id: string
          booking_id: string
          created_at?: string | null
          funcao?: string
          id?: string
          id_time?: string | null
          pago_em?: string | null
          status?: string
          valor?: number | null
        }
        Update: {
          atleta_id?: string
          booking_id?: string
          created_at?: string | null
          funcao?: string
          id?: string
          id_time?: string | null
          pago_em?: string | null
          status?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_participants_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_participants_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_participants_id_time_fkey"
            columns: ["id_time"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_cobranca_pagamentos: {
        Row: {
          arena_id: string
          cobranca_id: string
          created_at: string
          data_pagamento: string
          id: string
          modo_pagamento_id: string | null
          observacao: string | null
          registered_by: string | null
          transaction_id: string | null
          valor: number
        }
        Insert: {
          arena_id: string
          cobranca_id: string
          created_at?: string
          data_pagamento: string
          id?: string
          modo_pagamento_id?: string | null
          observacao?: string | null
          registered_by?: string | null
          transaction_id?: string | null
          valor: number
        }
        Update: {
          arena_id?: string
          cobranca_id?: string
          created_at?: string
          data_pagamento?: string
          id?: string
          modo_pagamento_id?: string | null
          observacao?: string | null
          registered_by?: string | null
          transaction_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_cobranca_pagamentos_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_cobranca_pagamentos_cobranca_id_fkey"
            columns: ["cobranca_id"]
            isOneToOne: false
            referencedRelation: "booking_cobrancas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_cobranca_pagamentos_modo_pagamento_id_fkey"
            columns: ["modo_pagamento_id"]
            isOneToOne: false
            referencedRelation: "modo_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_cobranca_pagamentos_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_cobranca_pagamentos_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_cobrancas: {
        Row: {
          arena_id: string
          atleta_id: string | null
          booking_id: string
          created_at: string
          created_by: string | null
          id: string
          nome: string
          pago_em: string | null
          responsavel: boolean
          status: string | null
          updated_at: string
          valor_devido: number
          valor_pago: number
          valor_servicos: number
        }
        Insert: {
          arena_id: string
          atleta_id?: string | null
          booking_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          nome: string
          pago_em?: string | null
          responsavel?: boolean
          status?: string | null
          updated_at?: string
          valor_devido: number
          valor_pago?: number
          valor_servicos?: number
        }
        Update: {
          arena_id?: string
          atleta_id?: string | null
          booking_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          nome?: string
          pago_em?: string | null
          responsavel?: boolean
          status?: string | null
          updated_at?: string
          valor_devido?: number
          valor_pago?: number
          valor_servicos?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_cobrancas_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_cobrancas_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_cobrancas_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_cobrancas_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_payment_transition_events: {
        Row: {
          booking_id: string
          booking_payment_id: string
          created_at: string
          from_status: string
          id: string
          payload: Json
          source: string
          to_status: string
        }
        Insert: {
          booking_id: string
          booking_payment_id: string
          created_at?: string
          from_status: string
          id?: string
          payload?: Json
          source?: string
          to_status: string
        }
        Update: {
          booking_id?: string
          booking_payment_id?: string
          created_at?: string
          from_status?: string
          id?: string
          payload?: Json
          source?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_payment_transition_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_payment_transition_events_booking_payment_id_fkey"
            columns: ["booking_payment_id"]
            isOneToOne: false
            referencedRelation: "booking_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_payment_webhook_events: {
        Row: {
          booking_id: string | null
          booking_payment_id: string | null
          created_at: string
          error_message: string | null
          event_type: string
          id: string
          payload: Json | null
          processed_at: string | null
          provider: string
          provider_event_id: string
          received_at: string
          status: string
          updated_at: string
        }
        Insert: {
          booking_id?: string | null
          booking_payment_id?: string | null
          created_at?: string
          error_message?: string | null
          event_type: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          provider?: string
          provider_event_id: string
          received_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          booking_id?: string | null
          booking_payment_id?: string | null
          created_at?: string
          error_message?: string | null
          event_type?: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          provider?: string
          provider_event_id?: string
          received_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_payment_webhook_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_payment_webhook_events_booking_payment_id_fkey"
            columns: ["booking_payment_id"]
            isOneToOne: false
            referencedRelation: "booking_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_payments: {
        Row: {
          commission_mode: string
          commission_fixed_cents: number
          provider_net_amount_cents: number | null
          commission_settled: boolean
          amount_cents: number
          arena_id: string
          arena_split_basis_points: number
          atleta_id: string
          attempt_count: number
          booking_id: string
          created_at: string
          expired_at: string | null
          external_reference: string
          failed_at: string | null
          gateway_customer_id: string | null
          gateway_payment_id: string | null
          id: string
          idempotency_key: string
          last_attempt_at: string | null
          last_error: Json | null
          merchant_model: string
          paid_at: string | null
          pix_expires_at: string | null
          pix_payload: string | null
          pix_qr_code_base64: string | null
          platform_fee_amount_cents: number | null
          platform_fee_basis_points: number
          platform_split_checked_at: string | null
          platform_split_reconciliation_required: boolean
          platform_split_refusal_reason: string | null
          platform_split_status: string
          provider: string
          provider_account_id: string
          raw_response: Json
          reconciliation_required: boolean
          retry_after: string | null
          status: string
          updated_at: string
        }
        Insert: {
          commission_mode?: string
          commission_fixed_cents?: number
          provider_net_amount_cents?: number | null
          commission_settled?: boolean
          amount_cents: number
          arena_id: string
          arena_split_basis_points?: number
          atleta_id: string
          attempt_count?: number
          booking_id: string
          created_at?: string
          expired_at?: string | null
          external_reference: string
          failed_at?: string | null
          gateway_customer_id?: string | null
          gateway_payment_id?: string | null
          id?: string
          idempotency_key: string
          last_attempt_at?: string | null
          last_error?: Json | null
          merchant_model?: string
          paid_at?: string | null
          pix_expires_at?: string | null
          pix_payload?: string | null
          pix_qr_code_base64?: string | null
          platform_fee_amount_cents?: number | null
          platform_fee_basis_points?: number
          platform_split_checked_at?: string | null
          platform_split_reconciliation_required?: boolean
          platform_split_refusal_reason?: string | null
          platform_split_status?: string
          provider?: string
          provider_account_id: string
          raw_response?: Json
          reconciliation_required?: boolean
          retry_after?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          commission_mode?: string
          commission_fixed_cents?: number
          provider_net_amount_cents?: number | null
          commission_settled?: boolean
          amount_cents?: number
          arena_id?: string
          arena_split_basis_points?: number
          atleta_id?: string
          attempt_count?: number
          booking_id?: string
          created_at?: string
          expired_at?: string | null
          external_reference?: string
          failed_at?: string | null
          gateway_customer_id?: string | null
          gateway_payment_id?: string | null
          id?: string
          idempotency_key?: string
          last_attempt_at?: string | null
          last_error?: Json | null
          merchant_model?: string
          paid_at?: string | null
          pix_expires_at?: string | null
          pix_payload?: string | null
          pix_qr_code_base64?: string | null
          platform_fee_amount_cents?: number | null
          platform_fee_basis_points?: number
          platform_split_checked_at?: string | null
          platform_split_reconciliation_required?: boolean
          platform_split_refusal_reason?: string | null
          platform_split_status?: string
          provider?: string
          provider_account_id?: string
          raw_response?: Json
          reconciliation_required?: boolean
          retry_after?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_payments_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_payments_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_result_confirmations: {
        Row: {
          atleta_id: string
          booking_result_id: string
          created_at: string
          id: string
          note: string | null
          status: string
          updated_at: string
        }
        Insert: {
          atleta_id: string
          booking_result_id: string
          created_at?: string
          id?: string
          note?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          atleta_id?: string
          booking_result_id?: string
          created_at?: string
          id?: string
          note?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_result_confirmations_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_result_confirmations_booking_result_id_fkey"
            columns: ["booking_result_id"]
            isOneToOne: false
            referencedRelation: "booking_results"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_result_players: {
        Row: {
          atleta_id: string
          created_at: string
          id: string
          side_id: string
        }
        Insert: {
          atleta_id: string
          created_at?: string
          id?: string
          side_id: string
        }
        Update: {
          atleta_id?: string
          created_at?: string
          id?: string
          side_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_result_players_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_result_players_side_id_fkey"
            columns: ["side_id"]
            isOneToOne: false
            referencedRelation: "booking_result_sides"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_result_sides: {
        Row: {
          booking_result_id: string
          created_at: string
          id: string
          id_time: string | null
          label: string
          score: number
        }
        Insert: {
          booking_result_id: string
          created_at?: string
          id?: string
          id_time?: string | null
          label: string
          score?: number
        }
        Update: {
          booking_result_id?: string
          created_at?: string
          id?: string
          id_time?: string | null
          label?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_result_sides_booking_result_id_fkey"
            columns: ["booking_result_id"]
            isOneToOne: false
            referencedRelation: "booking_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_result_sides_id_time_fkey"
            columns: ["id_time"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_results: {
        Row: {
          booking_id: string
          confirmed_at: string | null
          created_at: string
          id: string
          metadata: Json
          reported_by: string
          status: string
          updated_at: string
        }
        Insert: {
          booking_id: string
          confirmed_at?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          reported_by: string
          status?: string
          updated_at?: string
        }
        Update: {
          booking_id?: string
          confirmed_at?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          reported_by?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_results_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_results_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_services: {
        Row: {
          booking_id: string
          created_at: string
          id: string
          product_id: string
          quantity: number
          unit_price: number
        }
        Insert: {
          booking_id: string
          created_at?: string
          id?: string
          product_id: string
          quantity?: number
          unit_price: number
        }
        Update: {
          booking_id?: string
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_services_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_services_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          arena_id: string
          athlete_id: string | null
          athlete_name: string | null
          booking_type: string | null
          cobranca_por_participante: boolean
          court_id: string
          created_at: string
          end_time: string
          id: string
          payment_confirmed_at: string | null
          payment_expires_at: string | null
          plano_mensalista_id: string | null
          price: number | null
          recurrence_id: string | null
          rental_price: number
          sport_id: string | null
          start_time: string
          status: string | null
        }
        Insert: {
          arena_id: string
          athlete_id?: string | null
          athlete_name?: string | null
          booking_type?: string | null
          cobranca_por_participante?: boolean
          court_id: string
          created_at?: string
          end_time: string
          id?: string
          payment_confirmed_at?: string | null
          payment_expires_at?: string | null
          plano_mensalista_id?: string | null
          price?: number | null
          recurrence_id?: string | null
          rental_price?: number
          sport_id?: string | null
          start_time: string
          status?: string | null
        }
        Update: {
          arena_id?: string
          athlete_id?: string | null
          athlete_name?: string | null
          booking_type?: string | null
          cobranca_por_participante?: boolean
          court_id?: string
          created_at?: string
          end_time?: string
          id?: string
          payment_confirmed_at?: string | null
          payment_expires_at?: string | null
          plano_mensalista_id?: string | null
          price?: number | null
          recurrence_id?: string | null
          rental_price?: number
          sport_id?: string | null
          start_time?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_court_arena_consistency_fkey"
            columns: ["court_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "bookings_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_plano_mensalista_id_fkey"
            columns: ["plano_mensalista_id"]
            isOneToOne: false
            referencedRelation: "planos_mensalista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      caixa_sessions: {
        Row: {
          arena_id: string
          closed_at: string | null
          closed_by: string | null
          closing_balance: number | null
          closing_notes: string | null
          created_at: string
          id: string
          opened_at: string
          opened_by: string
          opening_balance: number
          opening_notes: string | null
          status: string
          total_entradas: number | null
          total_saidas: number | null
          total_saidas_dinheiro: number | null
          total_entradas_dinheiro: number | null
          totais_por_modo: Json | null
          updated_at: string
        }
        Insert: {
          arena_id: string
          closed_at?: string | null
          closed_by?: string | null
          closing_balance?: number | null
          closing_notes?: string | null
          created_at?: string
          id?: string
          opened_at?: string
          opened_by: string
          opening_balance: number
          opening_notes?: string | null
          status?: string
          total_entradas?: number | null
          total_saidas?: number | null
          total_saidas_dinheiro?: number | null
          total_entradas_dinheiro?: number | null
          totais_por_modo?: Json | null
          updated_at?: string
        }
        Update: {
          arena_id?: string
          closed_at?: string | null
          closed_by?: string | null
          closing_balance?: number | null
          closing_notes?: string | null
          created_at?: string
          id?: string
          opened_at?: string
          opened_by?: string
          opening_balance?: number
          opening_notes?: string | null
          status?: string
          total_entradas?: number | null
          total_saidas?: number | null
          total_saidas_dinheiro?: number | null
          total_entradas_dinheiro?: number | null
          totais_por_modo?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "caixa_sessions_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_sessions_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixa_sessions_opened_by_fkey"
            columns: ["opened_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      championship_categories: {
        Row: {
          archived_at: string | null
          arena_id: string
          capacity: number | null
          cash_hold_hours: number
          championship_id: string
          circuit_category_id: string | null
          composition: string
          created_at: string
          division: string | null
          draw_status: string
          fee: number
          format: string
          format_config: Json
          id: string
          level_id: string | null
          max_age: number | null
          min_age: number | null
          min_entries: number | null
          name: string
          pay_at_venue_enabled: boolean | null
          position: number
          registration_closes_at: string | null
          registration_opens_at: string | null
          revision: number
          sport_id: string
          team_size: number | null
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          arena_id: string
          capacity?: number | null
          cash_hold_hours?: number
          championship_id: string
          circuit_category_id?: string | null
          composition: string
          created_at?: string
          division?: string | null
          draw_status?: string
          fee?: number
          format: string
          format_config?: Json
          id?: string
          level_id?: string | null
          max_age?: number | null
          min_age?: number | null
          min_entries?: number | null
          name: string
          pay_at_venue_enabled?: boolean | null
          position?: number
          registration_closes_at?: string | null
          registration_opens_at?: string | null
          revision?: number
          sport_id: string
          team_size?: number | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          arena_id?: string
          capacity?: number | null
          cash_hold_hours?: number
          championship_id?: string
          circuit_category_id?: string | null
          composition?: string
          created_at?: string
          division?: string | null
          draw_status?: string
          fee?: number
          format?: string
          format_config?: Json
          id?: string
          level_id?: string | null
          max_age?: number | null
          min_age?: number | null
          min_entries?: number | null
          name?: string
          pay_at_venue_enabled?: boolean | null
          position?: number
          registration_closes_at?: string | null
          registration_opens_at?: string | null
          revision?: number
          sport_id?: string
          team_size?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_categories_championship_fkey"
            columns: ["championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championships"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "championship_categories_circuit_category_id_fkey"
            columns: ["circuit_category_id"]
            isOneToOne: false
            referencedRelation: "championship_circuit_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_categories_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "nivel_habilidade_esporte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_categories_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      championship_checkins: {
        Row: {
          arena_id: string
          championship_id: string
          checked_in_at: string
          checked_in_by: string | null
          credential_code: string
          id: string
          registration_id: string | null
          ticket_id: string | null
        }
        Insert: {
          arena_id: string
          championship_id: string
          checked_in_at?: string
          checked_in_by?: string | null
          credential_code: string
          id?: string
          registration_id?: string | null
          ticket_id?: string | null
        }
        Update: {
          arena_id?: string
          championship_id?: string
          checked_in_at?: string
          checked_in_by?: string | null
          credential_code?: string
          id?: string
          registration_id?: string | null
          ticket_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "championship_checkins_championship_fkey"
            columns: ["championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championships"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "championship_checkins_checked_in_by_fkey"
            columns: ["checked_in_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_checkins_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "championship_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_checkins_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "championship_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      championship_circuit_categories: {
        Row: {
          arena_id: string
          circuit_id: string
          composition: string
          created_at: string
          id: string
          name: string
          position: number
          revision: number
          updated_at: string
        }
        Insert: {
          arena_id: string
          circuit_id: string
          composition: string
          created_at?: string
          id?: string
          name: string
          position?: number
          revision?: number
          updated_at?: string
        }
        Update: {
          arena_id?: string
          circuit_id?: string
          composition?: string
          created_at?: string
          id?: string
          name?: string
          position?: number
          revision?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_circuit_categories_circuit_fkey"
            columns: ["circuit_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_circuits"
            referencedColumns: ["id", "arena_id"]
          },
        ]
      }
      championship_circuit_stages: {
        Row: {
          arena_id: string
          championship_id: string
          circuit_id: string
          created_at: string
          final_eligibility: string | null
          final_eligibility_value: number | null
          is_final: boolean
          weight_percent: number
        }
        Insert: {
          arena_id: string
          championship_id: string
          circuit_id: string
          created_at?: string
          final_eligibility?: string | null
          final_eligibility_value?: number | null
          is_final?: boolean
          weight_percent?: number
        }
        Update: {
          arena_id?: string
          championship_id?: string
          circuit_id?: string
          created_at?: string
          final_eligibility?: string | null
          final_eligibility_value?: number | null
          is_final?: boolean
          weight_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "championship_circuit_stages_championship_fkey"
            columns: ["championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championships"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "championship_circuit_stages_circuit_fkey"
            columns: ["circuit_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_circuits"
            referencedColumns: ["id", "arena_id"]
          },
        ]
      }
      championship_circuits: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          arena_id: string
          code: string
          created_at: string
          created_by: string | null
          description: string | null
          finished_at: string | null
          id: string
          name: string
          published_at: string | null
          revision: number
          scoring: Json
          season_ends_on: string
          season_starts_on: string
          sport_id: string
          status: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          arena_id: string
          code: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          finished_at?: string | null
          id?: string
          name: string
          published_at?: string | null
          revision?: number
          scoring: Json
          season_ends_on: string
          season_starts_on: string
          sport_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          arena_id?: string
          code?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          finished_at?: string | null
          id?: string
          name?: string
          published_at?: string | null
          revision?: number
          scoring?: Json
          season_ends_on?: string
          season_starts_on?: string
          sport_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_circuits_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_circuits_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_circuits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_circuits_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      championship_court_windows: {
        Row: {
          arena_id: string
          booking_id: string
          championship_id: string
          created_at: string
          created_by: string | null
          id: string
        }
        Insert: {
          arena_id: string
          booking_id: string
          championship_id: string
          created_at?: string
          created_by?: string | null
          id?: string
        }
        Update: {
          arena_id?: string
          booking_id?: string
          championship_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_court_windows_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_court_windows_championship_fkey"
            columns: ["championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championships"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "championship_court_windows_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      championship_group_entries: {
        Row: {
          arena_id: string
          category_id: string
          created_at: string
          draw_lot: number
          group_id: string
          position: number
          registration_id: string
        }
        Insert: {
          arena_id: string
          category_id: string
          created_at?: string
          draw_lot: number
          group_id: string
          position: number
          registration_id: string
        }
        Update: {
          arena_id?: string
          category_id?: string
          created_at?: string
          draw_lot?: number
          group_id?: string
          position?: number
          registration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_group_entries_group_fkey"
            columns: ["group_id", "category_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_groups"
            referencedColumns: ["id", "category_id", "arena_id"]
          },
          {
            foreignKeyName: "championship_group_entries_registration_fkey"
            columns: ["registration_id", "category_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_registrations"
            referencedColumns: ["id", "category_id", "arena_id"]
          },
        ]
      }
      championship_groups: {
        Row: {
          arena_id: string
          category_id: string
          championship_id: string
          created_at: string
          id: string
          name: string
          position: number
        }
        Insert: {
          arena_id: string
          category_id: string
          championship_id: string
          created_at?: string
          id?: string
          name: string
          position: number
        }
        Update: {
          arena_id?: string
          category_id?: string
          championship_id?: string
          created_at?: string
          id?: string
          name?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "championship_groups_category_fkey"
            columns: ["category_id", "championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_categories"
            referencedColumns: ["id", "championship_id", "arena_id"]
          },
        ]
      }
      championship_match_events: {
        Row: {
          action: string
          actor_user_id: string | null
          arena_id: string
          category_id: string
          championship_id: string
          created_at: string
          id: string
          match_id: string | null
          operation_id: string
          payload: Json
          reason: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          arena_id: string
          category_id: string
          championship_id: string
          created_at?: string
          id?: string
          match_id?: string | null
          operation_id: string
          payload?: Json
          reason?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          arena_id?: string
          category_id?: string
          championship_id?: string
          created_at?: string
          id?: string
          match_id?: string | null
          operation_id?: string
          payload?: Json
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "championship_match_events_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_match_events_category_fkey"
            columns: ["category_id", "championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_categories"
            referencedColumns: ["id", "championship_id", "arena_id"]
          },
        ]
      }
      championship_matches: {
        Row: {
          arena_id: string
          bracket: string | null
          category_id: string
          championship_id: string
          court_id: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          entry_a_id: string | null
          entry_b_id: string | null
          group_id: string | null
          id: string
          next_loser_match_id: string | null
          next_loser_slot: string | null
          next_winner_match_id: string | null
          next_winner_slot: string | null
          number: number
          outcome: string | null
          position: number
          revision: number
          round: number
          scheduled_at: string | null
          score: Json | null
          source_a_group_id: string | null
          source_a_rank: number | null
          source_b_group_id: string | null
          source_b_rank: number | null
          stage: string
          status: string
          updated_at: string
          winner_slot: string | null
        }
        Insert: {
          arena_id: string
          bracket?: string | null
          category_id: string
          championship_id: string
          court_id?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          entry_a_id?: string | null
          entry_b_id?: string | null
          group_id?: string | null
          id?: string
          next_loser_match_id?: string | null
          next_loser_slot?: string | null
          next_winner_match_id?: string | null
          next_winner_slot?: string | null
          number: number
          outcome?: string | null
          position: number
          revision?: number
          round: number
          scheduled_at?: string | null
          score?: Json | null
          source_a_group_id?: string | null
          source_a_rank?: number | null
          source_b_group_id?: string | null
          source_b_rank?: number | null
          stage: string
          status?: string
          updated_at?: string
          winner_slot?: string | null
        }
        Update: {
          arena_id?: string
          bracket?: string | null
          category_id?: string
          championship_id?: string
          court_id?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          entry_a_id?: string | null
          entry_b_id?: string | null
          group_id?: string | null
          id?: string
          next_loser_match_id?: string | null
          next_loser_slot?: string | null
          next_winner_match_id?: string | null
          next_winner_slot?: string | null
          number?: number
          outcome?: string | null
          position?: number
          revision?: number
          round?: number
          scheduled_at?: string | null
          score?: Json | null
          source_a_group_id?: string | null
          source_a_rank?: number | null
          source_b_group_id?: string | null
          source_b_rank?: number | null
          stage?: string
          status?: string
          updated_at?: string
          winner_slot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "championship_matches_court_fkey"
            columns: ["court_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "championship_matches_category_fkey"
            columns: ["category_id", "championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_categories"
            referencedColumns: ["id", "championship_id", "arena_id"]
          },
          {
            foreignKeyName: "championship_matches_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_matches_entry_a_fkey"
            columns: ["entry_a_id", "category_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_registrations"
            referencedColumns: ["id", "category_id", "arena_id"]
          },
          {
            foreignKeyName: "championship_matches_entry_b_fkey"
            columns: ["entry_b_id", "category_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_registrations"
            referencedColumns: ["id", "category_id", "arena_id"]
          },
          {
            foreignKeyName: "championship_matches_group_fkey"
            columns: ["group_id", "category_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_groups"
            referencedColumns: ["id", "category_id", "arena_id"]
          },
          {
            foreignKeyName: "championship_matches_next_loser_fkey"
            columns: ["next_loser_match_id", "category_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_matches"
            referencedColumns: ["id", "category_id", "arena_id"]
          },
          {
            foreignKeyName: "championship_matches_next_winner_fkey"
            columns: ["next_winner_match_id", "category_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_matches"
            referencedColumns: ["id", "category_id", "arena_id"]
          },
          {
            foreignKeyName: "championship_matches_source_a_group_fkey"
            columns: ["source_a_group_id", "category_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_groups"
            referencedColumns: ["id", "category_id", "arena_id"]
          },
          {
            foreignKeyName: "championship_matches_source_b_group_fkey"
            columns: ["source_b_group_id", "category_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_groups"
            referencedColumns: ["id", "category_id", "arena_id"]
          },
        ]
      }
      championship_registration_members: {
        Row: {
          arena_id: string
          athlete_id: string
          category_id: string
          created_at: string
          position: number
          registration_id: string
        }
        Insert: {
          arena_id: string
          athlete_id: string
          category_id: string
          created_at?: string
          position: number
          registration_id: string
        }
        Update: {
          arena_id?: string
          athlete_id?: string
          category_id?: string
          created_at?: string
          position?: number
          registration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_registration_members_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_registration_members_registration_fkey"
            columns: ["registration_id", "category_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_registrations"
            referencedColumns: ["id", "category_id", "arena_id"]
          },
        ]
      }
      championship_registration_payment_events: {
        Row: {
          created_at: string
          error_message: string | null
          event_type: string
          id: string
          payload: Json | null
          payment_id: string | null
          processed_at: string | null
          provider: string
          provider_event_id: string
          received_at: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          event_type: string
          id?: string
          payload?: Json | null
          payment_id?: string | null
          processed_at?: string | null
          provider?: string
          provider_event_id: string
          received_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          event_type?: string
          id?: string
          payload?: Json | null
          payment_id?: string | null
          processed_at?: string | null
          provider?: string
          provider_event_id?: string
          received_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_registration_payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "championship_registration_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      championship_registration_payments: {
        Row: {
          amount_cents: number
          arena_id: string
          athlete_id: string
          attempt_count: number
          category_id: string
          commission_fixed_cents: number
          commission_mode: string
          commission_settled: boolean
          created_at: string
          external_reference: string
          gateway_customer_id: string | null
          gateway_payment_id: string | null
          id: string
          idempotency_key: string
          last_error: Json | null
          merchant_model: string
          paid_at: string | null
          pix_expires_at: string
          pix_payload: string | null
          pix_qr_code_base64: string | null
          platform_fee_amount_cents: number | null
          platform_fee_basis_points: number
          platform_split_refusal_reason: string | null
          platform_split_status: string
          provider: string
          provider_account_id: string
          provider_net_amount_cents: number | null
          reconciliation_required: boolean
          registration_id: string
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          arena_id: string
          athlete_id: string
          attempt_count?: number
          category_id: string
          commission_fixed_cents?: number
          commission_mode: string
          commission_settled?: boolean
          created_at?: string
          external_reference: string
          gateway_customer_id?: string | null
          gateway_payment_id?: string | null
          id?: string
          idempotency_key: string
          last_error?: Json | null
          merchant_model: string
          paid_at?: string | null
          pix_expires_at: string
          pix_payload?: string | null
          pix_qr_code_base64?: string | null
          platform_fee_amount_cents?: number | null
          platform_fee_basis_points: number
          platform_split_refusal_reason?: string | null
          platform_split_status?: string
          provider?: string
          provider_account_id: string
          provider_net_amount_cents?: number | null
          reconciliation_required?: boolean
          registration_id: string
          status: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          arena_id?: string
          athlete_id?: string
          attempt_count?: number
          category_id?: string
          commission_fixed_cents?: number
          commission_mode?: string
          commission_settled?: boolean
          created_at?: string
          external_reference?: string
          gateway_customer_id?: string | null
          gateway_payment_id?: string | null
          id?: string
          idempotency_key?: string
          last_error?: Json | null
          merchant_model?: string
          paid_at?: string | null
          pix_expires_at?: string
          pix_payload?: string | null
          pix_qr_code_base64?: string | null
          platform_fee_amount_cents?: number | null
          platform_fee_basis_points?: number
          platform_split_refusal_reason?: string | null
          platform_split_status?: string
          provider?: string
          provider_account_id?: string
          provider_net_amount_cents?: number | null
          reconciliation_required?: boolean
          registration_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_registration_payments_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_registration_payments_registration_fkey"
            columns: ["registration_id", "category_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_registrations"
            referencedColumns: ["id", "category_id", "arena_id"]
          },
        ]
      }
      championship_registration_refunds: {
        Row: {
          amount_cents: number
          attempt_count: number
          completed_at: string | null
          created_at: string
          last_error: Json | null
          payment_id: string
          provider_refund_id: string | null
          reason: string
          requested_at: string
          requested_by: string | null
          state: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          attempt_count?: number
          completed_at?: string | null
          created_at?: string
          last_error?: Json | null
          payment_id: string
          provider_refund_id?: string | null
          reason: string
          requested_at?: string
          requested_by?: string | null
          state?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          attempt_count?: number
          completed_at?: string | null
          created_at?: string
          last_error?: Json | null
          payment_id?: string
          provider_refund_id?: string | null
          reason?: string
          requested_at?: string
          requested_by?: string | null
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_registration_refunds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "championship_registration_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_registration_refunds_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      championship_registrations: {
        Row: {
          arena_id: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          category_id: string
          championship_id: string
          code: string
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          expired_at: string | null
          fee: number
          hold_expires_at: string | null
          id: string
          operation_id: string
          paid_at: string | null
          payment_status: string
          registered_by_user_id: string | null
          revision: number
          seed: number | null
          source: string
          status: string
          team_name: string | null
          updated_at: string
        }
        Insert: {
          arena_id: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          category_id: string
          championship_id: string
          code?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          expired_at?: string | null
          fee?: number
          hold_expires_at?: string | null
          id?: string
          operation_id: string
          paid_at?: string | null
          payment_status: string
          registered_by_user_id?: string | null
          revision?: number
          seed?: number | null
          source: string
          status: string
          team_name?: string | null
          updated_at?: string
        }
        Update: {
          arena_id?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          category_id?: string
          championship_id?: string
          code?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          expired_at?: string | null
          fee?: number
          hold_expires_at?: string | null
          id?: string
          operation_id?: string
          paid_at?: string | null
          payment_status?: string
          registered_by_user_id?: string | null
          revision?: number
          seed?: number | null
          source?: string
          status?: string
          team_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_registrations_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_registrations_category_fkey"
            columns: ["category_id", "championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_categories"
            referencedColumns: ["id", "championship_id", "arena_id"]
          },
          {
            foreignKeyName: "championship_registrations_confirmed_by_fkey"
            columns: ["confirmed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_registrations_registered_by_user_id_fkey"
            columns: ["registered_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      championship_ticket_orders: {
        Row: {
          arena_id: string
          buyer_athlete_id: string | null
          buyer_email: string | null
          buyer_name: string
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          championship_id: string
          code: string
          created_at: string
          created_by: string | null
          expired_at: string | null
          fee_mode: string
          fee_total: number
          fee_value: number
          hold_expires_at: string | null
          id: string
          operation_id: string | null
          paid_at: string | null
          payment_status: string
          revision: number
          source: string
          status: string
          subtotal: number
          updated_at: string
        }
        Insert: {
          arena_id: string
          buyer_athlete_id?: string | null
          buyer_email?: string | null
          buyer_name: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          championship_id: string
          code?: string
          created_at?: string
          created_by?: string | null
          expired_at?: string | null
          fee_mode: string
          fee_total?: number
          fee_value?: number
          hold_expires_at?: string | null
          id?: string
          operation_id?: string | null
          paid_at?: string | null
          payment_status: string
          revision?: number
          source: string
          status: string
          subtotal: number
          updated_at?: string
        }
        Update: {
          arena_id?: string
          buyer_athlete_id?: string | null
          buyer_email?: string | null
          buyer_name?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          championship_id?: string
          code?: string
          created_at?: string
          created_by?: string | null
          expired_at?: string | null
          fee_mode?: string
          fee_total?: number
          fee_value?: number
          hold_expires_at?: string | null
          id?: string
          operation_id?: string | null
          paid_at?: string | null
          payment_status?: string
          revision?: number
          source?: string
          status?: string
          subtotal?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_ticket_orders_buyer_athlete_id_fkey"
            columns: ["buyer_athlete_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_ticket_orders_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_ticket_orders_championship_fkey"
            columns: ["championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championships"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "championship_ticket_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      championship_ticket_payment_events: {
        Row: {
          created_at: string
          error_message: string | null
          event_type: string
          id: string
          payload: Json | null
          payment_id: string | null
          processed_at: string | null
          provider: string
          provider_event_id: string
          received_at: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          event_type: string
          id?: string
          payload?: Json | null
          payment_id?: string | null
          processed_at?: string | null
          provider?: string
          provider_event_id: string
          received_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          event_type?: string
          id?: string
          payload?: Json | null
          payment_id?: string | null
          processed_at?: string | null
          provider?: string
          provider_event_id?: string
          received_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_ticket_payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "championship_ticket_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      championship_ticket_payments: {
        Row: {
          amount_cents: number
          arena_id: string
          athlete_id: string
          attempt_count: number
          billing_type: string
          championship_id: string
          commission_fixed_cents: number
          commission_mode: string
          commission_settled: boolean
          created_at: string
          external_reference: string
          gateway_customer_id: string | null
          gateway_payment_id: string | null
          id: string
          idempotency_key: string
          invoice_url: string | null
          last_error: Json | null
          merchant_model: string
          order_id: string
          paid_at: string | null
          pix_expires_at: string
          pix_payload: string | null
          pix_qr_code_base64: string | null
          platform_fee_amount_cents: number | null
          platform_fee_basis_points: number
          platform_split_refusal_reason: string | null
          platform_split_status: string
          provider: string
          provider_account_id: string
          provider_net_amount_cents: number | null
          reconciliation_required: boolean
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          arena_id: string
          athlete_id: string
          attempt_count?: number
          billing_type?: string
          championship_id: string
          commission_fixed_cents?: number
          commission_mode: string
          commission_settled?: boolean
          created_at?: string
          external_reference: string
          gateway_customer_id?: string | null
          gateway_payment_id?: string | null
          id?: string
          idempotency_key: string
          invoice_url?: string | null
          last_error?: Json | null
          merchant_model: string
          order_id: string
          paid_at?: string | null
          pix_expires_at: string
          pix_payload?: string | null
          pix_qr_code_base64?: string | null
          platform_fee_amount_cents?: number | null
          platform_fee_basis_points: number
          platform_split_refusal_reason?: string | null
          platform_split_status?: string
          provider?: string
          provider_account_id: string
          provider_net_amount_cents?: number | null
          reconciliation_required?: boolean
          status: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          arena_id?: string
          athlete_id?: string
          attempt_count?: number
          billing_type?: string
          championship_id?: string
          commission_fixed_cents?: number
          commission_mode?: string
          commission_settled?: boolean
          created_at?: string
          external_reference?: string
          gateway_customer_id?: string | null
          gateway_payment_id?: string | null
          id?: string
          idempotency_key?: string
          invoice_url?: string | null
          last_error?: Json | null
          merchant_model?: string
          order_id?: string
          paid_at?: string | null
          pix_expires_at?: string
          pix_payload?: string | null
          pix_qr_code_base64?: string | null
          platform_fee_amount_cents?: number | null
          platform_fee_basis_points?: number
          platform_split_refusal_reason?: string | null
          platform_split_status?: string
          provider?: string
          provider_account_id?: string
          provider_net_amount_cents?: number | null
          reconciliation_required?: boolean
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_ticket_payments_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_ticket_payments_order_fkey"
            columns: ["order_id", "championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_ticket_orders"
            referencedColumns: ["id", "championship_id", "arena_id"]
          },
        ]
      }
      championship_ticket_refunds: {
        Row: {
          amount_cents: number
          attempt_count: number
          completed_at: string | null
          created_at: string
          last_error: Json | null
          payment_id: string
          provider_refund_id: string | null
          reason: string
          requested_at: string
          requested_by: string | null
          state: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          attempt_count?: number
          completed_at?: string | null
          created_at?: string
          last_error?: Json | null
          payment_id: string
          provider_refund_id?: string | null
          reason: string
          requested_at?: string
          requested_by?: string | null
          state?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          attempt_count?: number
          completed_at?: string | null
          created_at?: string
          last_error?: Json | null
          payment_id?: string
          provider_refund_id?: string | null
          reason?: string
          requested_at?: string
          requested_by?: string | null
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championship_ticket_refunds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "championship_ticket_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championship_ticket_refunds_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      championship_ticket_types: {
        Row: {
          active: boolean
          arena_id: string
          category_label: string
          championship_id: string
          created_at: string
          description: string | null
          id: string
          lot_label: string
          name: string
          per_buyer_limit: number
          position: number
          price: number
          quantity: number
          requires_holder_name: boolean
          sales_ends_on: string
          sales_starts_on: string
          updated_at: string
          usage_rules: string | null
        }
        Insert: {
          active?: boolean
          arena_id: string
          category_label: string
          championship_id: string
          created_at?: string
          description?: string | null
          id?: string
          lot_label: string
          name: string
          per_buyer_limit: number
          position?: number
          price: number
          quantity: number
          requires_holder_name?: boolean
          sales_ends_on: string
          sales_starts_on: string
          updated_at?: string
          usage_rules?: string | null
        }
        Update: {
          active?: boolean
          arena_id?: string
          category_label?: string
          championship_id?: string
          created_at?: string
          description?: string | null
          id?: string
          lot_label?: string
          name?: string
          per_buyer_limit?: number
          position?: number
          price?: number
          quantity?: number
          requires_holder_name?: boolean
          sales_ends_on?: string
          sales_starts_on?: string
          updated_at?: string
          usage_rules?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "championship_ticket_types_championship_fkey"
            columns: ["championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championships"
            referencedColumns: ["id", "arena_id"]
          },
        ]
      }
      championship_tickets: {
        Row: {
          arena_id: string
          championship_id: string
          code: string
          created_at: string
          holder_name: string | null
          id: string
          order_id: string
          position: number
          ticket_type_id: string
          unit_fee: number
          unit_price: number
        }
        Insert: {
          arena_id: string
          championship_id: string
          code: string
          created_at?: string
          holder_name?: string | null
          id?: string
          order_id: string
          position: number
          ticket_type_id: string
          unit_fee?: number
          unit_price: number
        }
        Update: {
          arena_id?: string
          championship_id?: string
          code?: string
          created_at?: string
          holder_name?: string | null
          id?: string
          order_id?: string
          position?: number
          ticket_type_id?: string
          unit_fee?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "championship_tickets_order_fkey"
            columns: ["order_id", "championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_ticket_orders"
            referencedColumns: ["id", "championship_id", "arena_id"]
          },
          {
            foreignKeyName: "championship_tickets_type_fkey"
            columns: ["ticket_type_id", "championship_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "championship_ticket_types"
            referencedColumns: ["id", "championship_id", "arena_id"]
          },
        ]
      }
      championships: {
        Row: {
          age_range_label: string | null
          archived_at: string | null
          archived_by: string | null
          arena_id: string
          banner_url: string | null
          blocked_at: string | null
          blocked_by: string | null
          blocked_reason: string | null
          cancel_reason: string | null
          cancellation_policy: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          code: string
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          description: string | null
          ends_at: string | null
          finished_at: string | null
          id: string
          location_details: string | null
          location_kind: string
          max_entries_per_athlete: number | null
          name: string
          organizer_display_name: string | null
          participation_mode: string
          published_at: string | null
          registrations_closed_at: string | null
          registrations_closed_by: string | null
          regulation: string | null
          revision: number
          schedule_interval_minutes: number
          schedule_match_minutes: number
          schedule_tolerance_minutes: number
          starts_at: string | null
          status: string
          target_audience: string | null
          ticketing_enabled: boolean
          tickets_for_registrants: boolean
          updated_at: string
        }
        Insert: {
          age_range_label?: string | null
          archived_at?: string | null
          archived_by?: string | null
          arena_id: string
          banner_url?: string | null
          blocked_at?: string | null
          blocked_by?: string | null
          blocked_reason?: string | null
          cancel_reason?: string | null
          cancellation_policy?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          code: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          finished_at?: string | null
          id?: string
          location_details?: string | null
          location_kind?: string
          max_entries_per_athlete?: number | null
          name: string
          organizer_display_name?: string | null
          participation_mode?: string
          published_at?: string | null
          registrations_closed_at?: string | null
          registrations_closed_by?: string | null
          regulation?: string | null
          revision?: number
          schedule_interval_minutes?: number
          schedule_match_minutes?: number
          schedule_tolerance_minutes?: number
          starts_at?: string | null
          status?: string
          target_audience?: string | null
          ticketing_enabled?: boolean
          tickets_for_registrants?: boolean
          updated_at?: string
        }
        Update: {
          age_range_label?: string | null
          archived_at?: string | null
          archived_by?: string | null
          arena_id?: string
          banner_url?: string | null
          blocked_at?: string | null
          blocked_by?: string | null
          blocked_reason?: string | null
          cancel_reason?: string | null
          cancellation_policy?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          code?: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          finished_at?: string | null
          id?: string
          location_details?: string | null
          location_kind?: string
          max_entries_per_athlete?: number | null
          name?: string
          organizer_display_name?: string | null
          participation_mode?: string
          published_at?: string | null
          registrations_closed_at?: string | null
          registrations_closed_by?: string | null
          regulation?: string | null
          revision?: number
          schedule_interval_minutes?: number
          schedule_match_minutes?: number
          schedule_tolerance_minutes?: number
          starts_at?: string | null
          status?: string
          target_audience?: string | null
          ticketing_enabled?: boolean
          tickets_for_registrants?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "championships_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championships_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championships_blocked_by_fkey"
            columns: ["blocked_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championships_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championships_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "championships_registrations_closed_by_fkey"
            columns: ["registrations_closed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      comentario_escopo: {
        Row: {
          escopo: string
          id: string
        }
        Insert: {
          escopo: string
          id?: string
        }
        Update: {
          escopo?: string
          id?: string
        }
        Relationships: []
      }
      comentario_sentimento: {
        Row: {
          id: string
          sentimento: string
        }
        Insert: {
          id?: string
          sentimento: string
        }
        Update: {
          id?: string
          sentimento?: string
        }
        Relationships: []
      }
      comentario_time_last_read: {
        Row: {
          atleta_id: string
          id: string
          last_read_at: string
          time_id: string
        }
        Insert: {
          atleta_id: string
          id?: string
          last_read_at?: string
          time_id: string
        }
        Update: {
          atleta_id?: string
          id?: string
          last_read_at?: string
          time_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comentario_time_last_read_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comentario_time_last_read_time_id_fkey"
            columns: ["time_id"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      comentarios_atleta_para_time: {
        Row: {
          atleta_id: string
          comentario_pai_id: string | null
          comentario_template_id: string | null
          data_criacao: string
          id: string
          lido: boolean
          texto: string | null
          time_id: string
        }
        Insert: {
          atleta_id: string
          comentario_pai_id?: string | null
          comentario_template_id?: string | null
          data_criacao?: string
          id?: string
          lido?: boolean
          texto?: string | null
          time_id: string
        }
        Update: {
          atleta_id?: string
          comentario_pai_id?: string | null
          comentario_template_id?: string | null
          data_criacao?: string
          id?: string
          lido?: boolean
          texto?: string | null
          time_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comentarios_atleta_para_time_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comentarios_atleta_para_time_comentario_pai_id_fkey"
            columns: ["comentario_pai_id"]
            isOneToOne: false
            referencedRelation: "comentarios_atleta_para_time"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comentarios_atleta_para_time_comentario_template_id_fkey"
            columns: ["comentario_template_id"]
            isOneToOne: false
            referencedRelation: "comentarios_template"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comentarios_atleta_para_time_time_id_fkey"
            columns: ["time_id"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      comentarios_template: {
        Row: {
          comentario_escopo_id: string
          comentario_sentimento_id: string
          id: string
          texto: string
        }
        Insert: {
          comentario_escopo_id: string
          comentario_sentimento_id: string
          id?: string
          texto: string
        }
        Update: {
          comentario_escopo_id?: string
          comentario_sentimento_id?: string
          id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "comentarios_template_comentario_escopo_id_fkey"
            columns: ["comentario_escopo_id"]
            isOneToOne: false
            referencedRelation: "comentario_escopo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comentarios_template_comentario_sentimento_id_fkey"
            columns: ["comentario_sentimento_id"]
            isOneToOne: false
            referencedRelation: "comentario_sentimento"
            referencedColumns: ["id"]
          },
        ]
      }
      comodidades: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      court_sports: {
        Row: {
          court_id: string
          sport_id: string
        }
        Insert: {
          court_id: string
          sport_id: string
        }
        Update: {
          court_id?: string
          sport_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "court_sports_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "court_sports_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      courts: {
        Row: {
          arena_id: string
          attributes: Json | null
          available_days: string[] | null
          booking_type: string | null
          capacity: number | null
          created_at: string
          day_config: Json | null
          id: string
          image_url: string | null
          is_active: boolean | null
          is_covered: boolean | null
          name: string
          observations: string | null
          price: number | null
          status: string | null
          type: string
        }
        Insert: {
          arena_id: string
          attributes?: Json | null
          available_days?: string[] | null
          booking_type?: string | null
          capacity?: number | null
          created_at?: string
          day_config?: Json | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          is_covered?: boolean | null
          name: string
          observations?: string | null
          price?: number | null
          status?: string | null
          type: string
        }
        Update: {
          arena_id?: string
          attributes?: Json | null
          available_days?: string[] | null
          booking_type?: string | null
          capacity?: number | null
          created_at?: string
          day_config?: Json | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          is_covered?: boolean | null
          name?: string
          observations?: string | null
          price?: number | null
          status?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "courts_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
        ]
      }
      estados: {
        Row: {
          codigo_uf: number
          latitude: number
          longitude: number
          nome: string
          regiao: string
          uf: string
        }
        Insert: {
          codigo_uf: number
          latitude: number
          longitude: number
          nome: string
          regiao: string
          uf: string
        }
        Update: {
          codigo_uf?: number
          latitude?: number
          longitude?: number
          nome?: string
          regiao?: string
          uf?: string
        }
        Relationships: []
      }
      mensalista_cobrancas: {
        Row: {
          arena_id: string
          ativo: boolean
          atleta_id: string | null
          created_at: string
          credito_aplicado: number
          id: string
          mensalidade_id: string
          modo_pagamento_id: string | null
          nome: string
          observacao: string | null
          pago_em: string | null
          updated_at: string
          valor_devido: number
          valor_pago: number
        }
        Insert: {
          arena_id: string
          ativo?: boolean
          atleta_id?: string | null
          created_at?: string
          credito_aplicado?: number
          id?: string
          mensalidade_id: string
          modo_pagamento_id?: string | null
          nome: string
          observacao?: string | null
          pago_em?: string | null
          updated_at?: string
          valor_devido: number
          valor_pago?: number
        }
        Update: {
          arena_id?: string
          ativo?: boolean
          atleta_id?: string | null
          created_at?: string
          credito_aplicado?: number
          id?: string
          mensalidade_id?: string
          modo_pagamento_id?: string | null
          nome?: string
          observacao?: string | null
          pago_em?: string | null
          updated_at?: string
          valor_devido?: number
          valor_pago?: number
        }
        Relationships: [
          {
            foreignKeyName: "mensalista_cobrancas_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_cobrancas_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_cobrancas_mensalidade_id_fkey"
            columns: ["mensalidade_id"]
            isOneToOne: false
            referencedRelation: "mensalista_mensalidades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_cobrancas_modo_pagamento_id_fkey"
            columns: ["modo_pagamento_id"]
            isOneToOne: false
            referencedRelation: "modo_pagamento"
            referencedColumns: ["id"]
          },
        ]
      }
      mensalista_creditos: {
        Row: {
          arena_id: string
          atleta_id: string
          cobranca_id: string | null
          created_at: string
          descricao: string | null
          id: string
          plano_id: string | null
          registered_by: string | null
          tipo: string
          valor: number
        }
        Insert: {
          arena_id: string
          atleta_id: string
          cobranca_id?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          plano_id?: string | null
          registered_by?: string | null
          tipo: string
          valor: number
        }
        Update: {
          arena_id?: string
          atleta_id?: string
          cobranca_id?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          plano_id?: string | null
          registered_by?: string | null
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "mensalista_creditos_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_creditos_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_creditos_cobranca_id_fkey"
            columns: ["cobranca_id"]
            isOneToOne: false
            referencedRelation: "mensalista_cobrancas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_creditos_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos_mensalista"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_creditos_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      mensalista_mensalidades: {
        Row: {
          arena_id: string
          athlete_id: string
          competencia: string
          created_at: string
          id: string
          plano_id: string
          rateio: boolean
          status: string
          updated_at: string
          valor_total: number
          vencimento: string | null
        }
        Insert: {
          arena_id: string
          athlete_id: string
          competencia: string
          created_at?: string
          id?: string
          plano_id: string
          rateio?: boolean
          status?: string
          updated_at?: string
          valor_total: number
          vencimento?: string | null
        }
        Update: {
          arena_id?: string
          athlete_id?: string
          competencia?: string
          created_at?: string
          id?: string
          plano_id?: string
          rateio?: boolean
          status?: string
          updated_at?: string
          valor_total?: number
          vencimento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mensalista_mensalidades_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_mensalidades_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_mensalidades_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos_mensalista"
            referencedColumns: ["id"]
          },
        ]
      }
      planos_mensalista_reajustes: {
        Row: {
          arena_id: string
          competencia_vigencia: string
          created_at: string
          escopo: string
          id: string
          lote_id: string | null
          observacao: string | null
          ocorrencias_anterior: number | null
          ocorrencias_competencia: number | null
          plano_id: string
          registered_by: string | null
          valor_anterior: number
          valor_novo: number
          valor_sugerido: number | null
        }
        Insert: {
          arena_id: string
          competencia_vigencia: string
          created_at?: string
          escopo: string
          id?: string
          lote_id?: string | null
          observacao?: string | null
          ocorrencias_anterior?: number | null
          ocorrencias_competencia?: number | null
          plano_id: string
          registered_by?: string | null
          valor_anterior: number
          valor_novo: number
          valor_sugerido?: number | null
        }
        Update: {
          arena_id?: string
          competencia_vigencia?: string
          created_at?: string
          escopo?: string
          id?: string
          lote_id?: string | null
          observacao?: string | null
          ocorrencias_anterior?: number | null
          ocorrencias_competencia?: number | null
          plano_id?: string
          registered_by?: string | null
          valor_anterior?: number
          valor_novo?: number
          valor_sugerido?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "planos_mensalista_reajustes_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "mensalista_reajustes_lote"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planos_mensalista_reajustes_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planos_mensalista_reajustes_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos_mensalista"
            referencedColumns: ["id"]
          },
        ]
      }
      planos_mensalista_pausas: {
        Row: {
          arena_id: string
          bookings_acao: string
          cancelada_em: string | null
          cancelada_por: string | null
          cobranca_modo: string
          created_at: string
          id: string
          observacao: string | null
          pausa_fim: string
          pausa_inicio: string
          plano_id: string
          registered_by: string | null
          status: string
        }
        Insert: {
          arena_id: string
          bookings_acao: string
          cancelada_em?: string | null
          cancelada_por?: string | null
          cobranca_modo: string
          created_at?: string
          id?: string
          observacao?: string | null
          pausa_fim: string
          pausa_inicio: string
          plano_id: string
          registered_by?: string | null
          status?: string
        }
        Update: {
          arena_id?: string
          bookings_acao?: string
          cancelada_em?: string | null
          cancelada_por?: string | null
          cobranca_modo?: string
          created_at?: string
          id?: string
          observacao?: string | null
          pausa_fim?: string
          pausa_inicio?: string
          plano_id?: string
          registered_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "planos_mensalista_pausas_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planos_mensalista_pausas_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos_mensalista"
            referencedColumns: ["id"]
          },
        ]
      }
      mensalista_pagamentos: {
        Row: {
          arena_id: string
          cobranca_id: string
          created_at: string
          credito_aplicado: number
          data_pagamento: string
          id: string
          modo_pagamento_id: string | null
          observacao: string | null
          registered_by: string | null
          transaction_id: string | null
          valor: number
        }
        Insert: {
          arena_id: string
          cobranca_id: string
          created_at?: string
          credito_aplicado?: number
          data_pagamento: string
          id?: string
          modo_pagamento_id?: string | null
          observacao?: string | null
          registered_by?: string | null
          transaction_id?: string | null
          valor?: number
        }
        Update: {
          arena_id?: string
          cobranca_id?: string
          created_at?: string
          credito_aplicado?: number
          data_pagamento?: string
          id?: string
          modo_pagamento_id?: string | null
          observacao?: string | null
          registered_by?: string | null
          transaction_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "mensalista_pagamentos_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_pagamentos_cobranca_id_fkey"
            columns: ["cobranca_id"]
            isOneToOne: false
            referencedRelation: "mensalista_cobrancas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_pagamentos_modo_pagamento_id_fkey"
            columns: ["modo_pagamento_id"]
            isOneToOne: false
            referencedRelation: "modo_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_pagamentos_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_pagamentos_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      mensalista_reajustes_lote: {
        Row: {
          aplicados: number
          arena_id: string
          competencia: string
          created_at: string
          id: string
          ignorados: number
          impacto: number
          observacao: string | null
          registered_by: string | null
          resultado: Json
          total_itens: number
        }
        Insert: {
          aplicados?: number
          arena_id: string
          competencia: string
          created_at?: string
          id: string
          ignorados?: number
          impacto?: number
          observacao?: string | null
          registered_by?: string | null
          resultado?: Json
          total_itens?: number
        }
        Update: {
          aplicados?: number
          arena_id?: string
          competencia?: string
          created_at?: string
          id?: string
          ignorados?: number
          impacto?: number
          observacao?: string | null
          registered_by?: string | null
          resultado?: Json
          total_itens?: number
        }
        Relationships: [
          {
            foreignKeyName: "mensalista_reajustes_lote_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_reajustes_lote_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          arena_id: string
          channel: string
          created_at: string
          created_by: string | null
          id: string
          identifier: string
          message: string
          name: string
          status: string
          updated_at: string
        }
        Insert: {
          arena_id: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          identifier: string
          message: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          arena_id?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          id?: string
          identifier?: string
          message?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      modo_pagamento: {
        Row: {
          created_at: string
          id: string
          nome: string
        }
        Insert: {
          created_at?: string
          id?: string
          nome: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      municipios: {
        Row: {
          capital: boolean
          codigo_ibge: number
          codigo_uf: number
          ddd: number
          fuso_horario: string
          latitude: number
          longitude: number
          nome: string
          siafi_id: string
        }
        Insert: {
          capital: boolean
          codigo_ibge: number
          codigo_uf: number
          ddd: number
          fuso_horario: string
          latitude: number
          longitude: number
          nome: string
          siafi_id: string
        }
        Update: {
          capital?: boolean
          codigo_ibge?: number
          codigo_uf?: number
          ddd?: number
          fuso_horario?: string
          latitude?: number
          longitude?: number
          nome?: string
          siafi_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "municipios_codigo_uf_fkey"
            columns: ["codigo_uf"]
            isOneToOne: false
            referencedRelation: "estados"
            referencedColumns: ["codigo_uf"]
          },
        ]
      }
      nivel_habilidade_esporte: {
        Row: {
          is_active: boolean
          sort_order: number
          id: string
          id_esporte: string
          nivel: string
        }
        Insert: {
          is_active?: boolean
          sort_order?: number
          id?: string
          id_esporte: string
          nivel: string
        }
        Update: {
          is_active?: boolean
          sort_order?: number
          id?: string
          id_esporte?: string
          nivel?: string
        }
        Relationships: [
          {
            foreignKeyName: "nivel_habilidade_esporte_id_esporte_fkey"
            columns: ["id_esporte"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_events: {
        Row: {
          atleta_id: string
          body: string | null
          created_at: string
          id: string
          payload: Json
          read_at: string | null
          title: string
          type: string
        }
        Insert: {
          atleta_id: string
          body?: string | null
          created_at?: string
          id?: string
          payload?: Json
          read_at?: string | null
          title: string
          type: string
        }
        Update: {
          atleta_id?: string
          body?: string | null
          created_at?: string
          id?: string
          payload?: Json
          read_at?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_events_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      open_game_requests: {
        Row: {
          atleta_id: string
          created_at: string
          id: string
          message: string | null
          open_game_id: string
          responded_at: string | null
          status: string
        }
        Insert: {
          atleta_id: string
          created_at?: string
          id?: string
          message?: string | null
          open_game_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          atleta_id?: string
          created_at?: string
          id?: string
          message?: string | null
          open_game_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "open_game_requests_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "open_game_requests_open_game_id_fkey"
            columns: ["open_game_id"]
            isOneToOne: false
            referencedRelation: "open_games"
            referencedColumns: ["id"]
          },
        ]
      }
      open_games: {
        Row: {
          arena_id: string
          booking_id: string | null
          created_at: string
          current_players: number
          date: string
          end_time: string
          expires_at: string | null
          id: string
          level_max_id: string | null
          level_min_id: string | null
          needed_players: number
          notes: string | null
          owner_atleta_id: string
          sport_id: string
          start_time: string
          status: string
          updated_at: string
          visibility: string
        }
        Insert: {
          arena_id: string
          booking_id?: string | null
          created_at?: string
          current_players?: number
          date: string
          end_time: string
          expires_at?: string | null
          id?: string
          level_max_id?: string | null
          level_min_id?: string | null
          needed_players?: number
          notes?: string | null
          owner_atleta_id: string
          sport_id: string
          start_time: string
          status?: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          arena_id?: string
          booking_id?: string | null
          created_at?: string
          current_players?: number
          date?: string
          end_time?: string
          expires_at?: string | null
          id?: string
          level_max_id?: string | null
          level_min_id?: string | null
          needed_players?: number
          notes?: string | null
          owner_atleta_id?: string
          sport_id?: string
          start_time?: string
          status?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "open_games_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "open_games_booking_arena_consistency_fkey"
            columns: ["booking_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "open_games_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "open_games_level_max_id_fkey"
            columns: ["level_max_id"]
            isOneToOne: false
            referencedRelation: "nivel_habilidade_esporte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "open_games_level_min_id_fkey"
            columns: ["level_min_id"]
            isOneToOne: false
            referencedRelation: "nivel_habilidade_esporte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "open_games_owner_arena_membership_fkey"
            columns: ["arena_id", "owner_atleta_id"]
            isOneToOne: false
            referencedRelation: "arenas_atleta"
            referencedColumns: ["id_arena", "id_atleta"]
          },
          {
            foreignKeyName: "open_games_owner_atleta_id_fkey"
            columns: ["owner_atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "open_games_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_checkout_attempts: {
        Row: {
          arena_id: string
          checkout_id: string
          created_at: string
          created_by_user_id: string | null
          gateway_customer_id: string | null
          id: string
          metadata: Json | null
          paid_at: string | null
          plan_id: string | null
          plan_key: string
          provider: string
          replaces_gateway_subscription_id: string | null
          result_gateway_subscription_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          arena_id: string
          checkout_id: string
          created_at?: string
          created_by_user_id?: string | null
          gateway_customer_id?: string | null
          id?: string
          metadata?: Json | null
          paid_at?: string | null
          plan_id?: string | null
          plan_key: string
          provider: string
          replaces_gateway_subscription_id?: string | null
          result_gateway_subscription_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          arena_id?: string
          checkout_id?: string
          created_at?: string
          created_by_user_id?: string | null
          gateway_customer_id?: string | null
          id?: string
          metadata?: Json | null
          paid_at?: string | null
          plan_id?: string | null
          plan_key?: string
          provider?: string
          replaces_gateway_subscription_id?: string | null
          result_gateway_subscription_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_checkout_attempts_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_checkout_attempts_created_by_user_id_fkey"
            columns: ["created_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_checkout_attempts_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_webhook_events: {
        Row: {
          arena_id: string | null
          attempts: number
          created_at: string
          error_message: string | null
          event_type: string
          gateway_checkout_id: string | null
          gateway_subscription_id: string | null
          id: string
          payload: Json | null
          processed_at: string | null
          processing_started_at: string | null
          provider: string
          provider_event_id: string
          received_at: string
          status: string
          updated_at: string
        }
        Insert: {
          arena_id?: string | null
          attempts?: number
          created_at?: string
          error_message?: string | null
          event_type: string
          gateway_checkout_id?: string | null
          gateway_subscription_id?: string | null
          id?: string
          payload?: Json | null
          processed_at?: string | null
          processing_started_at?: string | null
          provider: string
          provider_event_id: string
          received_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          arena_id?: string | null
          attempts?: number
          created_at?: string
          error_message?: string | null
          event_type?: string
          gateway_checkout_id?: string | null
          gateway_subscription_id?: string | null
          id?: string
          payload?: Json | null
          processed_at?: string | null
          processing_started_at?: string | null
          provider?: string
          provider_event_id?: string
          received_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_webhook_events_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_web_arena_signups: {
        Row: {
          address_data: Json
          arena_document: string | null
          arena_name: string
          completed_at: string | null
          confirmed_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          phone: string | null
          status: string
          user_id: string
        }
        Insert: {
          address_data?: Json
          arena_document?: string | null
          arena_name: string
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          phone?: string | null
          status?: string
          user_id: string
        }
        Update: {
          address_data?: Json
          arena_document?: string | null
          arena_name?: string
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          phone?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_web_arena_signups_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      planos_mensalista: {
        Row: {
          arena_id: string
          athlete_id: string
          athlete_name: string
          court_id: string
          created_at: string | null
          creation_fingerprint: string | null
          data_encerramento_efetiva: string | null
          data_encerramento_prevista: string | null
          data_inicio: string
          dia_semana: number
          dia_vencimento: number | null
          encerramento_observacao: string | null
          horario_fim: string
          horario_inicio: string
          id: string
          sessoes_por_mes: number
          sport_id: string | null
          status: string
          valor_mensal: number
        }
        Insert: {
          arena_id: string
          athlete_id: string
          athlete_name: string
          court_id: string
          created_at?: string | null
          creation_fingerprint?: string | null
          data_encerramento_efetiva?: string | null
          data_encerramento_prevista?: string | null
          data_inicio: string
          dia_semana: number
          dia_vencimento?: number | null
          encerramento_observacao?: string | null
          horario_fim: string
          horario_inicio: string
          id?: string
          sessoes_por_mes?: number
          sport_id?: string | null
          status?: string
          valor_mensal: number
        }
        Update: {
          arena_id?: string
          athlete_id?: string
          athlete_name?: string
          court_id?: string
          created_at?: string | null
          creation_fingerprint?: string | null
          data_encerramento_efetiva?: string | null
          data_encerramento_prevista?: string | null
          data_inicio?: string
          dia_semana?: number
          dia_vencimento?: number | null
          encerramento_observacao?: string | null
          horario_fim?: string
          horario_inicio?: string
          id?: string
          sessoes_por_mes?: number
          sport_id?: string | null
          status?: string
          valor_mensal?: number
        }
        Relationships: [
          {
            foreignKeyName: "planos_mensalista_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planos_mensalista_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planos_mensalista_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planos_mensalista_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          active: boolean
          arena_id: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          arena_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          arena_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_categories_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      product_price_adjustment_batches: {
        Row: {
          adjusted_count: number | null
          arena_id: string
          batch_id: string
          category_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          request_fingerprint: string
          request_payload: Json
        }
        Insert: {
          adjusted_count?: number | null
          arena_id: string
          batch_id: string
          category_id: string
          completed_at?: string | null
          created_at?: string
          created_by: string
          request_fingerprint: string
          request_payload: Json
        }
        Update: {
          adjusted_count?: number | null
          arena_id?: string
          batch_id?: string
          category_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          request_fingerprint?: string
          request_payload?: Json
        }
        Relationships: [
          {
            foreignKeyName: "product_price_adjustment_batches_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_price_adjustment_batches_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_price_adjustment_batches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      product_price_history: {
        Row: {
          adjustment_percent: number | null
          arena_id: string
          batch_id: string | null
          change_type: string
          changed_by: string | null
          created_at: string
          id: string
          new_price: number
          old_price: number
          product_id: string
          reason: string | null
        }
        Insert: {
          adjustment_percent?: number | null
          arena_id: string
          batch_id?: string | null
          change_type?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          new_price: number
          old_price: number
          product_id: string
          reason?: string | null
        }
        Update: {
          adjustment_percent?: number | null
          arena_id?: string
          batch_id?: string | null
          change_type?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          new_price?: number
          old_price?: number
          product_id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_price_history_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_price_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_price_history_product_arena_consistency_fkey"
            columns: ["product_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "product_price_history_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_stock_entries: {
        Row: {
          arena_id: string
          created_at: string
          description: string | null
          entry_date: string
          id: string
          invoice_number: string | null
          product_id: string
          quantity: number
          registered_by: string
          supplier: string
        }
        Insert: {
          arena_id: string
          created_at?: string
          description?: string | null
          entry_date: string
          id?: string
          invoice_number?: string | null
          product_id: string
          quantity: number
          registered_by: string
          supplier: string
        }
        Update: {
          arena_id?: string
          created_at?: string
          description?: string | null
          entry_date?: string
          id?: string
          invoice_number?: string | null
          product_id?: string
          quantity?: number
          registered_by?: string
          supplier?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_stock_entries_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_entries_product_arena_consistency_fkey"
            columns: ["product_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "product_stock_entries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_entries_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      product_stock_movements: {
        Row: {
          arena_id: string
          balance_after: number
          created_at: string
          id: string
          product_id: string
          quantity: number
          reference_id: string | null
          reference_type: string | null
          registered_by: string
          type: string
        }
        Insert: {
          arena_id: string
          balance_after: number
          created_at?: string
          id?: string
          product_id: string
          quantity: number
          reference_id?: string | null
          reference_type?: string | null
          registered_by: string
          type: string
        }
        Update: {
          arena_id?: string
          balance_after?: number
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          reference_id?: string | null
          reference_type?: string | null
          registered_by?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_stock_movements_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_movements_product_arena_consistency_fkey"
            columns: ["product_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "product_stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_stock_movements_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          arena_id: string
          catalog_kind: string
          category_id: string | null
          created_at: string
          created_by: string | null
          id: string
          item_type: string
          name: string
          price: number
          station_id: string | null
          station_type_id: string | null
          status: string | null
          stock_quantity: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          arena_id: string
          catalog_kind?: string
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          item_type: string
          name: string
          price: number
          station_id?: string | null
          station_type_id?: string | null
          status?: string | null
          stock_quantity?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          arena_id?: string
          catalog_kind?: string
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          item_type?: string
          name?: string
          price?: number
          station_id?: string | null
          station_type_id?: string | null
          status?: string | null
          stock_quantity?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_station_arena_consistency_fkey"
            columns: ["station_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "products_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_station_type_id_fkey"
            columns: ["station_type_id"]
            isOneToOne: false
            referencedRelation: "station_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      programa_fidelidade_extrato: {
        Row: {
          created_at: string
          created_by: string | null
          data_registro: string
          data_vencimento: string | null
          descricao: string | null
          id: string
          id_arena: string
          id_atleta: string
          operation_id: string | null
          tipo: string
          validity_code: string | null
          valor: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          data_registro?: string
          data_vencimento?: string | null
          descricao?: string | null
          id?: string
          id_arena: string
          id_atleta: string
          operation_id?: string | null
          tipo: string
          validity_code?: string | null
          valor: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data_registro?: string
          data_vencimento?: string | null
          descricao?: string | null
          id?: string
          id_arena?: string
          id_atleta?: string
          operation_id?: string | null
          tipo?: string
          validity_code?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "programa_fidelidade_extrato_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_fidelidade_extrato_id_arena_fkey"
            columns: ["id_arena"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_fidelidade_extrato_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      rotativo_courts: {
        Row: {
          court_id: string
          id: string
          rotativo_id: string
        }
        Insert: {
          court_id: string
          id?: string
          rotativo_id: string
        }
        Update: {
          court_id?: string
          id?: string
          rotativo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rotativo_courts_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativo_courts_rotativo_id_fkey"
            columns: ["rotativo_id"]
            isOneToOne: false
            referencedRelation: "rotativos"
            referencedColumns: ["id"]
          },
        ]
      }
      rotativo_credito_lotes: {
        Row: {
          arena_id: string
          atleta_id: string
          created_at: string
          created_by: string | null
          data_vencimento: string
          id: string
          quantidade_inicial: number
          quantidade_restante: number
        }
        Insert: {
          arena_id: string
          atleta_id: string
          created_at?: string
          created_by?: string | null
          data_vencimento: string
          id?: string
          quantidade_inicial: number
          quantidade_restante: number
        }
        Update: {
          arena_id?: string
          atleta_id?: string
          created_at?: string
          created_by?: string | null
          data_vencimento?: string
          id?: string
          quantidade_inicial?: number
          quantidade_restante?: number
        }
        Relationships: [
          {
            foreignKeyName: "rotativo_credito_lotes_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativo_credito_lotes_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativo_credito_lotes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      rotativo_credito_movimentos: {
        Row: {
          arena_id: string
          atleta_id: string
          created_at: string
          created_by: string | null
          id: string
          inscricao_id: string | null
          lote_id: string | null
          modo_pagamento_id: string | null
          quantidade: number
          tipo: string
          valor_pago: number | null
        }
        Insert: {
          arena_id: string
          atleta_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          inscricao_id?: string | null
          lote_id?: string | null
          modo_pagamento_id?: string | null
          quantidade: number
          tipo: string
          valor_pago?: number | null
        }
        Update: {
          arena_id?: string
          atleta_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          inscricao_id?: string | null
          lote_id?: string | null
          modo_pagamento_id?: string | null
          quantidade?: number
          tipo?: string
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rotativo_credito_movimentos_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativo_credito_movimentos_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativo_credito_movimentos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativo_credito_movimentos_inscricao_id_fkey"
            columns: ["inscricao_id"]
            isOneToOne: false
            referencedRelation: "rotativo_inscricoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativo_credito_movimentos_lote_id_fkey"
            columns: ["lote_id"]
            isOneToOne: false
            referencedRelation: "rotativo_credito_lotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativo_credito_movimentos_modo_pagamento_id_fkey"
            columns: ["modo_pagamento_id"]
            isOneToOne: false
            referencedRelation: "modo_pagamento"
            referencedColumns: ["id"]
          },
        ]
      }
      rotativo_inscricoes: {
        Row: {
          data_inscricao: string
          id: string
          id_atleta: string
          id_rotativo: string
          modo_pagamento_id: string | null
          observacao: string | null
          status_pagamento: string | null
          tipo_pagamento: string | null
          valor_pago: number
        }
        Insert: {
          data_inscricao?: string
          id?: string
          id_atleta: string
          id_rotativo: string
          modo_pagamento_id?: string | null
          observacao?: string | null
          status_pagamento?: string | null
          tipo_pagamento?: string | null
          valor_pago?: number
        }
        Update: {
          data_inscricao?: string
          id?: string
          id_atleta?: string
          id_rotativo?: string
          modo_pagamento_id?: string | null
          observacao?: string | null
          status_pagamento?: string | null
          tipo_pagamento?: string | null
          valor_pago?: number
        }
        Relationships: [
          {
            foreignKeyName: "rotativo_inscricoes_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativo_inscricoes_id_rotativo_fkey"
            columns: ["id_rotativo"]
            isOneToOne: false
            referencedRelation: "rotativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativo_inscricoes_modo_pagamento_id_fkey"
            columns: ["modo_pagamento_id"]
            isOneToOne: false
            referencedRelation: "modo_pagamento"
            referencedColumns: ["id"]
          },
        ]
      }
      rotativo_pacotes: {
        Row: {
          arena_id: string
          created_at: string
          id: string
          ordem: number
          quantidade: number
          updated_at: string
          valor_reais: number
        }
        Insert: {
          arena_id: string
          created_at?: string
          id?: string
          ordem?: number
          quantidade: number
          updated_at?: string
          valor_reais: number
        }
        Update: {
          arena_id?: string
          created_at?: string
          id?: string
          ordem?: number
          quantidade?: number
          updated_at?: string
          valor_reais?: number
        }
        Relationships: [
          {
            foreignKeyName: "rotativo_pacotes_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
        ]
      }
      rotativos: {
        Row: {
          created_at: string
          data: string
          hora_fim: string
          hora_inicio: string
          id: string
          id_arena: string
          id_esporte: string
          limitado: boolean
          limite_participantes: number | null
          status: string
          updated_at: string
          valor: number
        }
        Insert: {
          created_at?: string
          data: string
          hora_fim: string
          hora_inicio: string
          id?: string
          id_arena: string
          id_esporte: string
          limitado?: boolean
          limite_participantes?: number | null
          status?: string
          updated_at?: string
          valor?: number
        }
        Update: {
          created_at?: string
          data?: string
          hora_fim?: string
          hora_inicio?: string
          id?: string
          id_arena?: string
          id_esporte?: string
          limitado?: boolean
          limite_participantes?: number | null
          status?: string
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "rotativos_id_arena_fkey"
            columns: ["id_arena"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativos_id_esporte_fkey"
            columns: ["id_esporte"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      spatial_ref_sys: {
        Row: {
          auth_name: string | null
          auth_srid: number | null
          proj4text: string | null
          srid: number
          srtext: string | null
        }
        Insert: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid: number
          srtext?: string | null
        }
        Update: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid?: number
          srtext?: string | null
        }
        Relationships: []
      }
      sports: {
        Row: {
          category: string
          is_active: boolean
          requires_level: boolean
          created_at: string
          id: string
          name: string
        }
        Insert: {
          category?: string
          is_active?: boolean
          requires_level?: boolean
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          category?: string
          is_active?: boolean
          requires_level?: boolean
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      station_customers: {
        Row: {
          arena_id: string
          cpf: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          phone: string | null
        }
        Insert: {
          arena_id: string
          cpf?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          phone?: string | null
        }
        Update: {
          arena_id?: string
          cpf?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "station_customers_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
        ]
      }
      station_order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          product_id: string
          quantity: number
          total_price: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          product_id: string
          quantity?: number
          total_price: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string
          quantity?: number
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "station_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "station_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      station_order_status_history: {
        Row: {
          arena_id: string
          changed_by: string
          created_at: string
          id: string
          new_status: string
          order_id: string
          previous_status: string
        }
        Insert: {
          arena_id: string
          changed_by: string
          created_at?: string
          id?: string
          new_status: string
          order_id: string
          previous_status: string
        }
        Update: {
          arena_id?: string
          changed_by?: string
          created_at?: string
          id?: string
          new_status?: string
          order_id?: string
          previous_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "station_order_status_history_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_order_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "station_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      station_orders: {
        Row: {
          arena_id: string
          atleta_id: string | null
          closed_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          order_number: number
          pending_marked_at: string | null
          station_id: string
          status: string | null
          total_value: number
          updated_at: string
        }
        Insert: {
          arena_id: string
          atleta_id?: string | null
          closed_at?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          order_number?: number
          pending_marked_at?: string | null
          station_id: string
          status?: string | null
          total_value?: number
          updated_at?: string
        }
        Update: {
          arena_id?: string
          atleta_id?: string | null
          closed_at?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          order_number?: number
          pending_marked_at?: string | null
          station_id?: string
          status?: string | null
          total_value?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "station_orders_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_orders_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "station_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_orders_station_arena_consistency_fkey"
            columns: ["station_id", "arena_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id", "arena_id"]
          },
          {
            foreignKeyName: "station_orders_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id"]
          },
        ]
      }
      station_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          idempotency_key: string | null
          observation: string | null
          order_id: string
          paid_by_name: string | null
          payment_method: string
          registered_by: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          idempotency_key?: string | null
          observation?: string | null
          order_id: string
          paid_by_name?: string | null
          payment_method: string
          registered_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          idempotency_key?: string | null
          observation?: string | null
          order_id?: string
          paid_by_name?: string | null
          payment_method?: string
          registered_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "station_payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "station_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_payments_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      station_types: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      stations: {
        Row: {
          arena_id: string
          created_at: string
          id: string
          name: string
          station_type_id: string | null
          status: string | null
        }
        Insert: {
          arena_id: string
          created_at?: string
          id?: string
          name: string
          station_type_id?: string | null
          status?: string | null
        }
        Update: {
          arena_id?: string
          created_at?: string
          id?: string
          name?: string
          station_type_id?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stations_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stations_station_type_id_fkey"
            columns: ["station_type_id"]
            isOneToOne: false
            referencedRelation: "station_types"
            referencedColumns: ["id"]
          },
        ]
      }
      store_subscription_notification_events: {
        Row: {
          atleta_id: string | null
          error_code: string | null
          event_type: string | null
          id: string
          processed_at: string | null
          provider: string
          provider_event_id: string
          received_at: string
          status: string
          updated_at: string
        }
        Insert: {
          atleta_id?: string | null
          error_code?: string | null
          event_type?: string | null
          id?: string
          processed_at?: string | null
          provider: string
          provider_event_id: string
          received_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          atleta_id?: string | null
          error_code?: string | null
          event_type?: string | null
          id?: string
          processed_at?: string | null
          provider?: string
          provider_event_id?: string
          received_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_subscription_notification_events_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          created_at: string
          features: Json | null
          gateway_price_id: string
          id: string
          is_active: boolean
          is_internal: boolean
          key: string
          label: string
          max_spaces: number
          price_cents: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          features?: Json | null
          gateway_price_id?: string
          id?: string
          is_active?: boolean
          is_internal?: boolean
          key: string
          label: string
          max_spaces: number
          price_cents: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          features?: Json | null
          gateway_price_id?: string
          id?: string
          is_active?: boolean
          is_internal?: boolean
          key?: string
          label?: string
          max_spaces?: number
          price_cents?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      time_financeiro_itens_custo: {
        Row: {
          criado_em: string
          criado_por: string | null
          descricao: string
          id: string
          id_time: string
          mes_referencia: string
          valor: number
        }
        Insert: {
          criado_em?: string
          criado_por?: string | null
          descricao: string
          id?: string
          id_time: string
          mes_referencia: string
          valor: number
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          descricao?: string
          id?: string
          id_time?: string
          mes_referencia?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "time_financeiro_itens_custo_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_financeiro_itens_custo_id_time_fkey"
            columns: ["id_time"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      time_financeiro_lancamentos: {
        Row: {
          criado_por: string | null
          data_lancamento: string
          descricao: string | null
          id: string
          id_atleta: string | null
          id_time: string
          mes_referencia: string
          tipo: string
          valor: number
        }
        Insert: {
          criado_por?: string | null
          data_lancamento?: string
          descricao?: string | null
          id?: string
          id_atleta?: string | null
          id_time: string
          mes_referencia: string
          tipo: string
          valor: number
        }
        Update: {
          criado_por?: string | null
          data_lancamento?: string
          descricao?: string | null
          id?: string
          id_atleta?: string | null
          id_time?: string
          mes_referencia?: string
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "time_financeiro_lancamentos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_financeiro_lancamentos_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_financeiro_lancamentos_id_time_fkey"
            columns: ["id_time"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      time_financeiro_mensalista_historico: {
        Row: {
          criado_por: string | null
          data_evento: string
          id: string
          id_atleta: string
          id_time: string
          mensalista: boolean
        }
        Insert: {
          criado_por?: string | null
          data_evento?: string
          id?: string
          id_atleta: string
          id_time: string
          mensalista: boolean
        }
        Update: {
          criado_por?: string | null
          data_evento?: string
          id?: string
          id_atleta?: string
          id_time?: string
          mensalista?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "time_financeiro_mensalista_historico_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_financeiro_mensalista_historico_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_financeiro_mensalista_historico_id_time_fkey"
            columns: ["id_time"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      time_financeiro_mensalista_mes: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          id: string
          id_atleta: string
          id_time: string
          mes_referencia: string
          quite: boolean
        }
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          id?: string
          id_atleta: string
          id_time: string
          mes_referencia: string
          quite?: boolean
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          id?: string
          id_atleta?: string
          id_time?: string
          mes_referencia?: string
          quite?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "time_financeiro_mensalista_mes_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_financeiro_mensalista_mes_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_financeiro_mensalista_mes_id_time_fkey"
            columns: ["id_time"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      time_financeiro_mensalistas: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          id: string
          id_atleta: string
          id_time: string
          mensalista: boolean
        }
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          id?: string
          id_atleta: string
          id_time: string
          mensalista?: boolean
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          id?: string
          id_atleta?: string
          id_time?: string
          mensalista?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "time_financeiro_mensalistas_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_financeiro_mensalistas_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_financeiro_mensalistas_id_time_fkey"
            columns: ["id_time"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      times: {
        Row: {
          aceita_pedido_entrada: boolean
          data_criacao: string
          descricao_privada: string | null
          descricao_publica: string | null
          foto_url: string | null
          id: string
          id_atleta_dono: string
          id_esporte: string | null
          id_municipio: number | null
          is_publico: boolean
          nome: string
          status: string
        }
        Insert: {
          aceita_pedido_entrada?: boolean
          data_criacao?: string
          descricao_privada?: string | null
          descricao_publica?: string | null
          foto_url?: string | null
          id?: string
          id_atleta_dono: string
          id_esporte?: string | null
          id_municipio?: number | null
          is_publico?: boolean
          nome: string
          status?: string
        }
        Update: {
          aceita_pedido_entrada?: boolean
          data_criacao?: string
          descricao_privada?: string | null
          descricao_publica?: string | null
          foto_url?: string | null
          id?: string
          id_atleta_dono?: string
          id_esporte?: string | null
          id_municipio?: number | null
          is_publico?: boolean
          nome?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "times_id_atleta_dono_fkey"
            columns: ["id_atleta_dono"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "times_id_esporte_fkey"
            columns: ["id_esporte"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "times_id_municipio_fkey"
            columns: ["id_municipio"]
            isOneToOne: false
            referencedRelation: "municipios"
            referencedColumns: ["codigo_ibge"]
          },
        ]
      }
      times_atletas: {
        Row: {
          convidado_por: string | null
          data_aceite: string | null
          data_convite: string
          funcao: string
          id: string
          id_atleta: string
          id_time: string
          status: string
        }
        Insert: {
          convidado_por?: string | null
          data_aceite?: string | null
          data_convite?: string
          funcao?: string
          id?: string
          id_atleta: string
          id_time: string
          status?: string
        }
        Update: {
          convidado_por?: string | null
          data_aceite?: string | null
          data_convite?: string
          funcao?: string
          id?: string
          id_atleta?: string
          id_time?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "times_atletas_convidado_por_fkey"
            columns: ["convidado_por"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "times_atletas_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "times_atletas_id_time_fkey"
            columns: ["id_time"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      times_resenha_mensagens: {
        Row: {
          created_at: string | null
          id: string
          id_atleta: string
          id_time: string
          mensagem: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          id_atleta: string
          id_time: string
          mensagem: string
        }
        Update: {
          created_at?: string | null
          id?: string
          id_atleta?: string
          id_time?: string
          mensagem?: string
        }
        Relationships: [
          {
            foreignKeyName: "times_resenha_mensagens_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "times_resenha_mensagens_id_time_fkey"
            columns: ["id_time"]
            isOneToOne: false
            referencedRelation: "times"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction_categories: {
        Row: {
          active: boolean
          arena_id: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          sort_order: number
          type: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          arena_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          sort_order?: number
          type: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          arena_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          sort_order?: number
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_categories_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transaction_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          arena_id: string
          atleta_id: string | null
          caixa_session_id: string | null
          category: string
          created_at: string
          description: string | null
          discount: number
          id: string
          launch_date: string
          modo_pagamento_id: string | null
          quantity: number
          registered_by: string | null
          registration_date: string
          source_id: string | null
          source_type: string | null
          total_value: number
          type: string
          unit_value: number
        }
        Insert: {
          arena_id: string
          atleta_id?: string | null
          caixa_session_id?: string | null
          category: string
          created_at?: string
          description?: string | null
          discount?: number
          id?: string
          launch_date?: string
          modo_pagamento_id?: string | null
          quantity?: number
          registered_by?: string | null
          registration_date?: string
          source_id?: string | null
          source_type?: string | null
          total_value?: number
          type: string
          unit_value?: number
        }
        Update: {
          arena_id?: string
          atleta_id?: string | null
          caixa_session_id?: string | null
          category?: string
          created_at?: string
          description?: string | null
          discount?: number
          id?: string
          launch_date?: string
          modo_pagamento_id?: string | null
          quantity?: number
          registered_by?: string | null
          registration_date?: string
          source_id?: string | null
          source_type?: string | null
          total_value?: number
          type?: string
          unit_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "transactions_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_caixa_session_id_fkey"
            columns: ["caixa_session_id"]
            isOneToOne: false
            referencedRelation: "caixa_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_modo_pagamento_id_fkey"
            columns: ["modo_pagamento_id"]
            isOneToOne: false
            referencedRelation: "modo_pagamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          auth_user_id: string | null
          cpf: string | null
          created_at: string
          email: string
          id: string
          name: string | null
          onboarding_completed_at: string | null
          onboarding_version: number
          role: string | null
        }
        Insert: {
          auth_user_id?: string | null
          cpf?: string | null
          created_at?: string
          email: string
          id?: string
          name?: string | null
          onboarding_completed_at?: string | null
          onboarding_version?: number
          role?: string | null
        }
        Update: {
          auth_user_id?: string | null
          cpf?: string | null
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          onboarding_completed_at?: string | null
          onboarding_version?: number
          role?: string | null
        }
        Relationships: []
      }
      whatsapp_channels: {
        Row: {
          access_token_encrypted: string
          arena_id: string
          connected_at: string | null
          created_at: string
          display_phone_number: string | null
          id: string
          last_inbound_at: string | null
          phone_number_id: string
          provider: string
          status: string
          token_expires_at: string | null
          updated_at: string
          verified_name: string | null
          waba_id: string
        }
        Insert: {
          access_token_encrypted: string
          arena_id: string
          connected_at?: string | null
          created_at?: string
          display_phone_number?: string | null
          id?: string
          last_inbound_at?: string | null
          phone_number_id: string
          provider?: string
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          verified_name?: string | null
          waba_id: string
        }
        Update: {
          access_token_encrypted?: string
          arena_id?: string
          connected_at?: string | null
          created_at?: string
          display_phone_number?: string | null
          id?: string
          last_inbound_at?: string | null
          phone_number_id?: string
          provider?: string
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          verified_name?: string | null
          waba_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_channels_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: true
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_conversations: {
        Row: {
          arena_id: string
          channel_id: string | null
          contact_name: string | null
          contact_wa_id: string
          created_at: string
          id: string
          last_message_at: string | null
          message_count: number
          status: string
          updated_at: string
        }
        Insert: {
          arena_id: string
          channel_id?: string | null
          contact_name?: string | null
          contact_wa_id: string
          created_at?: string
          id?: string
          last_message_at?: string | null
          message_count?: number
          status?: string
          updated_at?: string
        }
        Update: {
          arena_id?: string
          channel_id?: string | null
          contact_name?: string | null
          contact_wa_id?: string
          created_at?: string
          id?: string
          last_message_at?: string | null
          message_count?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_conversations_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_conversations_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_messages: {
        Row: {
          arena_id: string
          audio_seconds: number | null
          completion_tokens: number | null
          content: string | null
          content_type: string
          conversation_id: string
          created_at: string
          direction: string
          error_message: string | null
          id: string
          llm_model: string | null
          media_id: string | null
          prompt_tokens: number | null
          status: string
          tool_calls: Json | null
          transcribed_from_audio: boolean
          transcription_model: string | null
          wa_message_id: string | null
        }
        Insert: {
          arena_id: string
          audio_seconds?: number | null
          completion_tokens?: number | null
          content?: string | null
          content_type?: string
          conversation_id: string
          created_at?: string
          direction: string
          error_message?: string | null
          id?: string
          llm_model?: string | null
          media_id?: string | null
          prompt_tokens?: number | null
          status?: string
          tool_calls?: Json | null
          transcribed_from_audio?: boolean
          transcription_model?: string | null
          wa_message_id?: string | null
        }
        Update: {
          arena_id?: string
          audio_seconds?: number | null
          completion_tokens?: number | null
          content?: string | null
          content_type?: string
          conversation_id?: string
          created_at?: string
          direction?: string
          error_message?: string | null
          id?: string
          llm_model?: string | null
          media_id?: string | null
          prompt_tokens?: number | null
          status?: string
          tool_calls?: Json | null
          transcribed_from_audio?: boolean
          transcription_model?: string | null
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_messages_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_webhook_events: {
        Row: {
          arena_id: string | null
          attempts: number
          created_at: string
          error_message: string | null
          event_type: string | null
          id: string
          payload: Json | null
          phone_number_id: string | null
          processed_at: string | null
          processing_started_at: string | null
          provider: string
          provider_event_id: string | null
          status: string
          updated_at: string
          wa_message_id: string | null
        }
        Insert: {
          arena_id?: string | null
          attempts?: number
          created_at?: string
          error_message?: string | null
          event_type?: string | null
          id?: string
          payload?: Json | null
          phone_number_id?: string | null
          processed_at?: string | null
          processing_started_at?: string | null
          provider?: string
          provider_event_id?: string | null
          status?: string
          updated_at?: string
          wa_message_id?: string | null
        }
        Update: {
          arena_id?: string | null
          attempts?: number
          created_at?: string
          error_message?: string | null
          event_type?: string | null
          id?: string
          payload?: Json | null
          phone_number_id?: string | null
          processed_at?: string | null
          processing_started_at?: string | null
          provider?: string
          provider_event_id?: string | null
          status?: string
          updated_at?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_webhook_events_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      athlete_loyalty_balance: {
        Row: {
          balance: number | null
          id_arena: string | null
          id_atleta: string | null
        }
        Relationships: [
          {
            foreignKeyName: "programa_fidelidade_extrato_id_arena_fkey"
            columns: ["id_arena"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_fidelidade_extrato_id_atleta_fkey"
            columns: ["id_atleta"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      geography_columns: {
        Row: {
          coord_dimension: number | null
          f_geography_column: unknown
          f_table_catalog: unknown
          f_table_name: unknown
          f_table_schema: unknown
          srid: number | null
          type: string | null
        }
        Relationships: []
      }
      geometry_columns: {
        Row: {
          coord_dimension: number | null
          f_geometry_column: unknown
          f_table_catalog: string | null
          f_table_name: unknown
          f_table_schema: unknown
          srid: number | null
          type: string | null
        }
        Insert: {
          coord_dimension?: number | null
          f_geometry_column?: unknown
          f_table_catalog?: string | null
          f_table_name?: unknown
          f_table_schema?: unknown
          srid?: number | null
          type?: string | null
        }
        Update: {
          coord_dimension?: number | null
          f_geometry_column?: unknown
          f_table_catalog?: string | null
          f_table_name?: unknown
          f_table_schema?: unknown
          srid?: number | null
          type?: string | null
        }
        Relationships: []
      }
      mensalista_credito_saldo: {
        Row: {
          arena_id: string | null
          atleta_id: string | null
          saldo: number | null
        }
        Relationships: [
          {
            foreignKeyName: "mensalista_creditos_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_creditos_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
      mensalista_credito_saldo_recorrencia: {
        Row: {
          arena_id: string | null
          atleta_id: string | null
          plano_id: string | null
          saldo: number | null
        }
        Relationships: [
          {
            foreignKeyName: "mensalista_creditos_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_creditos_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalista_creditos_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos_mensalista"
            referencedColumns: ["id"]
          },
        ]
      }
      rotativo_credito_saldo: {
        Row: {
          arena_id: string | null
          atleta_id: string | null
          saldo: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rotativo_credito_lotes_arena_id_fkey"
            columns: ["arena_id"]
            isOneToOne: false
            referencedRelation: "arenas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rotativo_credito_lotes_atleta_id_fkey"
            columns: ["atleta_id"]
            isOneToOne: false
            referencedRelation: "atleta"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      archive_championship: {
        Args: { p_championship_id: string; p_expected_revision: number }
        Returns: Json
      }
      claim_asaas_subscription_checkout: {
        Args: {
          p_arena_id: string
          p_plan_key: string
          p_plan_id: string
          p_created_by: string | null
        }
        Returns: Json
      }
      delete_championship_draft: {
        Args: { p_championship_id: string; p_expected_revision: number }
        Returns: Json
      }
      duplicate_championship: {
        Args: { p_championship_id: string }
        Returns: Json
      }
      finish_championship: {
        Args: { p_championship_id: string; p_expected_revision: number }
        Returns: Json
      }
      get_championship_schedule: {
        Args: { p_championship_id: string }
        Returns: Json
      }
      platform_add_championship_note: {
        Args: { p_body: string; p_championship_id: string }
        Returns: Json
      }
      platform_get_championship: {
        Args: { p_championship_id: string }
        Returns: Json
      }
      platform_get_championship_ticket_fee: {
        Args: never
        Returns: Json
      }
      platform_list_championships: {
        Args: {
          p_arena_id?: string
          p_limit?: number
          p_offset?: number
          p_only_blocked?: boolean
          p_search?: string
          p_status?: string
        }
        Returns: Json
      }
      platform_set_championship_block: {
        Args: { p_action: string; p_championship_id: string; p_reason?: string }
        Returns: Json
      }
      platform_set_championship_ticket_fee: {
        Args: { p_fee_mode: string; p_fee_value: number }
        Returns: Json
      }
      release_championship_court_window: {
        Args: { p_window_id: string }
        Returns: Json
      }
      rename_championship_team: {
        Args: {
          p_expected_revision: number
          p_registration_id: string
          p_team_name: string
        }
        Returns: Json
      }
      reopen_championship: {
        Args: { p_championship_id: string; p_expected_revision: number }
        Returns: Json
      }
      reserve_championship_court_window: {
        Args: {
          p_championship_id: string
          p_court_id: string
          p_ends_at: string
          p_starts_at: string
        }
        Returns: Json
      }
      revert_championship_to_draft: {
        Args: { p_championship_id: string; p_expected_revision: number }
        Returns: Json
      }
      save_championship_schedule_settings: {
        Args: {
          p_championship_id: string
          p_expected_revision: number
          p_interval_minutes: number
          p_match_minutes: number
          p_tolerance_minutes: number
        }
        Returns: Json
      }
      schedule_championship_matches: {
        Args: { p_championship_id: string; p_items: Json }
        Returns: Json
      }
      set_championship_registrations_closed: {
        Args: {
          p_championship_id: string
          p_closed: boolean
          p_expected_revision: number
        }
        Returns: Json
      }
      start_asaas_subscription_checkout: {
        Args: { p_operation_id: string; p_gateway_customer_id: string }
        Returns: boolean
      }
      abandon_asaas_subscription_checkout: {
        Args: { p_operation_id: string; p_definitive_rejection: boolean }
        Returns: boolean
      }
      attach_asaas_subscription_checkout: {
        Args: {
          p_operation_id: string
          p_checkout_id: string
          p_gateway_customer_id: string
          p_checkout_url: string
        }
        Returns: boolean
      }
      get_arena_acl: { Args: { p_arena_id: string }; Returns: Json }
      mensalista_horarios_futuros: {
        Args: { p_arena_id: string; p_fim: string; p_inicio: string }
        Returns: {
          athlete_name: string
          court_id: string
          fim: string
          inicio: string
          plano_id: string
        }[]
      }
      mensalista_historico_competencias: {
        Args: { p_arena_id: string; p_athlete_id: string }
        Returns: Json
      }
      mensalista_reajuste_mes_preview_v2: {
        Args: { p_arena_id: string; p_competencia: string }
        Returns: Json
      }
      preparar_mensalista_competencias: {
        Args: {
          p_arena_id: string
          p_competencia: string
          p_registered_by?: string
        }
        Returns: Json
      }
      get_arena_receiving_setup: {
        Args: { p_arena_id: string }
        Returns: Json
      }
      save_arena_receiving_draft: {
        Args: { p_arena_id: string; p_payload: Json; p_revision?: number | null }
        Returns: Json
      }
      set_arena_receiving_booking_mode: {
        Args: {
          p_preserve_pending?: boolean; p_arena_id: string; p_mode: string; p_revision?: number | null }
        Returns: Json
      }
      can_author_home_publication: {
        Args: { p_arena_id: string }
        Returns: boolean
      }
      list_home_publications: {
        Args: { p_arena_id?: string | null }
        Returns: Json
      }
      home_publication_history: {
        Args: { p_id: string }
        Returns: Json
      }
      manage_home_publication: {
        Args: { p_context?: "arena" | "platform"; p_action: string; p_id?: string | null; p_arena_id?: string | null; p_payload?: Json; p_revision?: number | null }
        Returns: Json
      }
      visible_home_publication_ids: {
        Args: { p_ids: string[] }
        Returns: Json
      }
      resolve_arena_cleanup_selection: {
        Args: { p_actor_user_id: string; p_arena_id: string; p_modules: string[]; p_cutoff?: string | null }
        Returns: Json
      }
      preview_arena_data_cleanup: {
        Args: { p_actor_user_id: string; p_arena_id: string; p_modules: string[]; p_reason: string; p_cutoff?: string | null }
        Returns: Json
      }
      execute_arena_data_cleanup: {
        Args: { p_actor_user_id: string; p_arena_id: string; p_operation_id: string; p_confirmation_name: string; p_confirm_test_data: boolean }
        Returns: Json
      }
      restore_arena_data_cleanup: {
        Args: { p_actor_user_id: string; p_arena_id: string; p_operation_id: string; p_confirmation_name: string; p_reason: string }
        Returns: Json
      }
      list_arena_data_cleanups: {
        Args: { p_actor_user_id: string; p_arena_id?: string | null; p_before_created_at?: string | null; p_before_id?: string | null }
        Returns: Json
      }
      request_arena_subscription_withdrawal: {
        Args: { p_arena_id: string; p_actor_auth_id: string; p_provider: string }
        Returns: Json
      }
      get_my_arena_subscription_withdrawal: {
        Args: { p_arena_id: string }
        Returns: Json
      }
      get_arena_subscription_withdrawal_policy: {
        Args: { p_arena_id: string; p_actor_auth_id: string }
        Returns: Json
      }
      decide_arena_subscription_withdrawal_automatically: {
        Args: {
          p_arena_id: string
          p_actor_auth_id: string
          p_checkout_id: string
          p_gateway_customer_id: string
          p_gateway_subscription_id: string
          p_gateway_payment_id: string
          p_amount_cents: number
          p_first_paid_at: string
        }
        Returns: Json
      }
      list_arena_subscription_withdrawals_for_review: {
        Args: { p_reviewer_auth_id: string; p_request_id?: string; p_limit?: number }
        Returns: Json
      }
      review_arena_subscription_withdrawal: {
        Args: {
          p_request_id: string
          p_reviewer_auth_id: string
          p_decision: string
          p_reason_code: string
          p_gateway_customer_id?: string
          p_gateway_subscription_id?: string
          p_gateway_payment_id?: string
          p_amount_cents?: number
          p_first_paid_at?: string
        }
        Returns: Json
      }
      record_arena_subscription_withdrawal_renewal_stopped: {
        Args: { p_request_id: string; p_gateway_subscription_id: string }
        Returns: boolean
      }
      claim_arena_subscription_withdrawal_refund: {
        Args: { p_request_id: string }
        Returns: Json
      }
      claim_arena_subscription_withdrawal_stop: {
        Args: { p_request_id: string }
        Returns: Json
      }
      complete_arena_subscription_withdrawal: {
        Args: { p_request_id: string; p_gateway_payment_id: string; p_amount_cents: number }
        Returns: boolean
      }
      escalate_arena_subscription_withdrawal: {
        Args: { p_request_id: string; p_error_code: string }
        Returns: boolean
      }
      find_arena_subscription_withdrawal_refund: {
        Args: { p_gateway_payment_id: string }
        Returns: Json
      }
      _insert_monthly_plan_month_bookings: {
        Args: {
          p_additional_athlete_ids?: string[]
          p_month: string
          p_plan_id: string
          p_session_price: number
          p_skip_past?: boolean
          p_status: string
        }
        Returns: number
      }
      _postgis_deprecate: {
        Args: { newname: string; oldname: string; version: string }
        Returns: undefined
      }
      _postgis_index_extent: {
        Args: { col: string; tbl: unknown }
        Returns: unknown
      }
      _postgis_pgsql_version: { Args: never; Returns: string }
      _postgis_scripts_pgsql_version: { Args: never; Returns: string }
      _postgis_selectivity: {
        Args: { att_name: string; geom: unknown; mode?: string; tbl: unknown }
        Returns: number
      }
      _postgis_stats: {
        Args: { ""?: string; att_name: string; tbl: unknown }
        Returns: string
      }
      _st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_coveredby:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_covers:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_crosses: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      _st_equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_intersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      _st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      _st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      _st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_sortablehash: { Args: { geom: unknown }; Returns: number }
      _st_touches: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_voronoi: {
        Args: {
          clip?: unknown
          g1: unknown
          return_polygons?: boolean
          tolerance?: number
        }
        Returns: unknown
      }
      _st_within: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      add_station_order_payment: {
        Args: {
          p_amount: number
          p_arena_id: string
          p_idempotency_key?: string
          p_observation: string
          p_order_id: string
          p_paid_by_name: string
          p_payment_method: string
          p_registered_by: string
        }
        Returns: {
          amount: number
          created_at: string
          id: string
          idempotency_key: string | null
          observation: string | null
          order_id: string
          paid_by_name: string | null
          payment_method: string
          registered_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "station_payments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      addauth: { Args: { "": string }; Returns: boolean }
      addgeometrycolumn:
        | {
            Args: {
              catalog_name: string
              column_name: string
              new_dim: number
              new_srid_in: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
      app_limit_day_start: { Args: { p_reference?: string }; Returns: string }
      app_limit_month_start: { Args: { p_reference?: string }; Returns: string }
      append_station_order_items: {
        Args: {
          p_arena_id: string
          p_items: Json
          p_order_id: string
          p_registered_by: string
        }
        Returns: {
          created_at: string
          id: string
          order_id: string
          product_id: string
          quantity: number
          total_price: number
          unit_price: number
        }[]
        SetofOptions: {
          from: "*"
          to: "station_order_items"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      apply_public_arena_import_batch: {
        Args: {
          p_actor_user_id: string
          p_batch_id: string
          p_item_ids: string[]
          p_reason: string
        }
        Returns: Json
      }
      archive_championship_category: {
        Args: { p_category_id: string; p_expected_revision: number }
        Returns: Json
      }
      archive_championship_circuit: {
        Args: { p_circuit_id: string; p_expected_revision: number }
        Returns: Json
      }
      assert_athlete_connection_peer_acceptance_slot: {
        Args: { p_atleta_id: string }
        Returns: undefined
      }
      assert_athlete_connection_slot: {
        Args: { p_accepting?: boolean; p_atleta_id: string }
        Returns: undefined
      }
      assert_athlete_team_creation_slot: {
        Args: { p_atleta_id: string }
        Returns: undefined
      }
      assert_my_athlete_signup_identity_allowed: {
        Args: never
        Returns: string
      }
      assert_open_game_creation_slot: {
        Args: { p_atleta_id: string }
        Returns: undefined
      }
      assert_team_resenha_message_slot: {
        Args: { p_atleta_id: string; p_reference?: string; p_time_id: string }
        Returns: undefined
      }
      athlete_accepted_connection_count: {
        Args: { p_atleta_id: string }
        Returns: number
      }
      athlete_connection_usage_count: {
        Args: { p_atleta_id: string }
        Returns: number
      }
      backoffice_register_championship_entry: {
        Args: {
          p_athlete_ids: string[]
          p_category_id: string
          p_operation_id: string
          p_payment_method_id?: string
          p_team_name?: string
        }
        Returns: Json
      }
      begin_booking_payment_refund: {
        Args: {
          p_atleta_id: string
          p_booking_payment_id: string
          p_payload?: Json
        }
        Returns: Json
      }
      bulk_adjust_product_prices: {
        Args: {
          p_adjustment_type: string
          p_amount: number
          p_arena_id: string
          p_batch_id: string
          p_category_id: string
          p_changed_by: string
          p_include_inactive: boolean
          p_reason: string
          p_rounding: string
        }
        Returns: Json
      }
      can_access_app_booking_request: {
        Args: { p_request_id: string }
        Returns: boolean
      }
      can_access_arena: { Args: { p_arena_id: string }; Returns: boolean }
      can_access_arena_backoffice: {
        Args: { p_arena_id: string }
        Returns: boolean
      }
      can_access_booking: { Args: { p_booking_id: string }; Returns: boolean }
      can_access_booking_result: {
        Args: { p_booking_result_id: string }
        Returns: boolean
      }
      can_access_station_order: {
        Args: { p_order_id: string }
        Returns: boolean
      }
      can_manage_arena: { Args: { p_arena_id: string }; Returns: boolean }
      can_manage_team: { Args: { p_team_id: string }; Returns: boolean }
      can_view_court_sport: { Args: { p_court_id: string }; Returns: boolean }
      can_view_open_game: { Args: { p_open_game_id: string }; Returns: boolean }
      can_view_team: { Args: { p_team_id: string }; Returns: boolean }
      cancel_championship: {
        Args: {
          p_championship_id: string
          p_expected_revision: number
          p_reason: string
          p_refund_paid: boolean
        }
        Returns: Json
      }
      cancel_championship_registration: {
        Args: { p_reason: string; p_refund: boolean; p_registration_id: string }
        Returns: Json
      }
      cancel_monthly_plan_atomic: {
        Args: { p_arena_id: string; p_plan_id: string }
        Returns: Json
      }
      cancel_my_app_booking_request: {
        Args: { p_request_id: string }
        Returns: Database["public"]["Tables"]["app_booking_requests"]["Row"]
      }
      cancel_my_booking: { Args: { p_booking_id: string }; Returns: string }
      cancel_my_championship_registration: {
        Args: { p_reason?: string; p_registration_id: string }
        Returns: Json
      }
      cancel_open_game_request: {
        Args: { p_request_id: string }
        Returns: string
      }
      cancel_rotativo_inscricao: {
        Args: { p_atleta_id: string; p_rotativo_id: string }
        Returns: boolean
      }
      cancel_station_order: {
        Args: {
          p_arena_id: string
          p_order_id: string
          p_registered_by: string
        }
        Returns: {
          arena_id: string
          atleta_id: string | null
          closed_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          order_number: number
          pending_marked_at: string | null
          station_id: string
          status: string | null
          total_value: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "station_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_arena_asaas_subaccount_provisioning: {
        Args: { p_arena_id: string; p_request_id: string }
        Returns: boolean
      }
      claim_athlete_billing_customer: {
        Args: { p_atleta_id: string; p_provider_account_id: string }
        Returns: Json
      }
      claim_booking_payment_attempt:
        | {
            Args: {
              p_amount_cents: number
              p_arena_id: string
              p_arena_split_basis_points: number
              p_atleta_id: string
              p_booking_id: string
              p_external_reference: string
              p_gateway_customer_id: string
              p_idempotency_key: string
              p_payment_id: string
              p_pix_expires_at: string
              p_platform_fee_basis_points: number
            }
            Returns: Json
          }
        | {
            Args: {
              p_amount_cents: number
              p_arena_id: string
              p_arena_split_basis_points: number
              p_atleta_id: string
              p_booking_id: string
              p_external_reference: string
              p_gateway_customer_id: string
              p_idempotency_key: string
              p_merchant_model: string
              p_payment_id: string
              p_pix_expires_at: string
              p_platform_fee_basis_points: number
              p_provider_account_id: string
            }
            Returns: Json
          }
      claim_my_legacy_athlete_profile: { Args: never; Returns: string }
      claim_public_arena_as_customer: {
        Args: {
          p_actor_user_id: string
          p_arena_id: string
          p_keep_discoverable?: boolean
          p_owner_user_id: string
          p_reason: string
        }
        Returns: Json
      }
      claim_public_arena_import_jobs: {
        Args: { p_limit?: number }
        Returns: Json
      }
      claim_store_subscription_notification: {
        Args: {
          p_event_type?: string
          p_provider: string
          p_provider_event_id: string
        }
        Returns: Json
      }
      close_station_order: {
        Args: {
          p_arena_id: string
          p_order_id: string
          p_registered_by: string
        }
        Returns: {
          arena_id: string
          atleta_id: string | null
          closed_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          order_number: number
          pending_marked_at: string | null
          station_id: string
          status: string | null
          total_value: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "station_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      close_caixa_session: {
        Args: {
          p_arena_id: string
          p_closed_by: string
          p_closing_notes?: string
          p_session_id: string
        }
        Returns: {
          arena_id: string
          closed_at: string | null
          closed_by: string | null
          closing_balance: number | null
          closing_notes: string | null
          created_at: string
          id: string
          opened_at: string
          opened_by: string
          opening_balance: number
          opening_notes: string | null
          status: string
          total_entradas: number | null
          total_saidas: number | null
          total_saidas_dinheiro: number | null
          total_entradas_dinheiro: number | null
          totais_por_modo: Json | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "caixa_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_caixa_transaction: {
        Args: {
          p_arena_id: string
          p_atleta_id?: string
          p_category: string
          p_description: string
          p_discount: number
          p_launch_date: string
          p_modo_pagamento_id?: string
          p_quantity: number
          p_registered_by: string
          p_registration_date: string
          p_total_value: number
          p_type: string
          p_unit_value: number
        }
        Returns: {
          arena_id: string
          atleta_id: string | null
          caixa_session_id: string | null
          category: string
          created_at: string
          description: string | null
          discount: number
          id: string
          launch_date: string
          modo_pagamento_id: string | null
          quantity: number
          registered_by: string | null
          registration_date: string
          source_id: string | null
          source_type: string | null
          total_value: number
          type: string
          unit_value: number
        }
        SetofOptions: {
          from: "*"
          to: "transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_caixa_transaction: {
        Args: {
          p_arena_id: string
          p_transaction_id: string
        }
        Returns: undefined
      }
      open_caixa_session: {
        Args: {
          p_arena_id: string
          p_opened_by: string
          p_opening_balance: number
          p_opening_notes?: string
        }
        Returns: {
          arena_id: string
          closed_at: string | null
          closed_by: string | null
          closing_balance: number | null
          closing_notes: string | null
          created_at: string
          id: string
          opened_at: string
          opened_by: string
          opening_balance: number
          opening_notes: string | null
          status: string
          total_entradas: number | null
          total_saidas: number | null
          total_saidas_dinheiro: number | null
          total_entradas_dinheiro: number | null
          totais_por_modo: Json | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "caixa_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_caixa_transaction: {
        Args: {
          p_arena_id: string
          p_atleta_id?: string
          p_category: string
          p_description: string
          p_discount: number
          p_launch_date: string
          p_modo_pagamento_id?: string
          p_quantity: number
          p_registration_date: string
          p_total_value: number
          p_transaction_id: string
          p_unit_value: number
        }
        Returns: {
          arena_id: string
          atleta_id: string | null
          caixa_session_id: string | null
          category: string
          created_at: string
          description: string | null
          discount: number
          id: string
          launch_date: string
          modo_pagamento_id: string | null
          quantity: number
          registered_by: string | null
          registration_date: string
          source_id: string | null
          source_type: string | null
          total_value: number
          type: string
          unit_value: number
        }
        SetofOptions: {
          from: "*"
          to: "transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_athlete_billing_customer: {
        Args: {
          p_customer_id: string
          p_gateway_customer_id: string
          p_payload?: Json
        }
        Returns: Json
      }
      complete_booking_payment_creation: {
        Args: {
          p_booking_payment_id: string
          p_gateway_payment_id: string
          p_payload?: Json
          p_pix_expires_at?: string
          p_pix_payload?: string
          p_pix_qr_code_base64?: string
        }
        Returns: Json
      }
      complete_my_athlete_signup: {
        Args: {
          p_city_id: number
          p_cpf: string
          p_first_name: string
          p_last_name: string
          p_level_id: string
          p_sport_id: string
        }
        Returns: string
      }
      complete_my_athlete_signup_internal: {
        Args: {
          p_city_id: number
          p_cpf: string
          p_first_name: string
          p_last_name: string
          p_level_id: string
          p_sport_id: string
        }
        Returns: string
      }
      complete_public_arena_import_job: {
        Args: { p_batch_id?: string; p_job_id: string; p_outcome: string }
        Returns: Json
      }
      configure_mensalista_rateio_atomic: {
        Args: {
          p_arena_id: string
          p_mensalidade_id: string
          p_participantes: Json
          p_rateio: boolean
          p_registered_by: string
        }
        Returns: Json
      }
      add_booking_rateio_participante_atomic: {
        Args: {
          p_arena_id: string
          p_atleta_id: string
          p_booking_id: string
          p_nome: string
          p_registered_by: string
          p_valor: number
        }
        Returns: Json
      }
      configure_booking_rateio_atomic: {
        Args: {
          p_arena_id: string
          p_ativo: boolean
          p_booking_id: string
          p_registered_by: string
        }
        Returns: Json
      }
      register_booking_cobranca_payment_atomic: {
        Args: {
          p_arena_id: string
          p_cobranca_id: string
          p_data: string
          p_modo_pagamento_id: string
          p_observacao: string
          p_operation_id: string
          p_registered_by: string
          p_valor: number
        }
        Returns: Json
      }
      remove_booking_rateio_participante_atomic: {
        Args: {
          p_arena_id: string
          p_cobranca_id: string
          p_registered_by: string
        }
        Returns: Json
      }
      update_booking_rateio_valores_atomic: {
        Args: {
          p_arena_id: string
          p_booking_id: string
          p_registered_by: string
          p_valores: Json
        }
        Returns: Json
      }
      // Adicionado manualmente — RPC nova em
      // 20260913170000_mensalista_rateio_remover_participante.sql, ainda não
      // aplicada/regerada via `pnpm db:types`. Remover este comentário quando
      // o `db:types` rodar contra o banco com a migration aplicada.
      remove_mensalista_rateio_participante_atomic: {
        Args: {
          p_arena_id: string
          p_cobranca_id: string
          p_registered_by: string
        }
        Returns: Json
      }
      confirm_backoffice_booking_payment: {
        Args: {
          p_amount?: number
          p_arena_id: string
          p_booking_id: string
          p_modo_pagamento_id?: string
          p_registered_by: string
        }
        Returns: {
          arena_id: string
          athlete_id: string | null
          athlete_name: string | null
          booking_type: string | null
          cobranca_por_participante: boolean
          court_id: string
          created_at: string
          end_time: string
          id: string
          payment_confirmed_at: string | null
          payment_expires_at: string | null
          plano_mensalista_id: string | null
          price: number | null
          recurrence_id: string | null
          rental_price: number
          sport_id: string | null
          start_time: string
          status: string | null
        }
        SetofOptions: {
          from: "*"
          to: "bookings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_backoffice_participant_payment: {
        Args: {
          p_amount?: number
          p_arena_id: string
          p_booking_id: string
          p_modo_pagamento_id?: string
          p_participant_id: string
          p_registered_by: string
        }
        Returns: string
      }
      confirm_booking_payment: {
        Args: {
          p_booking_payment_id: string
          p_gateway_payment_id: string
          p_paid_at?: string
          p_payload?: Json
        }
        Returns: string
      }
      confirm_booking_result: {
        Args: {
          p_atleta_id: string
          p_booking_result_id: string
          p_confirmed: boolean
          p_note?: string
        }
        Returns: string
      }
      confirm_championship_registration_cash: {
        Args: { p_payment_method_id: string; p_registration_id: string }
        Returns: Json
      }
      confirm_monthly_plan_month_atomic: {
        Args: {
          p_arena_id: string
          p_expected_booking_start: string
          p_plan_id: string
          p_registered_by: string
        }
        Returns: Json
      }
      consume_mobile_auth_rate_limit: {
        Args: {
          p_action: string
          p_key_hash: string
          p_limit?: number
          p_window_seconds?: number
        }
        Returns: {
          allowed: boolean
          remaining: number
          retry_after_seconds: number
        }[]
      }
      create_app_booking_request: {
        Args: {
          p_arena_id: string
          p_court_id: string
          p_end_time: string
          p_operation_id: string
          p_participant_ids?: string[]
          p_sport_id: string
          p_start_time: string
          p_team_id?: string
        }
        Returns: string
      }
      create_backoffice_booking: {
        Args: {
          p_arena_id: string
          p_athlete_id?: string
          p_athlete_name: string
          p_booking_type?: string
          p_cobranca_por_participante?: boolean
          p_court_id: string
          p_end_time: string
          p_modo_pagamento_id?: string
          p_plano_mensalista_id?: string
          p_price?: number
          p_recurrence_id?: string
          p_registered_by?: string
          p_sport_id?: string
          p_start_time: string
          p_status?: string
        }
        Returns: {
          arena_id: string
          athlete_id: string | null
          athlete_name: string | null
          booking_type: string | null
          cobranca_por_participante: boolean
          court_id: string
          created_at: string
          end_time: string
          id: string
          payment_confirmed_at: string | null
          payment_expires_at: string | null
          plano_mensalista_id: string | null
          price: number | null
          recurrence_id: string | null
          rental_price: number
          sport_id: string | null
          start_time: string
          status: string | null
        }
        SetofOptions: {
          from: "*"
          to: "bookings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_backoffice_bookings: {
        Args: {
          p_bookings: Json
          p_modo_pagamento_id?: string
          p_registered_by?: string
        }
        Returns: {
          arena_id: string
          athlete_id: string | null
          athlete_name: string | null
          booking_type: string | null
          cobranca_por_participante: boolean
          court_id: string
          created_at: string
          end_time: string
          id: string
          payment_confirmed_at: string | null
          payment_expires_at: string | null
          plano_mensalista_id: string | null
          price: number | null
          recurrence_id: string | null
          rental_price: number
          sport_id: string | null
          start_time: string
          status: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "bookings"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      create_championship_circuit_stage: {
        Args: { p_circuit_id: string; p_payload: Json }
        Returns: Json
      }
      create_monthly_plan_atomic: {
        Args: {
          p_additional_athlete_ids: string[]
          p_arena_id: string
          p_athlete_id: string
          p_court_id: string
          p_dia_semana: number
          p_effective_date?: string
          p_horario_fim: string
          p_horario_inicio: string
          p_registered_by: string
          p_sessoes_por_mes: number
          p_sport_id: string
          p_valor_mensal: number
        }
        Returns: Json
      }
      create_open_game: {
        Args: {
          p_arena_id: string
          p_booking_id?: string
          p_date: string
          p_end_time: string
          p_level_max_id?: string
          p_level_min_id?: string
          p_needed_players: number
          p_notes?: string
          p_sport_id: string
          p_start_time: string
          p_visibility?: string
        }
        Returns: string
      }
      create_public_arena_import_campaign: {
        Args: {
          p_actor_user_id: string
          p_max_attempts: number
          p_max_results_per_municipality: number
          p_municipality_ids: number[]
          p_name: string
          p_operation_id: string
          p_reason: string
          p_sport_ids: string[]
          p_start_immediately: boolean
        }
        Returns: Json
      }
      create_public_arena_listing: {
        Args: {
          p_legal_name?: string | null
          p_actor_user_id: string
          p_address: string
          p_cnpj?: string
          p_complement?: string
          p_description?: string
          p_email?: string
          p_external_id?: string
          p_id_municipio: number
          p_location_wkt?: string
          p_name: string
          p_neighborhood?: string
          p_number?: string
          p_phone?: string
          p_platform_notes?: string
          p_reason?: string
          p_source?: string
          p_sport_ids?: string[]
          p_zip_code?: string
        }
        Returns: string
      }
      create_station_order_with_items: {
        Args: {
          p_arena_id: string
          p_atleta_id: string
          p_customer_id: string
          p_customer_name: string
          p_items: Json
          p_registered_by: string
          p_station_id: string
        }
        Returns: {
          arena_id: string
          atleta_id: string | null
          closed_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          order_number: number
          pending_marked_at: string | null
          station_id: string
          status: string | null
          total_value: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "station_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_team: {
        Args: {
          p_accepts_join_requests: boolean
          p_city_id: number
          p_is_public: boolean
          p_name: string
          p_private_description: string
          p_public_description: string
          p_sport_id: string
        }
        Returns: string
      }
      criar_reserva_com_participantes: {
        Args: {
          p_arena_id: string
          p_atleta_id: string
          p_atleta_nome: string
          p_court_id: string
          p_end_time: string
          p_id_time: string
          p_participantes: string[]
          p_price: number
          p_sport_id: string
          p_start_time: string
        }
        Returns: string
      }
      criar_reserva_com_participantes_confirmed_legacy: {
        Args: {
          p_arena_id: string
          p_atleta_id: string
          p_atleta_nome: string
          p_court_id: string
          p_end_time: string
          p_id_time: string
          p_participantes: string[]
          p_price: number
          p_sport_id: string
          p_start_time: string
        }
        Returns: string
      }
      current_app_atleta: {
        Args: never
        Returns: {
          id: string
          nome_perfil: string
        }[]
      }
      current_auth_athlete_app_plan: { Args: never; Returns: string }
      current_auth_athlete_id: { Args: never; Returns: string }
      current_auth_public_user_id: { Args: never; Returns: string }
      delete_arena_asaas_credential_recovery: {
        Args: { p_arena_id: string }
        Returns: undefined
      }
      delete_championship_circuit_category: {
        Args: { p_category_id: string; p_expected_revision: number }
        Returns: Json
      }
      delete_my_account: { Args: never; Returns: boolean }
      delete_my_athlete_account_internal: { Args: never; Returns: boolean }
      disablelongtransactions: { Args: never; Returns: string }
      discard_championship_category_draw: {
        Args: {
          p_category_id: string
          p_expected_revision: number
          p_operation_id: string
          p_reason: string
        }
        Returns: Json
      }
      dropgeometrycolumn:
        | {
            Args: {
              catalog_name: string
              column_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | { Args: { column_name: string; table_name: string }; Returns: string }
      dropgeometrytable:
        | {
            Args: {
              catalog_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | { Args: { schema_name: string; table_name: string }; Returns: string }
        | { Args: { table_name: string }; Returns: string }
      enablelongtransactions: { Args: never; Returns: string }
      enroll_backoffice_rotativo_athlete: {
        Args: {
          p_arena_id: string
          p_athlete_id: string
          p_observation: string
          p_payment_method_id: string
          p_payment_type: string
          p_registered_by: string
          p_rotativo_id: string
        }
        Returns: Json
      }
      equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      expire_backoffice_rotativo_credits: {
        Args: { p_arena_id: string }
        Returns: number
      }
      expire_stale_booking_payments: { Args: never; Returns: number }
      fail_booking_payment: {
        Args: {
          p_booking_payment_id: string
          p_payload?: Json
          p_status: string
        }
        Returns: string
      }
      fail_booking_payment_refund: {
        Args: {
          p_booking_payment_id: string
          p_payload?: Json
          p_release_claim?: boolean
        }
        Returns: Json
      }
      fail_public_arena_import_job: {
        Args: { p_error_code: string; p_job_id: string }
        Returns: Json
      }
      finalize_booking_cancellation: {
        Args: {
          p_atleta_id?: string
          p_booking_id: string
          p_booking_payment_id?: string
          p_payload?: Json
          p_payment_status?: string
        }
        Returns: string
      }
      financeiro_assert_admin: {
        Args: { p_atleta_id: string; p_time_id: string }
        Returns: undefined
      }
      financeiro_can_manage_time: {
        Args: { p_time_id: string }
        Returns: boolean
      }
      financeiro_criar_item_custo: {
        Args: {
          p_descricao: string
          p_mes_referencia: string
          p_time_id: string
          p_valor: number
        }
        Returns: string
      }
      financeiro_current_atleta_id: { Args: never; Returns: string }
      financeiro_excluir_item_custo: {
        Args: { p_item_id: string }
        Returns: undefined
      }
      financeiro_normalize_mes: { Args: { p_mes: string }; Returns: string }
      financeiro_registrar_lancamento: {
        Args: {
          p_atleta_id: string
          p_descricao: string
          p_mes_referencia: string
          p_time_id: string
          p_tipo: string
          p_valor: number
        }
        Returns: string
      }
      financeiro_set_mensalista_quite: {
        Args: {
          p_atleta_id: string
          p_mes_referencia: string
          p_quite: boolean
          p_time_id: string
        }
        Returns: undefined
      }
      financeiro_toggle_mensalista: {
        Args: { p_atleta_id: string; p_mensalista: boolean; p_time_id: string }
        Returns: undefined
      }
      finish_championship_circuit: {
        Args: { p_circuit_id: string; p_expected_revision: number }
        Returns: Json
      }
      finish_store_subscription_notification: {
        Args: {
          p_atleta_id?: string
          p_error_code?: string
          p_event_id: string
          p_status: string
        }
        Returns: undefined
      }
      generate_mensalista_mensalidades_atomic: {
        Args: {
          p_arena_id: string
          p_competencia: string
          p_registered_by: string
        }
        Returns: Json
      }
      geometry: { Args: { "": string }; Returns: unknown }
      geometry_above: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_below: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_cmp: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_contained_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_distance_box: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_distance_centroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_eq: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_ge: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_gt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_le: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_left: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_lt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overabove: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overbelow: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overleft: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overright: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_right: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_within: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geomfromewkt: { Args: { "": string }; Returns: unknown }
      get_arena_asaas_credential_recovery: {
        Args: { p_arena_id: string }
        Returns: Json
      }
      get_arena_asaas_runtime_credentials: {
        Args: { p_arena_id: string }
        Returns: Json
      }
      get_arena_booking_blocks: {
        Args: { p_arena_id: string; p_end_time: string; p_start_time: string }
        Returns: {
          court_id: string
          end_time: string
          start_time: string
        }[]
      }
      get_arena_championship: {
        Args: { p_championship_id: string }
        Returns: Json
      }
      get_arena_championship_circuit: {
        Args: { p_circuit_id: string }
        Returns: Json
      }
      get_arena_finance_daily_totals: {
        Args: { p_arena_id: string; p_end_date: string; p_start_date: string }
        Returns: {
          bucket_date: string
          entradas: number
          saidas: number
        }[]
      }
      get_arena_finance_summary: {
        Args: { p_arena_id: string }
        Returns: {
          current_month_entradas: number
          current_month_saidas: number
          lifetime_entradas: number
          lifetime_saidas: number
          prev_month_entradas: number
          prev_month_saidas: number
        }[]
      }
      get_arena_presence: { Args: { p_arena_id: string }; Returns: number }
      get_championship_category_competition: {
        Args: { p_category_id: string }
        Returns: Json
      }
      get_championship_circuit_ranking: {
        Args: { p_circuit_id: string }
        Returns: Json
      }
      get_championship_detail: {
        Args: { p_championship_id: string }
        Returns: Json
      }
      get_current_athlete: {
        Args: never
        Returns: {
          athlete_id: string
          auth_user_id: string
          email: string
          name: string
          nome_perfil: string
          role: string
          user_id: string
        }[]
      }
      get_home_feed: { Args: { p_atleta_id?: string }; Returns: Json }
      get_operational_metric_snapshot: {
        Args: never
        Returns: {
          metric_key: string
          metric_value: number
          oldest_age_seconds: number
          sampled_at: string
        }[]
      }
      get_platform_access_level: {
        Args: { p_user_id: string }
        Returns: string
      }
      get_public_arena_import_batch: {
        Args: { p_actor_user_id: string; p_batch_id: string }
        Returns: Json
      }
      get_public_arena_import_campaign: {
        Args: { p_actor_user_id: string; p_campaign_id: string }
        Returns: Json
      }
      get_rotativo_availability: {
        Args: { p_rotativo_ids: string[] }
        Returns: {
          is_full: boolean
          registration_count: number
          remaining_spots: number
          rotativo_id: string
        }[]
      }
      get_self_service_arena_signup_status: {
        Args: { p_requester_user_id: string }
        Returns: Json
      }
      get_team_roster: {
        Args: { p_team_id: string }
        Returns: {
          athlete_id: string
          display_name: string
          photo_url: string
          team_role: string
        }[]
      }
      gettransactionid: { Args: never; Returns: unknown }
      invite_athlete_to_team: {
        Args: { p_athlete_id: string; p_team_id: string }
        Returns: string
      }
      is_arena_backoffice_member: {
        Args: { p_arena_id: string }
        Returns: boolean
      }
      is_platform_admin: { Args: never; Returns: boolean }
      is_platform_super_admin: { Args: never; Returns: boolean }
      is_public_active_arena: { Args: { p_arena_id: string }; Returns: boolean }
      is_valid_cpf: { Args: { p_value: string }; Returns: boolean }
      launch_mensalista_credit_atomic: {
        Args: {
          p_arena_id: string
          p_atleta_id: string
          p_descricao: string
          p_operation_id: string
          p_plano_id?: string
          p_registered_by: string
          p_valor: number
        }
        Returns: Json
      }
      leave_team: { Args: { p_team_id: string }; Returns: string }
      list_athlete_content_reports: {
        Args: { p_status?: string; p_before?: number; p_limit?: number }
        Returns: {
          sequence_id: number
          report_id: string
          target_type: string
          target_id: string
          subject_athlete_id: string | null
          reason: string
          details: string | null
          content_preview: string | null
          media_url: string | null
          status: string
          created_at: string
          reviewed_at: string | null
          review_note: string | null
        }[]
      }
      list_arena_championship_circuits: {
        Args: { p_arena_id: string }
        Returns: Json
      }
      list_arena_championships: { Args: { p_arena_id: string }; Returns: Json }
      list_arena_claim_requests: {
        Args: { p_actor_user_id: string; p_limit?: number; p_status?: string }
        Returns: {
          arena_id: string
          arena_name: string
          created_at: string
          id: string
          municipality_name: string
          request_kind: string
          requester_email: string
          requester_name: string
          requester_user_id: string
          review_reason: string
          reviewed_at: string
          status: string
          submitted_arena_name: string
        }[]
      }
      list_internal_employee_plan_assignments: {
        Args: { p_actor_user_id: string }
        Returns: {
          arena_id: string
          employee_user_id: string
          granted_at: string
          granted_by_user_id: string
          reason: string
          updated_at: string
        }[]
      }
      list_my_championship_registrations: { Args: never; Returns: Json }
      list_open_championships: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_only_open?: boolean
          p_sport_id?: string
        }
        Returns: Json
      }
      list_platform_arena_metadata: {
        Args: { p_actor_user_id: string }
        Returns: {
          arena_id: string
          platform_notes: string
          updated_at: string
        }[]
      }
      list_platform_principals: {
        Args: { p_actor_user_id: string }
        Returns: {
          access_level: string
          created_at: string
          email: string
          expires_at: string
          name: string
          status: string
          updated_at: string
          user_id: string
        }[]
      }
      list_platform_security_audit: {
        Args: { p_actor_user_id: string; p_limit?: number }
        Returns: {
          actor_user_id: string
          arena_id: string
          created_at: string
          event_type: string
          id: number
          metadata: Json
          reason: string
          target_user_id: string
        }[]
      }
      list_public_arena_import_batches: {
        Args: { p_actor_user_id: string; p_limit?: number }
        Returns: Json
      }
      list_public_arena_import_campaigns: {
        Args: { p_actor_user_id: string; p_limit?: number }
        Returns: Json
      }
      lock_athlete_app_limit: {
        Args: { p_atleta_id: string; p_scope: string }
        Returns: undefined
      }
      longtransactionsenabled: { Args: never; Returns: boolean }
      manage_internal_employee_plan: {
        Args: {
          p_actor_user_id: string
          p_arena_id: string
          p_employee_user_id: string
          p_enabled: boolean
          p_reason: string
        }
        Returns: string
      }
      manage_platform_arena_profile: {
        Args: {
          p_actor_user_id: string
          p_app_discoverable: boolean
          p_arena_id: string
          p_platform_kind: string
          p_platform_notes: string
          p_reason: string
        }
        Returns: undefined
      }
      manage_platform_principal: {
        Args: {
          p_access_level: string
          p_actor_user_id: string
          p_enabled: boolean
          p_expires_at?: string
          p_reason: string
          p_target_user_id: string
        }
        Returns: string
      }
      mark_athlete_billing_customer_retryable: {
        Args: { p_customer_id: string; p_payload?: Json }
        Returns: Json
      }
      mark_booking_payment_retryable: {
        Args: {
          p_booking_payment_id: string
          p_payload?: Json
          p_retry_after?: string
        }
        Returns: Json
      }
      persist_athlete_store_verification: {
        Args: {
          p_atleta_id: string
          p_expires_at: string
          p_linked_purchase_token: string
          p_original_transaction_id: string
          p_platform: string
          p_product_id: string
          p_purchase_token: string
          p_raw_response?: Json
          p_status: string
          p_transaction_id: string
        }
        Returns: Json
      }
      persist_championship_category_draw: {
        Args: {
          p_category_id: string
          p_draw: Json
          p_expected_revision: number
          p_operation_id: string
        }
        Returns: Json
      }
      populate_geometry_columns:
        | { Args: { tbl_oid: unknown; use_typmod?: boolean }; Returns: number }
        | { Args: { use_typmod?: boolean }; Returns: string }
      postgis_constraint_dims: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_srid: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_type: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: string
      }
      postgis_extensions_upgrade: { Args: never; Returns: string }
      postgis_full_version: { Args: never; Returns: string }
      postgis_geos_version: { Args: never; Returns: string }
      postgis_lib_build_date: { Args: never; Returns: string }
      postgis_lib_revision: { Args: never; Returns: string }
      postgis_lib_version: { Args: never; Returns: string }
      postgis_libjson_version: { Args: never; Returns: string }
      postgis_liblwgeom_version: { Args: never; Returns: string }
      postgis_libprotobuf_version: { Args: never; Returns: string }
      postgis_libxml_version: { Args: never; Returns: string }
      postgis_proj_version: { Args: never; Returns: string }
      postgis_scripts_build_date: { Args: never; Returns: string }
      postgis_scripts_installed: { Args: never; Returns: string }
      postgis_scripts_released: { Args: never; Returns: string }
      postgis_svn_version: { Args: never; Returns: string }
      postgis_type_name: {
        Args: {
          coord_dimension: number
          geomname: string
          use_new_name?: boolean
        }
        Returns: string
      }
      postgis_version: { Args: never; Returns: string }
      postgis_wagyu_version: { Args: never; Returns: string }
      provision_arena_athlete_profile: {
        Args: {
          p_address: string
          p_address_number: string
          p_arena_id: string
          p_birth_date: string
          p_cep: string
          p_city_id: number
          p_cpf: string
          p_level_id: string
          p_name: string
          p_neighborhood: string
          p_phone: string
          p_sport_id: string
          p_user_id: string
        }
        Returns: string
      }
      publish_championship: {
        Args: { p_championship_id: string; p_expected_revision: number }
        Returns: Json
      }
      publish_championship_circuit: {
        Args: { p_circuit_id: string; p_expected_revision: number }
        Returns: Json
      }
      purchase_backoffice_rotativo_credits: {
        Args: {
          p_arena_id: string
          p_athlete_id: string
          p_operation_id: string
          p_payment_method_id: string
          p_quantity: number
          p_registered_by: string
          p_validity_days: number
        }
        Returns: Json
      }
      quote_backoffice_rotativo_credits: {
        Args: { p_arena_id: string; p_quantity: number }
        Returns: number
      }
      reconcile_athlete_store_entitlement: {
        Args: { p_atleta_id: string; p_source?: string }
        Returns: Json
      }
      record_backoffice_loyalty_transaction: {
        Args: {
          p_arena_id: string
          p_athlete_id: string
          p_created_by: string
          p_description: string
          p_kind: string
          p_operation_id: string
          p_validity_code: string
          p_value: number
        }
        Returns: Json
      }
      record_booking_payment_split_state: {
        Args: {
          p_booking_payment_id: string
          p_payload?: Json
          p_refusal_reason?: string
          p_status: string
        }
        Returns: undefined
      }
      record_championship_match_result: {
        Args: {
          p_expected_revision: number
          p_match_id: string
          p_operation_id: string
          p_result: Json
        }
        Returns: Json
      }
      record_edge_function_failure: {
        Args: {
          p_correlation_id?: string
          p_error_code?: string
          p_function_name: string
        }
        Returns: undefined
      }
      register_championship_entry: {
        Args: {
          p_category_id: string
          p_operation_id: string
          p_partner_athlete_ids: string[]
          p_team_name?: string
        }
        Returns: Json
      }
      register_mensalista_payment_atomic: {
        Args: {
          p_arena_id: string
          p_cobranca_id: string
          p_credito_aplicado: number
          p_data: string
          p_lancar_excedente_credito?: boolean
          p_modo_pagamento_id: string
          p_observacao: string
          p_operation_id: string
          p_registered_by: string
          p_valor: number
        }
        Returns: Json
      }
      register_product_stock_entry: {
        Args: {
          p_arena_id: string
          p_description: string
          p_entry_date: string
          p_invoice_number: string
          p_operation_id: string
          p_product_id: string
          p_quantity: number
          p_registered_by: string
          p_supplier: string
        }
        Returns: {
          arena_id: string
          created_at: string
          description: string | null
          entry_date: string
          id: string
          invoice_number: string | null
          product_id: string
          quantity: number
          registered_by: string
          supplier: string
        }
        SetofOptions: {
          from: "*"
          to: "product_stock_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_product_stock_outflow: {
        Args: {
          p_arena_id: string
          p_product_id: string
          p_quantity: number
          p_reference_id: string
          p_reference_type: string
          p_registered_by: string
        }
        Returns: {
          arena_id: string
          balance_after: number
          created_at: string
          id: string
          product_id: string
          quantity: number
          reference_id: string | null
          reference_type: string | null
          registered_by: string
          type: string
        }
        SetofOptions: {
          from: "*"
          to: "product_stock_movements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_rotativo_inscricao: {
        Args: {
          p_atleta_id: string
          p_modo_pagamento_id?: string
          p_observacao?: string
          p_rotativo_id: string
          p_tipo_pagamento?: string
        }
        Returns: string
      }
      release_arena_asaas_subaccount_provisioning: {
        Args: { p_arena_id: string; p_reason: string; p_request_id: string }
        Returns: boolean
      }
      remove_arena_user_membership_atomic: {
        Args: { p_arena_id: string; p_arena_user_id: string; p_user_id: string }
        Returns: boolean
      }
      remove_team_member: {
        Args: { p_member_athlete_id: string; p_team_id: string }
        Returns: string
      }
      reopen_championship_circuit: {
        Args: { p_circuit_id: string; p_expected_revision: number }
        Returns: Json
      }
      reopen_championship_match_result: {
        Args: {
          p_expected_revision: number
          p_match_id: string
          p_operation_id: string
          p_reason: string
        }
        Returns: Json
      }
      replace_backoffice_rotativo_packages: {
        Args: { p_arena_id: string; p_packages: Json }
        Returns: Json
      }
      replace_booking_services_atomic: {
        Args: { p_arena_id: string; p_booking_id: string; p_lines?: Json }
        Returns: number
      }
      request_athlete_connection: {
        Args: { p_target_athlete_id: string }
        Returns: string
      }
      request_open_game_spot: {
        Args: {
          p_atleta_id: string
          p_message?: string
          p_open_game_id: string
        }
        Returns: string
      }
      request_to_join_team: { Args: { p_team_id: string }; Returns: string }
      resolve_athlete_app_plan: {
        Args: { p_atleta_id: string }
        Returns: string
      }
      resolve_self_service_arena_signup: {
        Args: {
          p_legal_name?: string | null
          p_address_data: Json
          p_arena_name: string
          p_document: string
          p_operation_id: string
          p_phone: string
          p_requester_user_id: string
        }
        Returns: Json
      }
      resolve_signup_identity: {
        Args: { p_cpf: string; p_email: string }
        Returns: {
          athlete_by_cpf_cpf: string
          athlete_by_cpf_email: string
          athlete_by_cpf_id: string
          athlete_by_cpf_user_id: string
          user_by_cpf_auth_user_id: string
          user_by_cpf_cpf: string
          user_by_cpf_email: string
          user_by_cpf_id: string
          user_by_email_auth_user_id: string
          user_by_email_cpf: string
          user_by_email_email: string
          user_by_email_id: string
        }[]
      }
      respond_athlete_connection: {
        Args: { p_accept: boolean; p_connection_id: string }
        Returns: string
      }
      respond_my_booking_invite: {
        Args: { p_accept: boolean; p_participant_id: string }
        Returns: string
      }
      respond_open_game_request: {
        Args: {
          p_accept: boolean
          p_owner_atleta_id: string
          p_request_id: string
        }
        Returns: string
      }
      respond_team_membership: {
        Args: { p_accept: boolean; p_membership_id: string }
        Returns: string
      }
      retry_public_arena_import_campaign_failures: {
        Args: {
          p_actor_user_id: string
          p_campaign_id: string
          p_reason: string
        }
        Returns: Json
      }
      revert_station_order_to_open: {
        Args: {
          p_arena_id: string
          p_order_id: string
          p_registered_by: string
        }
        Returns: {
          arena_id: string
          atleta_id: string | null
          closed_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          order_number: number
          pending_marked_at: string | null
          station_id: string
          status: string | null
          total_value: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "station_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_app_booking_request_conflicts: {
        Args: {
          p_arena_id: string
          p_request_ids: string[]
          p_reviewer_id: string
        }
        Returns: {
          request_id: string
          has_conflict: boolean
          start_passed: boolean
        }[]
      }
      review_athlete_content_report: {
        Args: { p_report_id: string; p_action: string; p_note: string }
        Returns: undefined
      }
      review_app_booking_request: {
        Args: {
          p_arena_id: string
          p_decision: string
          p_rejection_reason?: string
          p_request_id: string
          p_reviewer_id: string
        }
        Returns: {
          accepted_booking_id: string | null
          arena_id: string
          athlete_id: string
          court_id: string
          created_at: string
          duration_minutes: number
          end_time: string
          id: string
          operation_id: string
          quoted_rental_price: number
          requested_participant_ids: string[]
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sport_id: string
          start_time: string
          status: string
          team_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "app_booking_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_arena_claim_request: {
        Args: {
          p_actor_user_id: string
          p_decision: string
          p_keep_discoverable?: boolean
          p_reason: string
          p_request_id: string
        }
        Returns: Json
      }
      save_backoffice_booking_bundle_atomic: {
        Args: {
          p_additional_athlete_ids: string[]
          p_arena_id: string
          p_athlete_id: string
          p_athlete_name: string
          p_cobranca_por_participante: boolean
          p_court_id: string
          p_operation_id: string
          p_participant_value: number
          p_rateio?: Json
          p_recurrence_id: string
          p_registered_by: string
          p_rental_price: number
          p_responsible_athlete_id: string
          p_services: Json
          p_slots: Json
          p_sport_id: string
          p_update_booking_id: string
        }
        Returns: Json
      }
      save_championship: {
        Args: {
          p_arena_id: string
          p_championship_id: string
          p_expected_revision: number
          p_payload: Json
        }
        Returns: Json
      }
      save_championship_category: {
        Args: {
          p_category_id: string
          p_championship_id: string
          p_expected_revision: number
          p_payload: Json
        }
        Returns: Json
      }
      save_championship_circuit: {
        Args: {
          p_arena_id: string
          p_circuit_id: string
          p_expected_revision: number
          p_payload: Json
        }
        Returns: Json
      }
      save_championship_circuit_category: {
        Args: {
          p_category_id: string
          p_circuit_id: string
          p_expected_revision: number
          p_payload: Json
        }
        Returns: Json
      }
      save_championship_circuit_scoring: {
        Args: {
          p_circuit_id: string
          p_expected_revision: number
          p_scoring: Json
        }
        Returns: Json
      }
      save_championship_circuit_stage: {
        Args: {
          p_championship_id: string
          p_expected_revision: number
          p_payload: Json
        }
        Returns: Json
      }
      search_arenas_by_proximity: {
        Args: {
          comodidades_filter?: string[]
          max_distance_meters: number
          user_lat: number
          user_lng: number
        }
        Returns: {
          address: Json
          banner_url: string
          can_book_in_app: boolean
          comodidades: string[]
          complement: string
          data_source: string
          description: string
          dist_meters: number
          email: string
          estado_uf: string
          facebook: string
          id: string
          id_municipio: number
          instagram: string
          lat: number
          lng: number
          location: unknown
          municipio_nome: string
          name: string
          neighborhood: string
          nome_moeda_virtual: string
          number: string
          opening_hours: Json
          phone: string
          platform_kind: string
          sports: string[]
          status: string
          tiktok: string
          zip_code: string
        }[]
      }
      search_public_athletes: {
        Args: {
          p_limit?: number
          p_nearby?: boolean
          p_offset?: number
          p_query?: string
          p_user_lat?: number
          p_user_lng?: number
        }
        Returns: {
          accepted_connection_count: number
          athlete_id: string
          bio: string
          city_id: number
          city_name: string
          display_name: string
          distance_meters: number
          facebook: string
          instagram: string
          is_connected: boolean
          is_pending: boolean
          lat: number
          lng: number
          photo_url: string
          sport_ids: string[]
          sports: Json
          state_name: string
          tiktok: string
        }[]
      }
      search_public_teams: {
        Args: { p_limit?: number; p_offset?: number; p_query?: string }
        Returns: {
          accepts_join_requests: boolean
          city_id: number
          created_at: string
          name: string
          owner_athlete_id: string
          photo_url: string
          public_description: string
          sport_id: string
          team_id: string
        }[]
      }
      set_internal_test_plan_for_arena: {
        Args: { enabled?: boolean; target_arena_id: string }
        Returns: undefined
      }
      mensalista_reajuste_mes_preview: {
        Args: { p_arena_id: string; p_competencia: string }
        Returns: {
          athlete_id: string
          athlete_name: string
          court_name: string | null
          dia_semana: number
          encerra: boolean
          estreia: boolean
          horario_fim: string
          horario_inicio: string
          jogos: number
          jogos_anterior: number
          jogos_em_pausa: number
          jogos_liquidos: number
          mensalidade_id: string
          mensalidade_status: string
          plano_id: string
          por_blocos: boolean
          rateio: boolean
          sessoes_por_mes: number
          valor_anterior: number | null
          valor_atual: number
          valor_mensal: number
          valor_pago: number
          valor_por_jogo: number | null
          valor_sugerido: number | null
        }[]
      }
      reajustar_mensalidades_mes_lote_atomic: {
        Args: {
          p_arena_id: string
          p_competencia: string
          p_itens: Json
          p_observacao: string | null
          p_operation_id: string
          p_registered_by: string
        }
        Returns: Json
      }
      reajustar_plano_mensalista_atomic: {
        Args: {
          p_arena_id: string
          p_escopo: string
          p_novo_valor: number
          p_observacao: string | null
          p_operation_id: string
          p_plano_id: string
          p_registered_by: string
        }
        Returns: Json
      }
      pausar_plano_mensalista_atomic: {
        Args: {
          p_arena_id: string
          p_bookings_acao: string
          p_cobranca_modo: string
          p_observacao: string | null
          p_operation_id: string
          p_pausa_fim: string
          p_pausa_inicio: string
          p_plano_id: string
          p_registered_by: string
        }
        Returns: Json
      }
      remover_pausa_mensalista_atomic: {
        Args: {
          p_arena_id: string
          p_pausa_id: string
          p_plano_id: string
          p_registered_by: string
        }
        Returns: Json
      }
      set_mensalista_termination_atomic: {
        Args: {
          p_arena_id: string
          p_data_prevista: string
          p_observacao: string
          p_plan_id: string
          p_registered_by: string
        }
        Returns: Json
      }
      set_public_arena_import_campaign_status: {
        Args: {
          p_actor_user_id: string
          p_campaign_id: string
          p_reason: string
          p_status: string
        }
        Returns: Json
      }
      set_station_order_pending: {
        Args: {
          p_arena_id: string
          p_order_id: string
          p_registered_by: string
        }
        Returns: {
          arena_id: string
          atleta_id: string | null
          closed_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          order_number: number
          pending_marked_at: string | null
          station_id: string
          status: string | null
          total_value: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "station_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      st_3dclosestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3ddistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_3dlongestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmakebox: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmaxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dshortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_addpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_angle:
        | { Args: { line1: unknown; line2: unknown }; Returns: number }
        | {
            Args: { pt1: unknown; pt2: unknown; pt3: unknown; pt4?: unknown }
            Returns: number
          }
      st_area:
        | { Args: { geog: unknown; use_spheroid?: boolean }; Returns: number }
        | { Args: { "": string }; Returns: number }
      st_asencodedpolyline: {
        Args: { geom: unknown; nprecision?: number }
        Returns: string
      }
      st_asewkt: { Args: { "": string }; Returns: string }
      st_asgeojson:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | {
            Args: {
              geom_column?: string
              maxdecimaldigits?: number
              pretty_bool?: boolean
              r: Record<string, unknown>
            }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_asgml:
        | {
            Args: {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
            }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
        | {
            Args: {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
            Returns: string
          }
        | {
            Args: {
              geom: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
            Returns: string
          }
      st_askml:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; nprefix?: string }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; nprefix?: string }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_aslatlontext: {
        Args: { geom: unknown; tmpl?: string }
        Returns: string
      }
      st_asmarc21: { Args: { format?: string; geom: unknown }; Returns: string }
      st_asmvtgeom: {
        Args: {
          bounds: unknown
          buffer?: number
          clip_geom?: boolean
          extent?: number
          geom: unknown
        }
        Returns: unknown
      }
      st_assvg:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; rel?: number }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; rel?: number }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_astext: { Args: { "": string }; Returns: string }
      st_astwkb:
        | {
            Args: {
              geom: unknown
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              geom: unknown[]
              ids: number[]
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
            Returns: string
          }
      st_asx3d: {
        Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
        Returns: string
      }
      st_azimuth:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: number }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
      st_boundingdiagonal: {
        Args: { fits?: boolean; geom: unknown }
        Returns: unknown
      }
      st_buffer:
        | {
            Args: { geom: unknown; options?: string; radius: number }
            Returns: unknown
          }
        | {
            Args: { geom: unknown; quadsegs: number; radius: number }
            Returns: unknown
          }
      st_centroid: { Args: { "": string }; Returns: unknown }
      st_clipbybox2d: {
        Args: { box: unknown; geom: unknown }
        Returns: unknown
      }
      st_closestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_collect: { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
      st_concavehull: {
        Args: {
          param_allow_holes?: boolean
          param_geom: unknown
          param_pctconvex: number
        }
        Returns: unknown
      }
      st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_coorddim: { Args: { geometry: unknown }; Returns: number }
      st_coveredby:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_covers:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_crosses: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_curvetoline: {
        Args: { flags?: number; geom: unknown; tol?: number; toltype?: number }
        Returns: unknown
      }
      st_delaunaytriangles: {
        Args: { flags?: number; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_difference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_disjoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_distance:
        | {
            Args: { geog1: unknown; geog2: unknown; use_spheroid?: boolean }
            Returns: number
          }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
      st_distancesphere:
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
        | {
            Args: { geom1: unknown; geom2: unknown; radius: number }
            Returns: number
          }
      st_distancespheroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      st_equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_expand:
        | { Args: { box: unknown; dx: number; dy: number }; Returns: unknown }
        | {
            Args: { box: unknown; dx: number; dy: number; dz?: number }
            Returns: unknown
          }
        | {
            Args: {
              dm?: number
              dx: number
              dy: number
              dz?: number
              geom: unknown
            }
            Returns: unknown
          }
      st_force3d: { Args: { geom: unknown; zvalue?: number }; Returns: unknown }
      st_force3dm: {
        Args: { geom: unknown; mvalue?: number }
        Returns: unknown
      }
      st_force3dz: {
        Args: { geom: unknown; zvalue?: number }
        Returns: unknown
      }
      st_force4d: {
        Args: { geom: unknown; mvalue?: number; zvalue?: number }
        Returns: unknown
      }
      st_generatepoints:
        | { Args: { area: unknown; npoints: number }; Returns: unknown }
        | {
            Args: { area: unknown; npoints: number; seed: number }
            Returns: unknown
          }
      st_geogfromtext: { Args: { "": string }; Returns: unknown }
      st_geographyfromtext: { Args: { "": string }; Returns: unknown }
      st_geohash:
        | { Args: { geog: unknown; maxchars?: number }; Returns: string }
        | { Args: { geom: unknown; maxchars?: number }; Returns: string }
      st_geomcollfromtext: { Args: { "": string }; Returns: unknown }
      st_geometricmedian: {
        Args: {
          fail_if_not_converged?: boolean
          g: unknown
          max_iter?: number
          tolerance?: number
        }
        Returns: unknown
      }
      st_geometryfromtext: { Args: { "": string }; Returns: unknown }
      st_geomfromewkt: { Args: { "": string }; Returns: unknown }
      st_geomfromgeojson:
        | { Args: { "": Json }; Returns: unknown }
        | { Args: { "": Json }; Returns: unknown }
        | { Args: { "": string }; Returns: unknown }
      st_geomfromgml: { Args: { "": string }; Returns: unknown }
      st_geomfromkml: { Args: { "": string }; Returns: unknown }
      st_geomfrommarc21: { Args: { marc21xml: string }; Returns: unknown }
      st_geomfromtext: { Args: { "": string }; Returns: unknown }
      st_gmltosql: { Args: { "": string }; Returns: unknown }
      st_hasarc: { Args: { geometry: unknown }; Returns: boolean }
      st_hausdorffdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_hexagon: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_hexagongrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_interpolatepoint: {
        Args: { line: unknown; point: unknown }
        Returns: number
      }
      st_intersection: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_intersects:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_isvaliddetail: {
        Args: { flags?: number; geom: unknown }
        Returns: Database["public"]["CompositeTypes"]["valid_detail"]
        SetofOptions: {
          from: "*"
          to: "valid_detail"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      st_length:
        | { Args: { geog: unknown; use_spheroid?: boolean }; Returns: number }
        | { Args: { "": string }; Returns: number }
      st_letters: { Args: { font?: Json; letters: string }; Returns: unknown }
      st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      st_linefromencodedpolyline: {
        Args: { nprecision?: number; txtin: string }
        Returns: unknown
      }
      st_linefromtext: { Args: { "": string }; Returns: unknown }
      st_linelocatepoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_linetocurve: { Args: { geometry: unknown }; Returns: unknown }
      st_locatealong: {
        Args: { geometry: unknown; leftrightoffset?: number; measure: number }
        Returns: unknown
      }
      st_locatebetween: {
        Args: {
          frommeasure: number
          geometry: unknown
          leftrightoffset?: number
          tomeasure: number
        }
        Returns: unknown
      }
      st_locatebetweenelevations: {
        Args: { fromelevation: number; geometry: unknown; toelevation: number }
        Returns: unknown
      }
      st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makebox2d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makeline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makevalid: {
        Args: { geom: unknown; params: string }
        Returns: unknown
      }
      st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_minimumboundingcircle: {
        Args: { inputgeom: unknown; segs_per_quarter?: number }
        Returns: unknown
      }
      st_mlinefromtext: { Args: { "": string }; Returns: unknown }
      st_mpointfromtext: { Args: { "": string }; Returns: unknown }
      st_mpolyfromtext: { Args: { "": string }; Returns: unknown }
      st_multilinestringfromtext: { Args: { "": string }; Returns: unknown }
      st_multipointfromtext: { Args: { "": string }; Returns: unknown }
      st_multipolygonfromtext: { Args: { "": string }; Returns: unknown }
      st_node: { Args: { g: unknown }; Returns: unknown }
      st_normalize: { Args: { geom: unknown }; Returns: unknown }
      st_offsetcurve: {
        Args: { distance: number; line: unknown; params?: string }
        Returns: unknown
      }
      st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_perimeter: {
        Args: { geog: unknown; use_spheroid?: boolean }
        Returns: number
      }
      st_pointfromtext: { Args: { "": string }; Returns: unknown }
      st_pointm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
        }
        Returns: unknown
      }
      st_pointz: {
        Args: {
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_pointzm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_polyfromtext: { Args: { "": string }; Returns: unknown }
      st_polygonfromtext: { Args: { "": string }; Returns: unknown }
      st_project: {
        Args: { azimuth: number; distance: number; geog: unknown }
        Returns: unknown
      }
      st_quantizecoordinates: {
        Args: {
          g: unknown
          prec_m?: number
          prec_x: number
          prec_y?: number
          prec_z?: number
        }
        Returns: unknown
      }
      st_reduceprecision: {
        Args: { geom: unknown; gridsize: number }
        Returns: unknown
      }
      st_relate: { Args: { geom1: unknown; geom2: unknown }; Returns: string }
      st_removerepeatedpoints: {
        Args: { geom: unknown; tolerance?: number }
        Returns: unknown
      }
      st_segmentize: {
        Args: { geog: unknown; max_segment_length: number }
        Returns: unknown
      }
      st_setsrid:
        | { Args: { geog: unknown; srid: number }; Returns: unknown }
        | { Args: { geom: unknown; srid: number }; Returns: unknown }
      st_sharedpaths: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_shortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_simplifypolygonhull: {
        Args: { geom: unknown; is_outer?: boolean; vertex_fraction: number }
        Returns: unknown
      }
      st_split: { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
      st_square: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_squaregrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_srid:
        | { Args: { geog: unknown }; Returns: number }
        | { Args: { geom: unknown }; Returns: number }
      st_subdivide: {
        Args: { geom: unknown; gridsize?: number; maxvertices?: number }
        Returns: unknown[]
      }
      st_swapordinates: {
        Args: { geom: unknown; ords: unknown }
        Returns: unknown
      }
      st_symdifference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_symmetricdifference: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_tileenvelope: {
        Args: {
          bounds?: unknown
          margin?: number
          x: number
          y: number
          zoom: number
        }
        Returns: unknown
      }
      st_touches: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_transform:
        | {
            Args: { from_proj: string; geom: unknown; to_proj: string }
            Returns: unknown
          }
        | {
            Args: { from_proj: string; geom: unknown; to_srid: number }
            Returns: unknown
          }
        | { Args: { geom: unknown; to_proj: string }; Returns: unknown }
      st_triangulatepolygon: { Args: { g1: unknown }; Returns: unknown }
      st_union:
        | { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
        | {
            Args: { geom1: unknown; geom2: unknown; gridsize: number }
            Returns: unknown
          }
      st_voronoilines: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_voronoipolygons: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_within: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_wkbtosql: { Args: { wkb: string }; Returns: unknown }
      st_wkttosql: { Args: { "": string }; Returns: unknown }
      st_wrapx: {
        Args: { geom: unknown; move: number; wrap: number }
        Returns: unknown
      }
      stage_public_arena_import_batch: {
        Args: {
          p_actor_user_id: string
          p_filename: string
          p_items: Json
          p_operation_id: string
          p_reason: string
          p_source: string
        }
        Returns: Json
      }
      store_arena_asaas_credential_recovery: {
        Args: {
          p_account_id: string
          p_arena_id: string
          p_encrypted_payload: string
          p_expires_at: string
          p_wallet_id: string
        }
        Returns: undefined
      }
      store_arena_asaas_subaccount_credentials: {
        Args: {
          p_api_key: string
          p_arena_id: string
          p_asaas_account_id: string
          p_asaas_wallet_id: string
        }
        Returns: Json
      }
      store_arena_asaas_webhook_token_hash: {
        Args: { p_arena_id: string; p_webhook_token_hash: string }
        Returns: Json
      }
      submit_booking_result: {
        Args: { p_booking_id: string; p_reported_by: string; p_sides: Json }
        Returns: string
      }
      try_parse_jsonb: { Args: { p_value: string }; Returns: Json }
      try_parse_timestamptz: { Args: { p_value: string }; Returns: string }
      unlockrows: { Args: { "": string }; Returns: number }
      update_backoffice_booking: {
        Args: {
          p_arena_id: string
          p_athlete_id: string
          p_athlete_name: string
          p_booking_id: string
          p_cobranca_por_participante: boolean
          p_end_time: string
          p_price: number
          p_sport_id: string
          p_start_time: string
        }
        Returns: {
          arena_id: string
          athlete_id: string | null
          athlete_name: string | null
          booking_type: string | null
          cobranca_por_participante: boolean
          court_id: string
          created_at: string
          end_time: string
          id: string
          payment_confirmed_at: string | null
          payment_expires_at: string | null
          plano_mensalista_id: string | null
          price: number | null
          recurrence_id: string | null
          rental_price: number
          sport_id: string | null
          start_time: string
          status: string | null
        }
        SetofOptions: {
          from: "*"
          to: "bookings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_my_team: {
        Args: {
          p_accepts_join_requests: boolean
          p_city_id: number
          p_is_public: boolean
          p_name: string
          p_private_description: string
          p_public_description: string
          p_sport_id: string
          p_status?: string
          p_team_id: string
        }
        Returns: string
      }
      update_open_game_status: {
        Args: { p_open_game_id: string; p_status: string }
        Returns: string
      }
      updategeometrysrid: {
        Args: {
          catalogn_name: string
          column_name: string
          new_srid_in: number
          schema_name: string
          table_name: string
        }
        Returns: string
      }
      withdraw_mensalista_credit_atomic: {
        Args: {
          p_arena_id: string
          p_atleta_id: string
          p_descricao: string
          p_operation_id: string
          p_plano_id?: string
          p_registered_by: string
          p_valor: number
        }
        Returns: Json
      }
    }
    Enums: {
      origem_vinculo_arena: "arena" | "aplicativo"
    }
    CompositeTypes: {
      geometry_dump: {
        path: number[] | null
        geom: unknown
      }
      valid_detail: {
        valid: boolean | null
        reason: string | null
        location: unknown
      }
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      origem_vinculo_arena: ["arena", "aplicativo"],
    },
  },
} as const
