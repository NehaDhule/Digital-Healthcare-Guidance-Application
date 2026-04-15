import axios from 'axios';

const getAuthHeader = () => ({
    Authorization: `Bearer ${localStorage.getItem('token')}`,
});

const adminService = {
    getDashboard: async(params = {}) => (await axios.get('/api/admin/dashboard', { headers: getAuthHeader(), params })).data,
    getUsers: async(params = {}) => (await axios.get('/api/admin/users', { headers: getAuthHeader(), params })).data,
    updateUser: async(id, payload) => (await axios.put(`/api/admin/users/${id}`, payload, { headers: getAuthHeader() })).data,
    setUserStatus: async(id, isActive) => (await axios.patch(`/api/admin/users/${id}/status`, { isActive }, { headers: getAuthHeader() })).data,
    getUserActivity: async(id) => (await axios.get(`/api/admin/users/${id}/activity`, { headers: getAuthHeader() })).data,

    getRecords: async(params = {}) => (await axios.get('/api/admin/records', { headers: getAuthHeader(), params })).data,
    updateRecord: async(id, payload) => (await axios.put(`/api/admin/records/${id}`, payload, { headers: getAuthHeader() })).data,
    deleteRecord: async(id) => (await axios.delete(`/api/admin/records/${id}`, { headers: getAuthHeader() })).data,
    getReports: async(params = {}) => (await axios.get('/api/admin/reports', { headers: getAuthHeader(), params })).data,
    getAnalytics: async(params = {}) => (await axios.get('/api/admin/analytics', { headers: getAuthHeader(), params })).data,

    getNotifications: async(params = {}) => (await axios.get('/api/admin/notifications', { headers: getAuthHeader(), params })).data,
    sendNotification: async(payload) => (await axios.post('/api/admin/notifications', payload, { headers: getAuthHeader() })).data,
    updateNotification: async(id, payload) => (await axios.put(`/api/admin/notifications/${id}`, payload, { headers: getAuthHeader() })).data,
    deleteNotification: async(id) => (await axios.delete(`/api/admin/notifications/${id}`, { headers: getAuthHeader() })).data,

    getFeedback: async(params = {}) => (await axios.get('/api/admin/feedback', { headers: getAuthHeader(), params })).data,
    respondFeedback: async(id, payload) => (await axios.put(`/api/admin/feedback/${id}/respond`, payload, { headers: getAuthHeader() })).data,

    getLoginActivity: async(params = {}) => (await axios.get('/api/admin/security/login-activity', { headers: getAuthHeader(), params })).data,
    getSecurityEvents: async(params = {}) => (await axios.get('/api/admin/security/events', { headers: getAuthHeader(), params })).data,
    getAuditLogs: async(params = {}) => (await axios.get('/api/admin/security/audit-logs', { headers: getAuthHeader(), params })).data,

    getSettings: async() => (await axios.get('/api/admin/settings', { headers: getAuthHeader() })).data,
    saveSettings: async(payload) => (await axios.put('/api/admin/settings', payload, { headers: getAuthHeader() })).data,
};

export default adminService;