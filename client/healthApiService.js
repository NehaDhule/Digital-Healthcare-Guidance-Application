/**
 * Combined Health API Service
 * Handles all health-related and smart endpoints
 */

import axios from 'axios';

const API_BASE_URL = '/api/health';

const getAuthHeader = () => ({
    Authorization: `Bearer ${localStorage.getItem('token')}`,
});

const healthApiService = {
    // Health Data Endpoints
    addHealthData: async(healthData) => {
        try {
            const response = await axios.post(`${API_BASE_URL}/data`, healthData, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getUserHealthData: async() => {
        try {
            const response = await axios.get(`${API_BASE_URL}/data`, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getLatestHealthData: async() => {
        try {
            const response = await axios.get(`${API_BASE_URL}/latest`, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getHealthGuidance: async() => {
        try {
            const response = await axios.get(`${API_BASE_URL}/guidance`, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getLatestWeeklyReport: async(params = {}) => {
        try {
            const response = await axios.get(`${API_BASE_URL}/weekly-report/latest`, {
                headers: getAuthHeader(),
                params,
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getWeeklyReportHistory: async(params = {}) => {
        try {
            const response = await axios.get(`${API_BASE_URL}/weekly-report/history`, {
                headers: getAuthHeader(),
                params,
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getWeeklyReportById: async(id) => {
        try {
            const response = await axios.get(`${API_BASE_URL}/weekly-report/${id}`, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    generateWeeklyReport: async(payload = {}) => {
        try {
            const response = await axios.post(`${API_BASE_URL}/weekly-report/generate`, payload, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    deleteHealthData: async(id) => {
        try {
            const response = await axios.delete(`${API_BASE_URL}/data/${id}`, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    // Smart Health Endpoints
    analyzeSymptoms: async(payload) => {
        try {
            const response = await axios.post('/api/symptoms/analyze', payload, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    evaluateRisk: async(payload) => {
        try {
            const response = await axios.post('/api/risk/evaluate', payload, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    addUserMedication: async(payload) => {
        try {
            const response = await axios.post('/api/user/medications', payload, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getUserMedications: async() => {
        try {
            const response = await axios.get('/api/user/medications', {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    // Fitness & Activity Tracking
    getFitnessDashboard: async() => {
        try {
            const response = await axios.get('/api/fitness/dashboard', {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    proxyGoogleFitRequest: async(payload) => {
        try {
            const response = await axios.post(`${API_BASE_URL}/google-fit/proxy`, payload, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    // Verify Health Data Storage
    verifyHealthDataStorage: async() => {
        try {
            const response = await axios.get('/api/health/verify-storage', {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    // Medicine Search Endpoints
    searchMedicine: async(medicineName) => {
        try {
            const response = await axios.get(`/api/medicine/${encodeURIComponent(medicineName)}`);
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    saveMedicine: async(medicineData) => {
        try {
            const response = await axios.post('/api/medicine/save', medicineData, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getSavedMedicinesHistory: async() => {
        try {
            const response = await axios.get('/api/medicine/history/all', {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    deleteSavedMedicine: async(medicineId) => {
        try {
            const response = await axios.delete(`/api/medicine/${medicineId}`, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    saveMedicineSearch: async(searchData) => {
        try {
            const response = await axios.post('/api/medicine/search-history', searchData, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getMedicineSearchHistory: async() => {
        try {
            const response = await axios.get('/api/medicine/search-history/all', {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    saveSymptomAnalysis: async(analysisData) => {
        try {
            const response = await axios.post('/api/symptoms/analysis-history', analysisData, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getSymptomAnalysisHistory: async() => {
        try {
            const response = await axios.get('/api/symptoms/analysis-history/all', {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    deleteSymptomAnalysis: async(id) => {
        try {
            const response = await axios.delete(`/api/symptoms/analysis-history/${id}`, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getMyNotifications: async(params = {}) => {
        try {
            const response = await axios.get('/api/notifications/my', {
                headers: getAuthHeader(),
                params,
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    markNotificationRead: async(notificationId) => {
        try {
            const response = await axios.post(`/api/notifications/${notificationId}/read`, {}, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    markAllNotificationsRead: async() => {
        try {
            const response = await axios.post('/api/notifications/read-all', {}, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    submitFeedback: async(payload) => {
        try {
            const response = await axios.post('/api/feedback', payload, {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },

    getMyFeedback: async() => {
        try {
            const response = await axios.get('/api/feedback/mine', {
                headers: getAuthHeader(),
            });
            return response.data;
        } catch (error) {
            throw error.response ? error.response.data || error : error;
        }
    },
};

export default healthApiService;