/**
 * Service configuration options
 */
export interface ServiceConfig {
  // Required
  socketUrl: string
  channelUuid: string
 
  // Connection
  host?: string
  mode?: 'preview' | 'live'
  connectOn?: 'mount' | 'manual' | 'demand'
  storage?: 'local' | 'session'
  callbackUrl?: string
  autoReconnect?: boolean
  maxReconnectAttempts?: number
  reconnectInterval?: number
  pingInterval?: number
 
  // Session
  sessionId?: string
  sessionToken?: string
  clientId?: string
 
  // Messages
  initPayload?: string
  messageDelay?: number | ((message: Message) => number)
  typingDelay?: number
  customMessageDelay?: (text: string) => number
 
  // Cache
  autoClearCache?: boolean
  cacheTimeout?: number
  contactTimeout?: number
  
  // Advanced
  customData?: Record<string, any>
  params?: Record<string, any>

  // Back in stock. Every field is optional.
  backInStock?: {
    subscribePath?: string
    timeoutMs?: number
    maxRetries?: number
    retryBaseDelayMs?: number
  }

  // Storefront events. Every field is optional.
  storefrontEvents?: StorefrontEventsOptions

  // NEW: Professional logging system
  logLevel?: 'debug' | 'info' | 'warn' | 'error'
  logEnabled?: boolean
  
  // NEW: Page tracking manager
  enablePageTracking?: boolean
}

/**
 * Message types
 */
export type MessageType =
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'file'
  | 'location'
  | 'interactive'
  | 'conversation_status'

/**
 * Streaming component types supported in Shopping Assistant responses
 */
export type ComponentType = 'quick_replies' | 'list_message' | 'cta_message'

/**
 * Live streaming lifecycle phase on incoming streamed messages.
 * Omitted on history and persisted messages so consumers render the final state directly.
 */
export type StreamPhase = 'streaming_text' | 'awaiting_components' | 'completed'

/**
 * Ephemeral early component hint active while a response is streaming.
 * Cleared on stream completion or disconnect and never persisted to browser storage.
 */
export interface ComponentHint {
  componentType: ComponentType
  labels?: string[]
  count?: number
  itemCount?: number
}

/**
 * Individual option inside a list message
 */
export interface ListMessageItem {
  uuid: string
  title: string
  description?: string
}

/**
 * Interactive list message payload
 */
export interface ListMessage {
  button_text: string
  list_items: ListMessageItem[]
  /** Known item count surfaced to the shopper; omitted when unknown */
  item_count?: number
}

/**
 * Call-to-action link button payload
 */
export interface CtaMessage {
  display_text: string
  /** Complete absolute http(s) URL */
  url: string
}

/**
 * Message structure
 */
export interface Message {
  // Core fields
  id?: string
  ID?: string // Uppercase for history compatibility
  type: MessageType
  text?: string
  /** Semantic category for conversation_status rows (e.g. success, info); host-defined */
  statusType?: string

  // Media fields
  media?: string // Base64 or URL for sending or receiving
  caption?: string // Media caption
  
  // Metadata
  timestamp?: number
  direction?: 'incoming' | 'outgoing' | 'in' | 'out'
  sender?: 'response' | 'client'
  status?: 'pending' | 'sent' | 'delivered' | 'read' | 'streaming' | 'error'
  /** Live streaming phase; omitted on history/persisted messages */
  streamPhase?: StreamPhase
  /** Ephemeral component hints active while streaming; cleared on stream_end or disconnect */
  componentHints?: ComponentHint[]

  // Interactive elements
  quick_replies?: Array<string | QuickReply>
  list_message?: ListMessage
  cta_message?: CtaMessage
  header?: string
  footer?: string
  product_list?: {
    text?: string
    buttonText?: string
    sections?: unknown[]
  }
  product_carousel?: {
    text?: string
    product_items?: unknown[]
  }

  
  // Additional data
  metadata?: Record<string, any>
  /**
   * Structured data the integrator attached to the message at send time.
   * Present only when the socket delivers `custom_data` as a JSON object.
   * The inner keys are owned by the integrator and are passed through
   * exactly as received (no camelCase conversion). Unrelated to
   * `ServiceConfig.customData`.
   */
  customData?: Record<string, unknown>
  persisted?: boolean
  /** True when the outgoing text came from a conversation-starter click */
  from_conversation_starter?: boolean
}

/**
 * Quick reply button
 */
export interface QuickReply {
  type: 'text' | 'location' | 'email' | 'phone'
  title: string
  payload?: string
}

/**
 * Chat state
 */
export interface ChatState {
  messages: Message[]
  session: SessionData
  connection: ConnectionState
  context: string
  isTyping: boolean
  thinkingText: string | null
  error?: Error | null
}

/**
 * Session data
 */
export interface SessionData {
  id: string
  createdAt: number
  lastActivity: number
  metadata?: Record<string, any>
}

/**
 * Connection state
 */
export interface ConnectionState {
  status: 'connecting' | 'connected' | 'disconnected' | 'error' | 'reconnecting'
  reconnectAttempts?: number
  reconnectDelayMs?: number
  nextAttemptAt?: number
  lastError?: string
}

/**
 * WebSocket message payload
 */
export interface WebSocketMessage {
  type: string
  message?: any
  context?: string
  from?: string
  session_type?: string
  callback?: string
  token?: string
  trigger?: string
}

/**
 * Socket event sent before the first answer delta of a stream.
 * Shown as thinking text; not stored as a chat message.
 */
export interface StreamRationaleMessage {
  type: 'stream_rationale'
  id: string
  content: string
  index?: number
}

/**
 * Socket event sent early during streaming to reserve skeleton placeholders.
 * Never carries a CTA URL.
 */
export interface StreamComponentHintMessage {
  type: 'stream_component_hint'
  id: string
  component_type: ComponentType
  labels?: string[]
  count?: number
  item_count?: number
}

/**
 * Socket event delivering one complete component during a live stream.
 */
export interface StreamComponentMessage {
  type: 'stream_component'
  id: string
  component_type: ComponentType
  quick_replies?: Array<string | QuickReply>
  list_message?: ListMessage
  cta_message?: CtaMessage
}

/**
 * Socket event signaling text streaming has ended while components are still pending.
 */
export interface StreamTextEndMessage {
  type: 'stream_text_end'
  id: string
  content: string
}

/**
 * Socket event finalizing a stream with authoritative text and optional components.
 */
export interface StreamEndMessage {
  type: 'stream_end'
  id: string
  content: string
  quick_replies?: Array<string | QuickReply>
  list_message?: ListMessage
  cta_message?: CtaMessage
}

/**
 * Product data for PDP conversation starters request
 */
export interface StartersData {
  account: string
  linkText: string
  productPath?: string
  productName?: string
  description?: string
  brand?: string
  attributes?: Record<string, string>
}

/**
 * History request options
 */
export interface HistoryOptions {
  limit?: number
  page?: number
  before?: number
  after?: number
}

/**
 * File upload data
 */
export interface FileUploadData {
  type: MessageType
  base64: string
  filename?: string
  size?: number
  mimeType?: string
}

/**
 * Audio recording options
 */
export interface AudioRecordingOptions {
  maxDuration?: number
  mimeType?: string
  audioBitsPerSecond?: number
}

/**
 * NEW: Error types (structured error handling)
 */
export type ErrorType = 'network' | 'validation' | 'permission' | 'storage' | 'server' | 'websocket' | 'unknown'

/**
 * WebSocket error types
 */
export type WebSocketErrorType = 'forbidden' | 'warning' | 'error' | 'connection_closed' | 'duplicate_session'

/**
 * NEW: Error entry (structured error tracking)
 */
export interface ErrorEntry {
  id: string
  error: Error
  type: ErrorType
  context: Record<string, any>
  timestamp: number
  stack?: string | null
}

/**
 * NEW: WebSocket error action (structured error handling)
 */
export interface WebSocketErrorAction {
  type: string | null
  canReconnect: boolean
  delay: number
  showModal: boolean
  message: string
}

/**
 * NEW: Logger configuration (professional logging)
 */
export interface LoggerConfig {
  level?: 'debug' | 'info' | 'warn' | 'error'
  prefix?: string
  enabled?: boolean
  timestamp?: boolean
  colors?: boolean
  transports?: string[]
}

/**
 * NEW: Retry strategy configuration (exponential backoff)
 */
export interface RetryStrategyConfig {
  baseDelay?: number
  maxDelay?: number
  factor?: number
  jitter?: boolean
  maxJitter?: number
}

/**
 * NEW: Metadata configuration (centralized metadata manager)
 */
export interface MetadataConfig {
  linkTarget?: string
  userInput?: string
  pageChangeCallbacks?: PageChangeCallback[]
  domHighlight?: DOMHighlightConfig | null
  pageEventCallbacks?: any[]
}

/**
 * Page change callback
 */
export interface PageChangeCallback {
  url: string
  callbackIntent?: string
  intent?: string
  regex?: boolean
  errorIntent?: string | null
  enabled?: boolean
}

/**
 * NEW: DOM highlight configuration (DOM interaction manager)
 */
export interface DOMHighlightConfig {
  selector: string
  style?: Record<string, string>
  class?: string
  scroll?: boolean
}

/**
 * NEW: Analytics event (analytics manager)
 */
export interface AnalyticsEvent {
  id: string
  name: string
  data: Record<string, any>
  timestamp: number
  sessionTime: number
}

/**
 * NEW: Analytics metrics (analytics manager)
 */
export interface AnalyticsMetrics {
  messagesSent: number
  messagesReceived: number
  attachmentsSent: number
  recordingsSent: number
  connectionAttempts: number
  connectionFailures: number
  sessionStartTime: number
  totalUptime: number
  averageSessionDuration?: number
  successRate?: number
}

/**
 * Params configuration
 */
export interface ParamsConfig {
  storage?: 'local' | 'session'
  [key: string]: any
}

/**
 * Retry information
 */
export interface RetryInfo {
  attempts: number
  nextDelay: number
  maxAttempts: number
}

/**
 * File configuration
 */
export interface FileConfig {
  allowedTypes: string[]
  maxFileSize: number
  acceptAttribute: string
}

export interface AddToCartItem {
  id: string
  seller: string
  quantity?: number
  /** Product image URL copied onto the order message thumbnail */
  image?: string
}

export interface AddProductToCartProps {
  VTEXAccountName: string
  orderFormId: string
  /** Preferred batch shape */
  items?: AddToCartItem[]
  /** @deprecated Prefer `items`. Legacy single-item API. */
  seller?: string
  /** @deprecated Prefer `items`. Legacy single-item API. */
  id?: string
  /** @deprecated Prefer `items`. Legacy single-item API. */
  quantity?: number
}

export interface CartUpdatedItem {
  id: string
  quantity?: number
}

export type UtmSource =
  | 'cx_shopping_assistant_conv_starter'
  | 'cx_shopping_assistant'
  | 'cx_shopping_assistant_cart'

export interface SendUtmData {
  vtex_account: string
  order_form_id: string
  utm_source: UtmSource
}

/**
 * Main service class
 */
export type BackInStockErrorCode =
  | 'VALIDATION'
  | 'HTTP'
  | 'TIMEOUT'
  | 'NETWORK'

export class BackInStockError extends Error {
  code: BackInStockErrorCode
  skuId: string
  status?: number
  attempt?: number
  fields?: {
    name?: 'required'
    phone?: 'invalid'
    skuId?: 'required'
  }
}

export type VisitMode = 'with_shopping_assistant' | 'without_shopping_assistant'

export type OfferFormat = 'bubble' | 'pill'

export type StorefrontEventName =
  | 'back_in_stock_offer_shown'
  | 'back_in_stock_panel_opened'

export interface TrackStorefrontEventInput {
  name: StorefrontEventName
  attributes: {
    visitMode: VisitMode
    offerFormat: OfferFormat
  }
}

export type StorefrontEventErrorCode =
  | 'VALIDATION'
  | 'HTTP'
  | 'NETWORK'
  | 'TIMEOUT'

/** Payload of `storefrontEvent:error`. `status` is set only for `HTTP`. */
export interface StorefrontEventErrorPayload {
  code: StorefrontEventErrorCode
  eventName: string
  status?: number
  attempt: number
}

export interface StorefrontEventsOptions {
  /** Same-origin path of the events route. Default `/_v/private/storefront-events`. */
  eventsPath?: string
  /** Default 5000. */
  timeoutMs?: number
  /** 0 or 1. Default 1. */
  maxRetries?: number
  /** Default 500. */
  retryBaseDelayMs?: number
}

export default class WeniWebchatService {
  constructor(config: ServiceConfig)

  // Lifecycle
  init(): Promise<void>
  connect(): Promise<void>
  disconnect(): void
  destroy(): void

  // Messages
  sendMessage(text: string, options?: any): Promise<void>
  addConversationStatus(
    text: string,
    statusType: string,
    options?: any
  ): Message
  addProductToCart(
    props: AddProductToCartProps,
    timeoutMs?: number
  ): Promise<{ items: CartUpdatedItem[] }>
  sendUtm(
    data: SendUtmData,
    timeoutMs?: number
  ): Promise<{ utm_source: UtmSource }>
  sendAttachment(file: File): Promise<void>
  sendAudio(audioData: any): Promise<void>

  // History
  getHistory(options?: any): Promise<Message[]>

  // Starters
  getStarters(productData: StartersData): void
  clearStarters(): void

  // Back in stock
  evaluateBackInStockOffer(input: {
    product?: unknown
    selectedSkuId?: string
  }): { isUnavailable: boolean; skuId: string; seller: string }
  validateBackInStockContact(input: {
    name?: string
    phone?: string
  }): {
    isValid: boolean
    errors: { name?: 'required'; phone?: 'invalid' }
  }
  subscribeBackInStock(input: {
    name?: string
    phone?: string
    skuId?: string
    seller?: string | null
    salesChannel?: string | null
    storeLocales?: string[]
    language?: string
    /** Measurement only. An invalid value is omitted, never refused. */
    visitMode?: VisitMode
    /** Measurement only. An invalid value is omitted, never refused. */
    offerFormat?: OfferFormat
  }): Promise<{ accepted: boolean }>

  // Storefront events
  /**
   * Returns immediately and never throws. A dropped event is reported only
   * through `storefrontEvent:error`.
   */
  trackStorefrontEvent(input: TrackStorefrontEventInput): void

  // Context
  setContext(context: string): void
  getContext(): string

  // State
  getState(): ChatState
  /**
   * Shows rationale text on the thinking indicator and emits `thinking:text:changed`.
   * Throws when `text` is not a non-empty string.
   */
  setThinkingText(text: string): void
  getMessages(): Message[]
  getSessionId(): string | null
  getConnectionStatus(): string
  isConnected(): boolean
  isModeVisible(): boolean

  // Session
  clearSession(): void

  // Audio recording
  startRecording(): Promise<void>
  stopRecording(): Promise<void>
  cancelRecording(): void

  // Retry strategy
  getRetryInfo(): RetryInfo
  resetRetryStrategy(): void
  reconnectNow(): Promise<void>

  // File configuration
  getAllowedFileTypes(): string[]
  getFileConfig(): FileConfig

  // Events
  on(
    event: 'storefrontEvent:error',
    callback: (payload: StorefrontEventErrorPayload) => void
  ): this
  on(event: string, callback: (...args: any[]) => void): this
  off(
    event: 'storefrontEvent:error',
    callback: (payload: StorefrontEventErrorPayload) => void
  ): this
  off(event: string, callback: (...args: any[]) => void): this
  emit(event: string, ...args: any[]): boolean

  // Static methods
  static isAudioRecordingSupported(): boolean
  
  // Static constants
  static ALLOWED_FILE_TYPES: string[]
  static MESSAGE_TYPES: Record<string, MessageType>
  static MESSAGE_KINDS: { RATIONALE: 'rationale'; FINAL_RESPONSE: 'final_response' }
  static MESSAGE_STATUS: Record<string, string>
  static COMPONENT_TYPES: {
    QUICK_REPLIES: 'quick_replies'
    LIST_MESSAGE: 'list_message'
    CTA_MESSAGE: 'cta_message'
  }
  static STREAM_PHASES: {
    STREAMING_TEXT: 'streaming_text'
    AWAITING_COMPONENTS: 'awaiting_components'
    COMPLETED: 'completed'
  }
  static MESSAGE_DIRECTIONS: Record<string, string>
  static CONNECTION_STATUS: Record<string, string>
  static STORAGE_TYPES: Record<string, string>
  static ERROR_TYPES: Record<string, string>
  static QUICK_REPLY_TYPES: Record<string, string>
  static SERVICE_EVENTS: Record<string, string>
  static DEFAULTS: any
}

// Named exports for constants
export const ALLOWED_FILE_TYPES: string[]
export const MESSAGE_TYPES: Record<string, MessageType>
export const MESSAGE_KINDS: { RATIONALE: 'rationale'; FINAL_RESPONSE: 'final_response' }
export const MESSAGE_STATUS: Record<string, string>
export const COMPONENT_TYPES: {
  QUICK_REPLIES: 'quick_replies'
  LIST_MESSAGE: 'list_message'
  CTA_MESSAGE: 'cta_message'
}
export const STREAM_PHASES: {
  STREAMING_TEXT: 'streaming_text'
  AWAITING_COMPONENTS: 'awaiting_components'
  COMPLETED: 'completed'
}
export const MESSAGE_DIRECTIONS: Record<string, string>
export const CONNECTION_STATUS: Record<string, string>
export const STORAGE_TYPES: Record<string, string>
export const ERROR_TYPES: Record<string, string>
export const QUICK_REPLY_TYPES: Record<string, string>
export const SERVICE_EVENTS: Record<string, string>
export const DEFAULTS: any
