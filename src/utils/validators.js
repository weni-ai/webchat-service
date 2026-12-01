/**
 * Validation utility functions
 */

import { ALLOWED_UTM_SOURCES } from './constants.js';

/**
 * Validates service configuration
 * @param {Object} config
 * @throws {Error}
 */
export function validateConfig(config) {
  if (!config) {
    throw new Error('Configuration is required');
  }

  if (!config.socketUrl || typeof config.socketUrl !== 'string') {
    throw new Error('socketUrl is required and must be a string');
  }

  if (!config.channelUuid || typeof config.channelUuid !== 'string') {
    throw new Error('channelUuid is required and must be a string');
  }

  if (
    config.connectOn &&
    !['mount', 'manual', 'demand'].includes(config.connectOn)
  ) {
    throw new Error('connectOn must be "mount", "manual" or "demand"');
  }

  if (config.storage && !['local', 'session'].includes(config.storage)) {
    throw new Error('storage must be "local" or "session"');
  }

  if (
    config.maxReconnectAttempts &&
    typeof config.maxReconnectAttempts !== 'number'
  ) {
    throw new Error('maxReconnectAttempts must be a number');
  }

  if (config.pingInterval && typeof config.pingInterval !== 'number') {
    throw new Error('pingInterval must be a number');
  }

  validateBackInStockOptions(config.backInStock);
  validateStorefrontEventsOptions(config.storefrontEvents);
}

function validateBackInStockOptions(backInStock) {
  if (backInStock == null) return;

  if (typeof backInStock !== 'object') {
    throw new Error('backInStock must be an object');
  }

  ['timeoutMs', 'retryBaseDelayMs'].forEach((key) => {
    const value = backInStock[key];
    if (value == null) return;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new Error(`${key} must be a finite number >= 0`);
    }
  });

  if (backInStock.maxRetries != null) {
    const { maxRetries } = backInStock;
    if (
      typeof maxRetries !== 'number' ||
      !Number.isInteger(maxRetries) ||
      maxRetries < 0
    ) {
      throw new Error('maxRetries must be an integer >= 0');
    }
  }

  if (
    backInStock.subscribePath != null &&
    (typeof backInStock.subscribePath !== 'string' ||
      backInStock.subscribePath.trim() === '')
  ) {
    throw new Error('subscribePath must be a non-empty string');
  }
}

function validateStorefrontEventsOptions(storefrontEvents) {
  if (storefrontEvents == null) return;

  if (typeof storefrontEvents !== 'object') {
    throw new Error('storefrontEvents must be an object');
  }

  const { eventsPath, timeoutMs, maxRetries, retryBaseDelayMs } =
    storefrontEvents;

  if (
    eventsPath != null &&
    (typeof eventsPath !== 'string' || eventsPath.trim() === '')
  ) {
    throw new Error('storefrontEvents.eventsPath must be a non-empty string');
  }

  if (timeoutMs != null && (!Number.isInteger(timeoutMs) || timeoutMs < 1)) {
    throw new Error('storefrontEvents.timeoutMs must be an integer >= 1');
  }

  // The contract caps retries at one: losing an event is accepted, keeping
  // the shopper's page busy with measurement is not.
  if (
    maxRetries != null &&
    (!Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > 1)
  ) {
    throw new Error('storefrontEvents.maxRetries must be 0 or 1');
  }

  if (
    retryBaseDelayMs != null &&
    (typeof retryBaseDelayMs !== 'number' ||
      !Number.isFinite(retryBaseDelayMs) ||
      retryBaseDelayMs < 0)
  ) {
    throw new Error(
      'storefrontEvents.retryBaseDelayMs must be a finite number >= 0',
    );
  }
}

/**
 * Validates message object
 * @param {Object} message
 * @returns {boolean}
 */
export function validateMessage(message) {
  if (!message || typeof message !== 'object') {
    return false;
  }

  if (!message.type || typeof message.type !== 'string') {
    return false;
  }

  return true;
}

/**
 * Validates URL
 * @param {string} url
 * @returns {boolean}
 */
export function validateUrl(url) {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates WebSocket URL
 * @param {string} url
 * @returns {boolean}
 */
export function validateWebSocketUrl(url) {
  if (!url || typeof url !== 'string') {
    return false;
  }

  return url.startsWith('ws://') || url.startsWith('wss://');
}

/**
 * Validates UUID
 * @param {string} uuid
 * @returns {boolean}
 */
export function validateUUID(uuid) {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

/**
 * Validates email
 * @param {string} email
 * @returns {boolean}
 */
export function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validates phone number (basic)
 * @param {string} phone
 * @returns {boolean}
 */
export function validatePhone(phone) {
  const phoneRegex = /^\+?[\d\s\-()]+$/;
  return phoneRegex.test(phone);
}

/**
 * Sanitizes text input
 * @param {string} text
 * @returns {string}
 */
export function sanitizeText(text) {
  if (typeof text !== 'string') {
    return '';
  }

  return text
    .trim()
    .replace(/[<>]/g, '') // Remove < and >
    .substring(0, 5000); // Limit length
}

/**
 * Validates file type
 * @param {string} mimeType
 * @param {Array<string>} allowedTypes
 * @returns {boolean}
 */
export function validateFileType(mimeType, allowedTypes) {
  if (!mimeType || !Array.isArray(allowedTypes)) {
    return false;
  }

  return allowedTypes.includes(mimeType);
}

/**
 * Validates starters product data before sending a get_pdp_starters request.
 * @param {Object} productData
 * @throws {Error} If productData is falsy, or account/linkText are missing or empty.
 */
export function validateStartersData(productData) {
  if (!productData) {
    throw new Error('Product data is required');
  }

  if (!productData.account || typeof productData.account !== 'string') {
    throw new Error('account is required and must be a non-empty string');
  }

  if (!productData.linkText || typeof productData.linkText !== 'string') {
    throw new Error('linkText is required and must be a non-empty string');
  }
}

/**
 * Validates UTM payload before sending send_utm through WebSocket.
 *
 * @param {Object} data
 * @returns {{ vtex_account: string, order_form_id: string, utm_source: string }}
 * @throws {Error}
 */
export function normalizeSendUtmData(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('UTM data is required');
  }

  const { vtex_account, order_form_id, utm_source } = data;

  if (!vtex_account || typeof vtex_account !== 'string') {
    throw new Error('vtex_account is required');
  }

  if (!order_form_id || typeof order_form_id !== 'string') {
    throw new Error('order_form_id is required');
  }

  if (!utm_source || typeof utm_source !== 'string') {
    throw new Error('utm_source is required');
  }

  if (!ALLOWED_UTM_SOURCES.includes(utm_source)) {
    throw new Error(
      `utm_source must be one of: ${ALLOWED_UTM_SOURCES.join(', ')}`,
    );
  }

  return { vtex_account, order_form_id, utm_source };
}

function productImage(item) {
  if (typeof item?.image !== 'string') return undefined;
  const image = item.image.trim();
  return image || undefined;
}

/**
 * Normalizes add-to-cart items from the batch `items` shape or the legacy
 * single-item `{ id, seller, quantity? }` shape.
 * A non-empty `image` is kept so the order thumbnail can use it.
 *
 * @param {Object} props
 * @returns {Array<{ id: string, seller: string, quantity?: number, image?: string }>}
 * @throws {Error}
 */
export function normalizeAddToCartItems(props) {
  if (!props || typeof props !== 'object') {
    throw new Error('Add to cart data is required');
  }

  const { items, seller, id, quantity } = props;

  if (Array.isArray(items)) {
    if (!items.length) {
      throw new Error('items must not be empty');
    }

    return items.map((item, index) => {
      if (!item || typeof item !== 'object') {
        throw new Error(`items[${index}] is invalid`);
      }

      if (!item.id || typeof item.id !== 'string') {
        throw new Error(`items[${index}].id is required`);
      }

      if (!item.seller || typeof item.seller !== 'string') {
        throw new Error(`items[${index}].seller is required`);
      }

      const normalized = { id: item.id, seller: item.seller };
      const image = productImage(item);
      if (image) normalized.image = image;

      if (item.quantity !== undefined) {
        if (
          typeof item.quantity !== 'number' ||
          !Number.isFinite(item.quantity) ||
          item.quantity < 1
        ) {
          throw new Error(`items[${index}].quantity must be a positive number`);
        }
        normalized.quantity = item.quantity;
      }

      return normalized;
    });
  }

  if (!seller || typeof seller !== 'string') {
    throw new Error('seller is required');
  }

  if (!id || typeof id !== 'string') {
    throw new Error('id is required');
  }

  const item = { id, seller };
  const image = productImage(props);
  if (image) item.image = image;

  if (quantity !== undefined) {
    if (
      typeof quantity !== 'number' ||
      !Number.isFinite(quantity) ||
      quantity < 1
    ) {
      throw new Error('quantity must be a positive number');
    }
    item.quantity = quantity;
  }

  return [item];
}

/**
 * Validates file size
 * @param {number} size
 * @param {number} maxSize
 * @returns {boolean}
 */
export function validateFileSize(size, maxSize) {
  if (typeof size !== 'number' || typeof maxSize !== 'number') {
    return false;
  }

  return size > 0 && size <= maxSize;
}
