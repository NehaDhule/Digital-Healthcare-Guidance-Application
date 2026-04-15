/**
 * Authentication API Service
 * Handles all authentication-related API calls
 */

import axios from 'axios';

const API_BASE_URL = '/api/auth';

const normalizeUser = (user) => {
    if (!user) return null;
    return {
        ...user,
        id: user.id || user._id || null,
    };
};

const authService = {
    // Register new user
    register: async(name, email, password, confirmPassword, age, gender) => {
        try {
            const response = await axios.post(`${API_BASE_URL}/register`, {
                name,
                email,
                password,
                confirmPassword,
                age: age ? Number(age) : undefined,
                gender,
            });
            if (response.data.token) {
                localStorage.setItem('token', response.data.token);
                localStorage.setItem('user', JSON.stringify(normalizeUser(response.data.user)));
            }
            return {
                ...response.data,
                user: normalizeUser(response.data.user),
            };
        } catch (error) {
            throw (error.response && error.response.data) || error;
        }
    },

    // Login user
    login: async(email, password) => {
        try {
            const response = await axios.post(`${API_BASE_URL}/login`, {
                email,
                password,
            });
            if (response.data.token) {
                localStorage.setItem('token', response.data.token);
                localStorage.setItem('user', JSON.stringify(normalizeUser(response.data.user)));
            }
            return {
                ...response.data,
                user: normalizeUser(response.data.user),
            };
        } catch (error) {
            throw (error.response && error.response.data) || error;
        }
    },

    // Continue with Google
    googleLogin: async(idToken) => {
        try {
            const response = await axios.post(`${API_BASE_URL}/google`, {
                idToken,
            });
            if (response.data.token) {
                localStorage.setItem('token', response.data.token);
                localStorage.setItem('user', JSON.stringify(normalizeUser(response.data.user)));
            }
            return {
                ...response.data,
                user: normalizeUser(response.data.user),
            };
        } catch (error) {
            throw (error.response && error.response.data) || error;
        }
    },

    // Get current user
    getCurrentUser: async() => {
        try {
            const response = await axios.get(`${API_BASE_URL}/me`, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('token')}`,
                },
            });
            return {
                ...response.data,
                user: normalizeUser(response.data.user),
            };
        } catch (error) {
            throw (error.response && error.response.data) || error;
        }
    },

    // Update user profile
    updateProfile: async(data) => {
        try {
            const response = await axios.put(`${API_BASE_URL}/profile`, data, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('token')}`,
                },
            });
            const normalizedUser = normalizeUser(response.data.user);
            localStorage.setItem('user', JSON.stringify(normalizedUser));
            return {
                ...response.data,
                user: normalizedUser,
            };
        } catch (error) {
            throw (error.response && error.response.data) || error;
        }
    },

    updateAccountEmail: async(newEmail) => {
        try {
            const response = await axios.put(`${API_BASE_URL}/account/email`, {
                newEmail,
            }, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('token')}`,
                },
            });
            const normalizedUser = normalizeUser(response.data.user);
            if (normalizedUser) {
                localStorage.setItem('user', JSON.stringify(normalizedUser));
            }
            return {
                ...response.data,
                user: normalizedUser,
            };
        } catch (error) {
            throw (error.response && error.response.data) || error;
        }
    },

    updateAccountPassword: async(currentPassword, newPassword, confirmNewPassword) => {
        try {
            const response = await axios.put(`${API_BASE_URL}/account/password`, {
                currentPassword,
                newPassword,
                confirmNewPassword,
            }, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('token')}`,
                },
            });
            return response.data;
        } catch (error) {
            throw (error.response && error.response.data) || error;
        }
    },

    // Logout user
    logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
    },

    // Check if user is authenticated
    isAuthenticated: () => {
        return !!localStorage.getItem('token');
    },

    // Get stored user info
    getUser: () => {
        const user = localStorage.getItem('user');
        return user ? normalizeUser(JSON.parse(user)) : null;
    },
};

export default authService;