export type UserRole = "citizen" | "admin";

export type FeedbackStatus =
  | "new"
  | "under_review"
  | "in_progress"
  | "resolved";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          phone: string | null;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          phone?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          phone?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          icon: string;
          description: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          icon: string;
          description: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          icon?: string;
          description?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      questions: {
        Row: {
          id: string;
          category_id: string;
          text: string;
          is_active: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          category_id: string;
          text: string;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string;
          text?: string;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "questions_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      feedback: {
        Row: {
          id: string;
          user_id: string;
          category_id: string;
          area: string;
          landmark: string | null;
          comment: string | null;
          photo_url: string | null;
          status: FeedbackStatus;
          admin_note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          category_id: string;
          area: string;
          landmark?: string | null;
          comment?: string | null;
          photo_url?: string | null;
          status?: FeedbackStatus;
          admin_note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          category_id?: string;
          area?: string;
          landmark?: string | null;
          comment?: string | null;
          photo_url?: string | null;
          status?: FeedbackStatus;
          admin_note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "feedback_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "feedback_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      feedback_answers: {
        Row: {
          id: string;
          feedback_id: string;
          question_id: string;
          answer: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          feedback_id: string;
          question_id: string;
          answer: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          feedback_id?: string;
          question_id?: string;
          answer?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "feedback_answers_feedback_id_fkey";
            columns: ["feedback_id"];
            isOneToOne: false;
            referencedRelation: "feedback";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "feedback_answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      v_problem_rate_by_category: {
        Row: {
          category_id: string;
          category_name: string;
          category_slug: string;
          total_feedback: number;
          total_answers: number;
          no_count: number;
          yes_count: number;
          problem_rate: number;
        };
        Relationships: [];
      };
      v_problem_rate_by_area: {
        Row: {
          area: string;
          total_feedback: number;
          total_answers: number;
          no_count: number;
          problem_rate: number;
        };
        Relationships: [];
      };
      v_feedback_per_month: {
        Row: {
          month_key: string;
          month_label: string;
          feedback_count: number;
          no_count: number;
          yes_count: number;
          problem_rate: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      get_admin_dashboard_summary: {
        Args: Record<PropertyKey, never>;
        Returns: {
          total_users: number;
          total_feedback: number;
          total_no_responses: number;
          total_yes_responses: number;
          most_problematic_category_name: string | null;
          most_problematic_category_rate: number;
        }[];
      };
      get_problem_rate_by_category: {
        Args: Record<PropertyKey, never>;
        Returns: {
          category_id: string;
          category_name: string;
          category_slug: string;
          total_feedback: number;
          total_answers: number;
          no_count: number;
          yes_count: number;
          problem_rate: number;
        }[];
      };
      get_problem_rate_by_area: {
        Args: Record<PropertyKey, never>;
        Returns: {
          area: string;
          total_feedback: number;
          total_answers: number;
          no_count: number;
          problem_rate: number;
        }[];
      };
      get_feedback_per_month: {
        Args: {
          months_back?: number;
        };
        Returns: {
          month_key: string;
          month_label: string;
          feedback_count: number;
          no_count: number;
          yes_count: number;
          problem_rate: number;
        }[];
      };
      get_frequent_problems_by_area: {
        Args: {
          limit_count?: number;
        };
        Returns: {
          area: string;
          category_name: string;
          question_id: string;
          question_text: string;
          no_count: number;
          total_answers: number;
          problem_rate: number;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
