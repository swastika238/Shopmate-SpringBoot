import { apiRequest } from './apiClient';

const RAG_BASE = import.meta.env.VITE_RAG_API_URL || '/rag-api';
const ML_BASE = import.meta.env.VITE_ML_API_URL || '/ml-api';

export const aiApi = {
  // --- Python FastAPI RAG Chatbot (shopmate-chatbot :8000) ---
  getRagHealth() {
    return apiRequest('/health', { method: 'GET' }, { baseUrl: RAG_BASE, skipAuth: true });
  },

  askRagChatbot(question, history = []) {
    return apiRequest(
      '/chat',
      {
        method: 'POST',
        body: JSON.stringify({ question, history }),
      },
      { baseUrl: RAG_BASE, skipAuth: true }
    );
  },

  ingestRagDocuments() {
    return apiRequest('/ingest', { method: 'POST' }, { baseUrl: RAG_BASE, skipAuth: true });
  },

  // --- Python ML Recommendation Service (shopmate-ml :8001) ---
  getMlHealth() {
    return apiRequest('/health', { method: 'GET' }, { baseUrl: ML_BASE, skipAuth: true });
  },

  getPopularRecommendations(topN = 8) {
    return apiRequest(
      `/recommendations/popular?top_n=${topN}`,
      { method: 'GET' },
      { baseUrl: ML_BASE, skipAuth: true }
    );
  },

  getSimilarRecommendations(productId, topN = 6) {
    return apiRequest(
      `/recommendations/similar/${encodeURIComponent(productId)}?top_n=${topN}`,
      { method: 'GET' },
      { baseUrl: ML_BASE, skipAuth: true }
    );
  },

  getCollaborativeRecommendations(userId, topN = 8) {
    return apiRequest(
      `/recommendations/collaborative/${encodeURIComponent(userId)}?top_n=${topN}`,
      { method: 'GET' },
      { baseUrl: ML_BASE, skipAuth: true }
    );
  },

  getHybridRecommendations(userId, topN = 8) {
    return apiRequest(
      `/recommendations/hybrid/${encodeURIComponent(userId)}?top_n=${topN}`,
      { method: 'GET' },
      { baseUrl: ML_BASE, skipAuth: true }
    );
  },
};
