import { apiRequest } from './apiClient';

export const shopmateApi = {
  // --- Auth Service (/api/auth) ---
  register(payload) {
    return apiRequest(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      { skipAuth: true }
    );
  },

  login(payload) {
    return apiRequest(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      { skipAuth: true }
    );
  },

  refresh(refreshToken) {
    return apiRequest(
      '/api/auth/refresh',
      { method: 'POST', body: JSON.stringify({ refreshToken }) },
      { skipAuth: true }
    );
  },

  getMe() {
    return apiRequest('/api/auth/me', { method: 'GET' });
  },

  // --- Product & Category Service (/api/products, /api/categories) ---
  getCategories() {
    return apiRequest('/api/categories', { method: 'GET' });
  },

  createCategory(payload) {
    return apiRequest('/api/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getProducts() {
    return apiRequest('/api/products', { method: 'GET' });
  },

  getProductById(id) {
    return apiRequest(`/api/products/${id}`, { method: 'GET' });
  },

  searchProducts(searchRequest) {
    return apiRequest('/api/products/search', {
      method: 'POST',
      body: JSON.stringify(searchRequest),
    });
  },

  createProduct(payload) {
    return apiRequest('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProduct(id, payload) {
    return apiRequest(`/api/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteProduct(id) {
    return apiRequest(`/api/products/${id}`, { method: 'DELETE' });
  },

  // --- Order Service (/api/orders) ---
  placeOrder(items) {
    // Matches PlaceOrderRequest(List<OrderItemRequest(productId, quantity)>)
    return apiRequest('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        items: items.map((item) => ({
          productId: Number(item.productId),
          quantity: Number(item.quantity),
        })),
      }),
    });
  },

  getMyOrders() {
    return apiRequest('/api/orders', { method: 'GET' });
  },

  getOrderById(id) {
    return apiRequest(`/api/orders/${id}`, { method: 'GET' });
  },

  cancelOrder(id) {
    return apiRequest(`/api/orders/${id}/cancel`, { method: 'PUT' });
  },

  // --- Payment Service (/api/payments) ---
  payOrder({ orderId, method, simulateFailure = false }) {
    // Matches PaymentRequest(orderId, method: CARD|KHALTI|ESEWA|BANK_TRANSFER, simulateFailure)
    return apiRequest('/api/payments', {
      method: 'POST',
      body: JSON.stringify({
        orderId: Number(orderId),
        method,
        simulateFailure: Boolean(simulateFailure),
      }),
    });
  },

  getMyPayments() {
    return apiRequest('/api/payments', { method: 'GET' });
  },

  getPaymentById(id) {
    return apiRequest(`/api/payments/${id}`, { method: 'GET' });
  },

  getPaymentsForOrder(orderId) {
    return apiRequest(`/api/payments/order/${orderId}`, { method: 'GET' });
  },

  // --- Notification Service (/api/notifications) ---
  getMyNotifications() {
    return apiRequest('/api/notifications', { method: 'GET' });
  },

  getNotificationById(id) {
    return apiRequest(`/api/notifications/${id}`, { method: 'GET' });
  },

  getNotificationsForOrder(orderId) {
    return apiRequest(`/api/notifications/order/${orderId}`, { method: 'GET' });
  },

  // --- Spring Boot Chatbot Service (/api/chatbot) ---
  askStoreChatbot(message) {
    return apiRequest('/api/chatbot/ask', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },

  getStoreChatbotHealth() {
    return apiRequest('/api/chatbot/health', { method: 'GET' });
  },
};
