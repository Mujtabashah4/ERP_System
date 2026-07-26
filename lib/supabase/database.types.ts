export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      attendance: {
        Row: {
          att_date: string
          check_in: string | null
          check_out: string | null
          created_at: string
          employee_id: string
          id: string
          marked_by: string
          note: string | null
          overtime_hours: number
          status: string
          updated_at: string
        }
        Insert: {
          att_date: string
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          employee_id: string
          id?: string
          marked_by: string
          note?: string | null
          overtime_hours?: number
          status: string
          updated_at?: string
        }
        Update: {
          att_date?: string
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          employee_id?: string
          id?: string
          marked_by?: string
          note?: string | null
          overtime_hours?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          changed_by: string | null
          changed_fields: string[] | null
          created_at: string
          id: number
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          changed_by?: string | null
          changed_fields?: string[] | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          changed_by?: string | null
          changed_fields?: string[] | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_events: {
        Row: {
          booking_id: string
          changed_by: string
          created_at: string
          from_status: string | null
          id: number
          note: string | null
          to_status: string
        }
        Insert: {
          booking_id: string
          changed_by: string
          created_at?: string
          from_status?: string | null
          id?: never
          note?: string | null
          to_status: string
        }
        Update: {
          booking_id?: string
          changed_by?: string
          created_at?: string
          from_status?: string | null
          id?: never
          note?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_events_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_items: {
        Row: {
          booking_id: string
          id: string
          line_total: number
          product_id: string
          quantity: number
          unit_price: number
        }
        Insert: {
          booking_id: string
          id?: string
          line_total?: number
          product_id: string
          quantity?: number
          unit_price: number
        }
        Update: {
          booking_id?: string
          id?: string
          line_total?: number
          product_id?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_items_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "public_products"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          advance_amount: number
          booking_date: string
          booking_no: string
          created_at: string
          created_by: string | null
          customer_id: string
          deleted_at: string | null
          delivered_date: string | null
          expected_delivery: string | null
          id: string
          notes: string | null
          status: string
          subsidy_ref: string | null
          subsidy_scheme: string | null
          total_amount: number
          updated_at: string
        }
        Insert: {
          advance_amount?: number
          booking_date?: string
          booking_no: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          deleted_at?: string | null
          delivered_date?: string | null
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          status?: string
          subsidy_ref?: string | null
          subsidy_scheme?: string | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          advance_amount?: number
          booking_date?: string
          booking_no?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deleted_at?: string | null
          delivered_date?: string | null
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          status?: string
          subsidy_ref?: string | null
          subsidy_scheme?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          city: string | null
          cnic: string | null
          created_at: string
          created_by: string | null
          customer_type: string
          deleted_at: string | null
          district: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          city?: string | null
          cnic?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: string
          deleted_at?: string | null
          district?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          city?: string | null
          cnic?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: string
          deleted_at?: string | null
          district?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          address: string | null
          base_salary: number
          cnic: string | null
          created_at: string
          created_by: string | null
          date_joined: string
          date_left: string | null
          deleted_at: string | null
          department: string | null
          designation: string
          emergency_contact: string | null
          emp_code: string
          employment_status: string
          father_name: string | null
          full_name: string
          id: string
          notes: string | null
          overtime_multiplier: number
          phone: string | null
          photo_url: string | null
          salary_type: string
          standard_daily_hours: number
          standard_monthly_days: number
          updated_at: string
        }
        Insert: {
          address?: string | null
          base_salary: number
          cnic?: string | null
          created_at?: string
          created_by?: string | null
          date_joined: string
          date_left?: string | null
          deleted_at?: string | null
          department?: string | null
          designation: string
          emergency_contact?: string | null
          emp_code: string
          employment_status?: string
          father_name?: string | null
          full_name: string
          id?: string
          notes?: string | null
          overtime_multiplier?: number
          phone?: string | null
          photo_url?: string | null
          salary_type?: string
          standard_daily_hours?: number
          standard_monthly_days?: number
          updated_at?: string
        }
        Update: {
          address?: string | null
          base_salary?: number
          cnic?: string | null
          created_at?: string
          created_by?: string | null
          date_joined?: string
          date_left?: string | null
          deleted_at?: string | null
          department?: string | null
          designation?: string
          emergency_contact?: string | null
          emp_code?: string
          employment_status?: string
          father_name?: string | null
          full_name?: string
          id?: string
          notes?: string | null
          overtime_multiplier?: number
          phone?: string | null
          photo_url?: string | null
          salary_type?: string
          standard_daily_hours?: number
          standard_monthly_days?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employees_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_categories: {
        Row: {
          color: string
          deleted_at: string | null
          icon: string | null
          id: string
          is_system: boolean
          kind: string
          name: string
          name_ur: string | null
          sort_order: number
        }
        Insert: {
          color?: string
          deleted_at?: string | null
          icon?: string | null
          id?: string
          is_system?: boolean
          kind: string
          name: string
          name_ur?: string | null
          sort_order?: number
        }
        Update: {
          color?: string
          deleted_at?: string | null
          icon?: string | null
          id?: string
          is_system?: boolean
          kind?: string
          name?: string
          name_ur?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      ledger_entries: {
        Row: {
          amount: number
          attachment_url: string | null
          category_id: string
          created_at: string
          description: string | null
          entered_by: string
          entry_date: string
          id: string
          is_voided: boolean
          kind: string
          party: string | null
          payment_method: string
          reference_no: string | null
          source: string
          source_id: string | null
          updated_at: string
          void_reason: string | null
          voided_by: string | null
        }
        Insert: {
          amount: number
          attachment_url?: string | null
          category_id: string
          created_at?: string
          description?: string | null
          entered_by: string
          entry_date: string
          id?: string
          is_voided?: boolean
          kind: string
          party?: string | null
          payment_method?: string
          reference_no?: string | null
          source?: string
          source_id?: string | null
          updated_at?: string
          void_reason?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          attachment_url?: string | null
          category_id?: string
          created_at?: string
          description?: string | null
          entered_by?: string
          entry_date?: string
          id?: string
          is_voided?: boolean
          kind?: string
          party?: string | null
          payment_method?: string
          reference_no?: string | null
          source?: string
          source_id?: string | null
          updated_at?: string
          void_reason?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "ledger_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_entered_by_fkey"
            columns: ["entered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_entries_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loan_repayments: {
        Row: {
          amount: number
          created_at: string
          id: string
          loan_id: string
          method: string
          period_month: string | null
          recorded_by: string | null
          remaining_after: number
          salary_run_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          loan_id: string
          method?: string
          period_month?: string | null
          recorded_by?: string | null
          remaining_after?: number
          salary_run_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          loan_id?: string
          method?: string
          period_month?: string | null
          recorded_by?: string | null
          remaining_after?: number
          salary_run_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "loan_repayments_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_repayments_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_repayments_salary_run_id_fkey"
            columns: ["salary_run_id"]
            isOneToOne: false
            referencedRelation: "salary_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      loans: {
        Row: {
          approved_by: string
          created_at: string
          employee_id: string
          id: string
          installment_amount: number
          kind: string
          outstanding: number
          principal: number
          reason: string | null
          start_period: string
          status: string
          updated_at: string
        }
        Insert: {
          approved_by: string
          created_at?: string
          employee_id: string
          id?: string
          installment_amount: number
          kind?: string
          outstanding: number
          principal: number
          reason?: string | null
          start_period: string
          status?: string
          updated_at?: string
        }
        Update: {
          approved_by?: string
          created_at?: string
          employee_id?: string
          id?: string
          installment_amount?: number
          kind?: string
          outstanding?: number
          principal?: number
          reason?: string | null
          start_period?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loans_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loans_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      org_settings: {
        Row: {
          amount_typo_threshold: number
          currency: string
          default_overtime_multiplier: number
          default_standard_days: number
          holidays: Json
          id: number
          invoice_footer: string | null
          min_wage_floor: number
          org_address: string | null
          org_logo_url: string | null
          org_name: string
          org_phone: string | null
          updated_at: string
          updated_by: string | null
          week_start: number
        }
        Insert: {
          amount_typo_threshold?: number
          currency?: string
          default_overtime_multiplier?: number
          default_standard_days?: number
          holidays?: Json
          id?: number
          invoice_footer?: string | null
          min_wage_floor?: number
          org_address?: string | null
          org_logo_url?: string | null
          org_name?: string
          org_phone?: string | null
          updated_at?: string
          updated_by?: string | null
          week_start?: number
        }
        Update: {
          amount_typo_threshold?: number
          currency?: string
          default_overtime_multiplier?: number
          default_standard_days?: number
          holidays?: Json
          id?: number
          invoice_footer?: string | null
          min_wage_floor?: number
          org_address?: string | null
          org_logo_url?: string | null
          org_name?: string
          org_phone?: string | null
          updated_at?: string
          updated_by?: string | null
          week_start?: number
        }
        Relationships: [
          {
            foreignKeyName: "org_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_scans: {
        Row: {
          id: number
          is_internal: boolean
          product_id: string
          scanned_at: string
          user_agent: string | null
        }
        Insert: {
          id?: never
          is_internal?: boolean
          product_id: string
          scanned_at?: string
          user_agent?: string | null
        }
        Update: {
          id?: never
          is_internal?: boolean
          product_id?: string
          scanned_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_scans_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_scans_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "public_products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          images: string[]
          low_stock_threshold: number
          name: string
          name_ur: string | null
          price: number | null
          qr_scan_count: number
          short_description: string | null
          show_price_public: boolean
          sku: string
          specs: Json
          status: string
          stock_qty: number
          subsidy_eligible: boolean
          subsidy_schemes: string[]
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          images?: string[]
          low_stock_threshold?: number
          name: string
          name_ur?: string | null
          price?: number | null
          qr_scan_count?: number
          short_description?: string | null
          show_price_public?: boolean
          sku: string
          specs?: Json
          status?: string
          stock_qty?: number
          subsidy_eligible?: boolean
          subsidy_schemes?: string[]
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          images?: string[]
          low_stock_threshold?: number
          name?: string
          name_ur?: string | null
          price?: number | null
          qr_scan_count?: number
          short_description?: string | null
          show_price_public?: boolean
          sku?: string
          specs?: Json
          status?: string
          stock_qty?: number
          subsidy_eligible?: boolean
          subsidy_schemes?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
          role_version: number
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          id: string
          is_active?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          role_version?: number
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          role_version?: number
          updated_at?: string
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          id: number
          permission: Database["public"]["Enums"]["app_permission"]
          role: Database["public"]["Enums"]["app_role"]
        }
        Insert: {
          id?: never
          permission: Database["public"]["Enums"]["app_permission"]
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          id?: never
          permission?: Database["public"]["Enums"]["app_permission"]
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      salary_adjustments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          kind: string
          label: string
          salary_run_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          label: string
          salary_run_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          label?: string
          salary_run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "salary_adjustments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salary_adjustments_salary_run_id_fkey"
            columns: ["salary_run_id"]
            isOneToOne: false
            referencedRelation: "salary_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      salary_runs: {
        Row: {
          base_salary_snapshot: number
          bonus_total: number
          created_at: string
          created_by: string | null
          days_paid_leave: number
          days_present: number
          days_unpaid: number
          deduction_total: number
          earned_base: number
          employee_id: string
          finalized_at: string | null
          finalized_by: string | null
          id: string
          loan_repayment: number
          net_pay: number
          overtime_amount: number
          overtime_hours: number
          paid_at: string | null
          payment_method: string | null
          period_month: string
          salary_type_snapshot: string
          standard_days_snapshot: number
          status: string
          updated_at: string
          void_reason: string | null
        }
        Insert: {
          base_salary_snapshot: number
          bonus_total?: number
          created_at?: string
          created_by?: string | null
          days_paid_leave: number
          days_present: number
          days_unpaid: number
          deduction_total?: number
          earned_base: number
          employee_id: string
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          loan_repayment?: number
          net_pay: number
          overtime_amount: number
          overtime_hours: number
          paid_at?: string | null
          payment_method?: string | null
          period_month: string
          salary_type_snapshot: string
          standard_days_snapshot: number
          status?: string
          updated_at?: string
          void_reason?: string | null
        }
        Update: {
          base_salary_snapshot?: number
          bonus_total?: number
          created_at?: string
          created_by?: string | null
          days_paid_leave?: number
          days_present?: number
          days_unpaid?: number
          deduction_total?: number
          earned_base?: number
          employee_id?: string
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          loan_repayment?: number
          net_pay?: number
          overtime_amount?: number
          overtime_hours?: number
          paid_at?: string | null
          payment_method?: string | null
          period_month?: string
          salary_type_snapshot?: string
          standard_days_snapshot?: number
          status?: string
          updated_at?: string
          void_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "salary_runs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salary_runs_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salary_runs_finalized_by_fkey"
            columns: ["finalized_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_products: {
        Row: {
          category: string | null
          description: string | null
          id: string | null
          images: string[] | null
          name: string | null
          name_ur: string | null
          price: number | null
          short_description: string | null
          sku: string | null
          specs: Json | null
          subsidy_eligible: boolean | null
          subsidy_schemes: string[] | null
        }
        Insert: {
          category?: string | null
          description?: string | null
          id?: string | null
          images?: string[] | null
          name?: string | null
          name_ur?: string | null
          price?: never
          short_description?: string | null
          sku?: string | null
          specs?: Json | null
          subsidy_eligible?: boolean | null
          subsidy_schemes?: string[] | null
        }
        Update: {
          category?: string | null
          description?: string | null
          id?: string | null
          images?: string[] | null
          name?: string | null
          name_ur?: string | null
          price?: never
          short_description?: string | null
          sku?: string | null
          specs?: Json | null
          subsidy_eligible?: boolean | null
          subsidy_schemes?: string[] | null
        }
        Relationships: []
      }
    }
    Functions: {
      authorize: {
        Args: {
          requested_permission: Database["public"]["Enums"]["app_permission"]
        }
        Returns: boolean
      }
      create_booking: {
        Args: {
          p_advance_amount: number
          p_booking_date: string
          p_customer_id: string
          p_expected_delivery?: string
          p_items: Json
          p_notes?: string
          p_subsidy_ref?: string
          p_subsidy_scheme: string
        }
        Returns: string
      }
      custom_access_token_hook: { Args: { event: Json }; Returns: Json }
      finalize_payroll_month: {
        Args: { p_period_month: string; p_runs: Json }
        Returns: undefined
      }
      get_db_size: { Args: never; Returns: number }
      ledger_category_breakdown: {
        Args: { p_end: string; p_kind?: string; p_start: string }
        Returns: {
          category_color: string
          category_id: string
          category_name: string
          total: number
        }[]
      }
      ledger_daily_trend: {
        Args: { p_end: string; p_start: string }
        Returns: {
          day: string
          expense: number
          income: number
        }[]
      }
      ledger_month_over_month: {
        Args: { p_months?: number }
        Returns: {
          expense: number
          income: number
          month: string
        }[]
      }
      ledger_payment_method_split: {
        Args: { p_end: string; p_start: string }
        Returns: {
          payment_method: string
          total: number
        }[]
      }
      log_product_scan: {
        Args: {
          p_is_internal?: boolean
          p_product_id: string
          p_user_agent?: string
        }
        Returns: undefined
      }
      record_booking_payment: {
        Args: {
          p_amount: number
          p_booking_id: string
          p_method?: string
          p_note?: string
        }
        Returns: undefined
      }
      settle_salary: {
        Args: {
          p_paid_date: string
          p_payment_method: string
          p_salary_run_id: string
        }
        Returns: undefined
      }
      update_booking_status: {
        Args: { p_booking_id: string; p_new_status: string; p_note?: string }
        Returns: undefined
      }
      void_salary_run: {
        Args: { p_reason: string; p_salary_run_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_permission:
        | "employees.read"
        | "employees.write"
        | "employees.delete"
        | "attendance.read"
        | "attendance.write"
        | "payroll.read"
        | "payroll.write"
        | "payroll.finalize"
        | "loans.read"
        | "loans.write"
        | "ledger.read"
        | "ledger.write"
        | "ledger.delete"
        | "products.read"
        | "products.write"
        | "products.delete"
        | "bookings.read"
        | "bookings.write"
        | "bookings.delete"
        | "customers.read"
        | "customers.write"
        | "reports.read"
        | "users.manage"
        | "settings.manage"
        | "audit.read"
      app_role: "super_admin" | "admin" | "moderator"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_permission: [
        "employees.read",
        "employees.write",
        "employees.delete",
        "attendance.read",
        "attendance.write",
        "payroll.read",
        "payroll.write",
        "payroll.finalize",
        "loans.read",
        "loans.write",
        "ledger.read",
        "ledger.write",
        "ledger.delete",
        "products.read",
        "products.write",
        "products.delete",
        "bookings.read",
        "bookings.write",
        "bookings.delete",
        "customers.read",
        "customers.write",
        "reports.read",
        "users.manage",
        "settings.manage",
        "audit.read",
      ],
      app_role: ["super_admin", "admin", "moderator"],
    },
  },
} as const

