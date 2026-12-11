// Domain-specific types for the OGMJ Brands database schema

// Lead Management Types
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'unqualified' | 'converted' | 'lost'
export type LeadTemperature = 'hot' | 'warm' | 'cold'

// Appointment Types
export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no_show' | 'rescheduled'

// Task Types
export type TaskStatus = 'todo' | 'in_progress' | 'completed' | 'cancelled'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

// Email Sequence Types
export type SequenceStatus = 'draft' | 'active' | 'paused' | 'archived'

// Product Types
export type ProductType = 'physical' | 'digital' | 'service' | 'subscription' | 'course'
export type ProductStatus = 'draft' | 'active' | 'out_of_stock' | 'archived'

// Discount Code Types
export type DiscountType = 'percentage' | 'fixed' | 'free_shipping' | 'buy_x_get_y'
export type DiscountAppliesTo = 'all' | 'specific_products' | 'specific_categories'

// Messaging Types
export type MessageType = 'text' | 'image' | 'file' | 'system' | 'mention'

// Workspace Types
export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer'

// UI Component State Types
export interface Lead {
  id: string
  business_id: string
  contact_id: string | null
  first_name?: string | null
  last_name?: string | null
  email?: string | null
  phone?: string | null
  company?: string | null
  source?: string | null
  status: LeadStatus
  temperature: LeadTemperature
  lead_score: number
  created_at: string
  updated_at: string
  contact?: {
    id: string
    first_name?: string
    last_name?: string
    email?: string
    phone?: string
    company_name?: string
  } | null
}

export interface Task {
  id: string
  business_id: string
  title: string
  description?: string | null
  status: TaskStatus
  priority: TaskPriority
  assigned_to?: string | null
  due_date?: string | null
  completed_at?: string | null
  tags?: string[] | null
  metadata?: Record<string, unknown> | null
  project_id?: string | null
  client_id?: string | null
  estimated_hours?: number | null
  actual_hours?: number | null
  created_at: string
  updated_at: string
}

export interface Appointment {
  id: string
  business_id: string
  contact_id: string
  status: AppointmentStatus
  title: string
  description?: string
  start_time: string
  end_time: string
  location?: string
  created_at: string
  updated_at: string
}

export interface EmailSequence {
  id: string
  business_id: string
  name: string
  description?: string
  status: SequenceStatus
  total_enrolled?: number
  total_completed?: number
  total_unsubscribed?: number
  created_at: string
  updated_at: string
}

export interface EmailSequenceStep {
  id: string
  business_id: string
  sequence_id: string
  position: number
  name?: string | null
  subject: string
  html_body: string
  text_body?: string | null
  preview_text?: string | null
  delay_days?: number | null
  delay_hours?: number | null
  send_time?: string | null
  stats?: Record<string, unknown> | null
  variables?: Record<string, unknown> | null
  created_at: string | null
  updated_at: string | null
}

export interface Product {
  id: string
  business_id: string
  name: string
  description?: string
  type: ProductType
  status: ProductStatus
  price: number
  currency: string
  stock_quantity?: number
  track_stock?: boolean
  is_unlimited?: boolean
  created_at: string
  updated_at: string
}

export interface DiscountCode {
  id: string
  business_id: string
  code: string
  name?: string | null
  description?: string | null
  type: DiscountType
  value: number
  minimum_order?: number | null
  maximum_discount?: number | null
  currency: string
  applies_to: DiscountAppliesTo
  applies_to_ids?: string[]
  usage_limit?: number | null
  usage_limit_per_customer?: number | null
  times_used: number
  is_active: boolean
  starts_at: string
  expires_at?: string | null
  metadata?: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

export interface Message {
  id: string
  business_id: string
  conversation_id: string
  sender_id: string
  type: MessageType
  content: string
  created_at: string
}

export interface Conversation {
  id: string
  business_id: string
  title: string | null
  created_at: string
  updated_at: string
}

export type ConversationParticipantRole = 'member' | 'admin'

export interface ConversationParticipant {
  conversation_id: string
  user_id: string
  business_id: string
  role: ConversationParticipantRole
  last_read_at: string | null
  unread_count: number
  is_muted: boolean
  joined_at: string
}

// Feature Flag Type
export interface FeatureFlag {
  id: string
  name: string
  enabled: boolean
  plan: string
}


