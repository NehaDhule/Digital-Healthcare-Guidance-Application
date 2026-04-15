/**
 * Digital Health Guidance Platform - Combined Backend Server
 * All models, controllers, routes, services, and middleware in one file
 */

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Disable mongoose operation buffering so DB outages fail fast instead of timing out after 10s.
mongoose.set('bufferCommands', false);

// ENV SETUP 
const __filename = fileURLToPath(
    import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const geminiModel = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

// Initialize separate Gemini AI for Chatbot (if separate key is provided)
const chatbotGenAI = process.env.CHATBOT_GEMINI_API_KEY ?
    new GoogleGenerativeAI(process.env.CHATBOT_GEMINI_API_KEY) :
    genAI;
const chatbotGeminiModel = chatbotGenAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

// DATABASE CONNECTION
const connectDB = async() => {
    try {
        const conn = await mongoose.connect(process.env.MONGODB_URI);
        console.log(`✅ MongoDB connected: ${conn.connection.host}`);
        return conn;
    } catch (error) {
        console.error(`⚠️  Error connecting to MongoDB: ${error.message}`);
        console.log('📝 Running in mock mode - database features limited');
        return null;
    }
};

// MONGOOSE MODELS

// --- User Model ---
const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please provide a name'],
        trim: true,
    },
    email: {
        type: String,
        required: [true, 'Please provide an email'],
        unique: true,
        lowercase: true,
        match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email'],
    },
    password: {
        type: String,
        required: function() {
            return this.authProvider !== 'google';
        },
        minlength: 6,
        select: false,
    },
    authProvider: {
        type: String,
        enum: ['local', 'google'],
        default: 'local',
    },
    googleId: {
        type: String,
        unique: true,
        sparse: true,
        trim: true,
    },
    avatar: {
        type: String,
        trim: true,
    },
    age: {
        type: Number,
        min: 0,
        max: 150,
    },
    gender: {
        type: String,
        enum: ['Male', 'Female', 'Other', 'Prefer not to say'],
    },
    phone: { type: String, trim: true },
    dateOfBirth: { type: String, trim: true },
    bloodGroup: {
        type: String,
        enum: ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
    },
    height: { type: Number, min: 0 },
    weight: { type: Number, min: 0 },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },
    country: { type: String, trim: true, default: 'India' },
    allergies: { type: String, trim: true },
    chronicConditions: { type: String, trim: true },
    currentMedications: { type: String, trim: true },
    role: {
        type: String,
        enum: ['user', 'admin', 'super_admin'],
        default: 'user',
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    lastLoginAt: {
        type: Date,
    },
    lastLoginIp: {
        type: String,
        trim: true,
    },
    profileCompleted: { type: Boolean, default: false },
    createdAt: {
        type: Date,
        default: Date.now,
    },
}, { timestamps: true });

userSchema.pre('save', async function(next) {
    if (!this.password || !this.isModified('password')) return next();
    try {
        const salt = await bcryptjs.genSalt(10);
        this.password = await bcryptjs.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

userSchema.methods.matchPassword = async function(enteredPassword) {
    if (!this.password) return false;
    return await bcryptjs.compare(enteredPassword, this.password);
};

const User = mongoose.model('User', userSchema);

// --- HealthData Model ---
const healthDataSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    steps: { type: Number, min: 0 },
    calories: { type: Number, min: 0 },
    weight: { type: Number, min: 0 },
    height: { type: Number, min: 0 },
    bloodPressure: {
        systolic: { type: Number, min: 0 },
        diastolic: { type: Number, min: 0 },
    },
    heartRate: { type: Number, min: 0, max: 300 },
    sleepHours: { type: Number, min: 0, max: 24 },
    exerciseMinutes: { type: Number, min: 0 },
    waterIntake: { type: Number, min: 0 },
    bodyTemperature: { type: Number, min: 35, max: 115 },
    temperatureUnit: { type: String, enum: ['C', 'F'], default: 'C' },
    bloodOxygenLevel: { type: Number, min: 0, max: 100 },
    respiratoryRate: { type: Number, min: 0, max: 100 },
    stressLevel: { type: Number, min: 0, max: 100 },
    symptoms: [{
        name: String,
        severity: { type: String, enum: ['mild', 'moderate', 'severe'] },
    }, ],
    notes: String,
    recordedAt: { type: Date, default: Date.now },
}, { timestamps: true });

const HealthData = mongoose.model('HealthData', healthDataSchema);

// --- LatestHealthData Model (Unified Latest Record) ---
const latestHealthDataSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true,
    },
    steps: { type: Number, min: 0 },
    calories: { type: Number, min: 0 },
    weight: { type: Number, min: 0 },
    height: { type: Number, min: 0 },
    bloodPressure: {
        systolic: { type: Number, min: 0 },
        diastolic: { type: Number, min: 0 },
    },
    heartRate: { type: Number, min: 0, max: 300 },
    sleepHours: { type: Number, min: 0, max: 24 },
    exerciseMinutes: { type: Number, min: 0 },
    waterIntake: { type: Number, min: 0 },
    bodyTemperature: { type: Number, min: 35, max: 115 },
    temperatureUnit: { type: String, enum: ['C', 'F'], default: 'C' },
    bloodOxygenLevel: { type: Number, min: 0, max: 100 },
    respiratoryRate: { type: Number, min: 0, max: 100 },
    stressLevel: { type: Number, min: 0, max: 100 },
    symptoms: [{
        name: String,
        severity: { type: String, enum: ['mild', 'moderate', 'severe'] },
    }, ],
    notes: String,
    updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

const LatestHealthData = mongoose.model('LatestHealthData', latestHealthDataSchema);

// --- Medication Model ---
const medicationSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    uses: { type: [String], default: [] },
    sideEffects: { type: [String], default: [] },
    dosage: { type: String, default: '' },
    warnings: { type: [String], default: [] },
    contraindications: { type: [String], default: [] },
    interactions: { type: [String], default: [] },
    doctorSuggestion: { type: String, default: '' },
}, { timestamps: true });

const Medication = mongoose.model('Medication', medicationSchema);

// --- Symptom Model ---
const symptomSchema = new mongoose.Schema({
    symptomName: { type: String, required: true, trim: true },
    commonConditions: { type: [String], default: [] },
    suggestedMedicines: { type: [String], default: [] },
    severityLevel: { type: String, enum: ['mild', 'moderate', 'severe'], default: 'mild' },
    emergencyFlag: { type: Boolean, default: false },
}, { timestamps: true });

const Symptom = mongoose.model('Symptom', symptomSchema);

// --- UserMedication Model ---
const userMedicationSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    medicineName: { type: String, required: true, trim: true },
    startDate: { type: Date, default: Date.now },
    dosageSchedule: { type: String, default: '' },
    sideEffectsExperienced: { type: [String], default: [] },
}, { timestamps: true });

const UserMedication = mongoose.model('UserMedication', userMedicationSchema);

// --- SavedMedicineHistory Model ---
const savedMedicineHistorySchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    medicineId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Medication',
    },
    medicineName: { type: String, required: true, trim: true },
    brandNames: { type: [String], default: [] },
    uses: { type: [String], default: [] },
    sideEffects: { type: [String], default: [] },
    dosage: { type: String, default: '' },
    warnings: { type: [String], default: [] },
    contraindications: { type: [String], default: [] },
    dosageSchedule: { type: String, default: '' },
    notes: { type: String, default: '' },
    savedAt: { type: Date, default: Date.now },
}, { timestamps: true });

const SavedMedicineHistory = mongoose.model('SavedMedicineHistory', savedMedicineHistorySchema);

// --- MediSearch Model (Search History) ---
const mediSearchSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    medicineName: { type: String, required: true, trim: true },
    searchQuery: { type: String, default: '' },
    medication: {
        name: { type: String, default: '' },
        brandNames: { type: [String], default: [] },
        uses: { type: [String], default: [] },
        dosage: { type: String, default: '' },
        sideEffects: { type: [String], default: [] },
        warnings: { type: [String], default: [] },
        contraindications: { type: [String], default: [] },
        interactions: { type: [String], default: [] },
        doctorSuggestion: { type: String, default: '' },
    },
    searchedAt: { type: Date, default: Date.now },
}, { timestamps: true });

const MediSearch = mongoose.model('MediSearch', mediSearchSchema);

// --- SymptomAnalysis Model ---
const symptomAnalysisSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    symptoms: { type: [String], required: true },
    age: { type: Number, default: null },
    existingConditions: { type: [String], default: [] },
    analysis: {
        riskLevel: { type: String, default: '' },
        severity: { type: Number, default: 0 },
        emergencyFlag: { type: Boolean, default: false },
        recommendations: { type: [String], default: [] },
        suggestedDoctor: { type: String, default: '' },
    },
    analyzedAt: { type: Date, default: Date.now },
}, { timestamps: true });

const SymptomAnalysis = mongoose.model('SymptomAnalysis', symptomAnalysisSchema);

// --- ChatHistory Model ---
const chatHistorySchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    chatSessionId: {
        type: String,
        required: true,
        // Composite unique index: userId + chatSessionId
    },
    title: {
        type: String,
        default: 'Untitled Chat',
        trim: true,
    },
    messages: [{
        role: {
            type: String,
            enum: ['user', 'assistant'],
            required: true,
        },
        content: {
            type: String,
            required: true,
        },
        timestamp: {
            type: Date,
            default: Date.now,
        },
    }],
    category: {
        type: String,
        enum: ['General', 'Nutrition', 'Fitness', 'Mental Health', 'Disease Info', 'Medication', 'Other'],
        default: 'General',
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    },
}, { timestamps: true });

// Create composite index for userId + chatSessionId
chatHistorySchema.index({ userId: 1, chatSessionId: 1 }, { unique: true });

const ChatHistory = mongoose.model('ChatHistory', chatHistorySchema);

// --- Doctor Model ---
const doctorSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please provide doctor name'],
        trim: true,
    },
    specialization: {
        type: String,
        required: [true, 'Please provide specialization'],
        trim: true,
    },
    qualifications: {
        type: String,
        trim: true,
    },
    experience: {
        type: Number,
        min: 0,
        default: 0,
    },
    registrationNumber: {
        type: String,
        unique: true,
        sparse: true,
        trim: true,
    },
    phone: {
        type: String,
        trim: true,
    },
    email: {
        type: String,
        lowercase: true,
        trim: true,
    },
    location: {
        type: String,
        required: [true, 'Please provide location'],
        trim: true,
    },
    city: {
        type: String,
        required: [true, 'Please provide city'],
        trim: true,
    },
    state: {
        type: String,
        trim: true,
    },
    address: {
        type: String,
        trim: true,
    },
    clinicName: {
        type: String,
        trim: true,
    },
    rating: {
        type: Number,
        min: 0,
        max: 5,
        default: 4.5,
    },
    reviewCount: {
        type: Number,
        min: 0,
        default: 0,
    },
    availabilityDays: {
        type: [String],
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    },
    consultationFee: {
        type: Number,
        min: 0,
        default: 500,
    },
    bio: {
        type: String,
        trim: true,
    },
    profileImage: {
        type: String,
        trim: true,
    },
    isAvailable: {
        type: Boolean,
        default: true,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
}, { timestamps: true });

doctorSchema.index({ specialization: 1, city: 1 });
doctorSchema.index({ name: 'text', specialization: 'text', city: 'text' });

const Doctor = mongoose.model('Doctor', doctorSchema);

// --- Admin Notification Model ---
const adminNotificationSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    targetType: { type: String, enum: ['all', 'users', 'specific', 'active', 'highRisk'], default: 'all' },
    targetUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['draft', 'sent'], default: 'sent' },
    meta: {
        route: { type: String, trim: true, default: '' },
        reportId: { type: String, trim: true, default: '' },
        weekLabel: { type: String, trim: true, default: '' },
    },
}, { timestamps: true });

const AdminNotification = mongoose.model('AdminNotification', adminNotificationSchema);

const userNotificationReadSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    notificationId: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminNotification', required: true },
    readAt: { type: Date, default: Date.now },
}, { timestamps: true });

userNotificationReadSchema.index({ userId: 1, notificationId: 1 }, { unique: true });

const UserNotificationRead = mongoose.model('UserNotificationRead', userNotificationReadSchema);

const weeklyReportSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    weekStart: { type: Date, required: true },
    weekEnd: { type: Date, required: true },
    weekLabel: { type: String, default: '' },
    weeklyScore: { type: Number, min: 0, max: 100, default: 0 },
    riskLevel: { type: String, enum: ['Low', 'Moderate', 'High'], default: 'Moderate' },
    summary: { type: mongoose.Schema.Types.Mixed, default: {} },
    dailyTimeline: { type: [mongoose.Schema.Types.Mixed], default: [] },
    aiInsights: {
        summary: { type: String, default: '' },
        wins: { type: [String], default: [] },
        concerns: { type: [String], default: [] },
        recommendations: { type: [String], default: [] },
        nextWeekGoals: { type: [String], default: [] },
    },
    sourceRecordsCount: { type: Number, default: 0 },
    generatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

weeklyReportSchema.index({ userId: 1, weekStart: 1 }, { unique: true });

const WeeklyReport = mongoose.model('WeeklyReport', weeklyReportSchema);

// --- Feedback & Complaint Model ---
const feedbackComplaintSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['feedback', 'complaint'], default: 'feedback' },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    status: { type: String, enum: ['open', 'in_progress', 'resolved', 'closed'], default: 'open' },
    adminResponse: { type: String, trim: true, default: '' },
    respondedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    respondedAt: { type: Date },
}, { timestamps: true });

const FeedbackComplaint = mongoose.model('FeedbackComplaint', feedbackComplaintSchema);

// --- Login Activity Model ---
const loginActivitySchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    email: { type: String, trim: true, lowercase: true },
    success: { type: Boolean, required: true },
    authProvider: { type: String, enum: ['local', 'google', 'unknown'], default: 'unknown' },
    ipAddress: { type: String, trim: true, default: '' },
    userAgent: { type: String, trim: true, default: '' },
    reason: { type: String, trim: true, default: '' },
}, { timestamps: true });

const LoginActivity = mongoose.model('LoginActivity', loginActivitySchema);

// --- Security Event Model ---
const securityEventSchema = new mongoose.Schema({
    eventType: { type: String, required: true, trim: true },
    severity: { type: String, enum: ['low', 'medium', 'high'], default: 'low' },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    email: { type: String, trim: true, lowercase: true },
    ipAddress: { type: String, trim: true, default: '' },
    details: { type: String, trim: true, default: '' },
}, { timestamps: true });

const SecurityEvent = mongoose.model('SecurityEvent', securityEventSchema);

// --- Admin Audit Log Model ---
const adminAuditLogSchema = new mongoose.Schema({
    adminUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, trim: true },
    targetType: { type: String, trim: true, default: '' },
    targetId: { type: String, trim: true, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

const AdminAuditLog = mongoose.model('AdminAuditLog', adminAuditLogSchema);

// --- Admin Settings Model ---
const adminSettingSchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true, trim: true },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

const AdminSetting = mongoose.model('AdminSetting', adminSettingSchema);

// ─── AUTH MIDDLEWARE ─────────────────────────────────────────────────────────────
const authMiddleware = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization || '';
        const token = authHeader.split(' ')[1];
        if (!token) {
            return res.status(401).json({ message: 'No token provided' });
        }
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.userId = decoded.userId;
        next();
    } catch (error) {
        return res.status(401).json({ message: 'Invalid or expired token' });
    }
};

const requireAdmin = async(req, res, next) => {
    try {
        const user = await User.findById(req.userId).select('role isActive');
        if (!user || !user.isActive) {
            return res.status(403).json({ message: 'Account is inactive or unavailable' });
        }
        if (!['admin', 'super_admin'].includes(user.role)) {
            return res.status(403).json({ message: 'Admin access required' });
        }
        req.adminRole = user.role;
        next();
    } catch (error) {
        return res.status(500).json({ message: 'Unable to validate admin access', error: error.message });
    }
};

const requireSuperAdmin = (req, res, next) => {
    if (req.adminRole !== 'super_admin') {
        return res.status(403).json({ message: 'Super Admin access required' });
    }
    next();
};

// ─── HELPERS / DISCLAIMERS ──────────────────────────────────────────────────────
const buildDisclaimer = () =>
    'This platform provides general health guidance only and does not offer medical diagnosis.';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const resolveRoleByEmail = (email) => {
    const normalized = String(email || '').trim().toLowerCase();
    const superAdminEmail = String(process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
    const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    if (superAdminEmail && normalized === superAdminEmail) return 'super_admin';
    if (adminEmail && normalized === adminEmail) return 'admin';
    return 'user';
};

const generateToken = (userId) => {
    return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

const getRequestIp = (req) => {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length) {
        return forwarded.split(',')[0].trim();
    }
    return (req.socket && req.socket.remoteAddress) || '';
};

const recordLoginActivity = async({ userId, email, success, authProvider = 'unknown', req, reason = '' }) => {
    try {
        await LoginActivity.create({
            userId: userId || undefined,
            email: email || undefined,
            success,
            authProvider,
            ipAddress: getRequestIp(req),
            userAgent: req.headers['user-agent'] || '',
            reason,
        });
    } catch (error) {
        console.error('Failed to record login activity:', error.message);
    }
};

const recordSecurityEvent = async({ eventType, severity = 'low', userId, email, req, details = '' }) => {
    try {
        await SecurityEvent.create({
            eventType,
            severity,
            userId: userId || undefined,
            email: email || undefined,
            ipAddress: getRequestIp(req),
            details,
        });
    } catch (error) {
        console.error('Failed to record security event:', error.message);
    }
};

const recordAdminAudit = async({ adminUserId, action, targetType = '', targetId = '', metadata = {} }) => {
    try {
        await AdminAuditLog.create({ adminUserId, action, targetType, targetId, metadata });
    } catch (error) {
        console.error('Failed to record admin audit:', error.message);
    }
};

const isDatabaseConnected = () => mongoose.connection.readyState === 1;

const requireDatabase = (res) => {
    if (isDatabaseConnected()) return true;
    res.status(503).json({
        message: 'Database is currently unavailable. Please verify MongoDB connection and try again.',
    });
    return false;
};

// --- Update Latest Health Data (merge new values with existing) ---
const updateLatestHealthData = async(userId, newData) => {
    if (!isDatabaseConnected()) return null;

    try {
        // Extract only non-null/non-undefined values from newData
        const updateFields = {};
        [
            'steps', 'calories', 'weight', 'height', 'bloodPressure',
            'heartRate', 'sleepHours', 'exerciseMinutes', 'waterIntake', 'symptoms', 'notes',
            'bodyTemperature', 'temperatureUnit', 'bloodOxygenLevel', 'respiratoryRate', 'stressLevel'
        ].forEach((field) => {
            if (newData[field] !== null && newData[field] !== undefined) {
                updateFields[field] = newData[field];
            }
        });

        // Add timestamp of last update
        updateFields.updatedAt = new Date();

        // Upsert: Update if exists, create if doesn't
        const latestData = await LatestHealthData.findOneAndUpdate({ userId },
            updateFields, { new: true, upsert: true, runValidators: true }
        );

        return latestData;
    } catch (error) {
        console.error(`Error updating latest health data for user ${userId}:`, error.message);
        return null;
    }
};

// ─── RISK ENGINE ────────────────────────────────────────────────────────────────
const evaluateRisk = ({ bmi, age, sleepHours, calories }) => {
    let score = 0;
    const factors = [];

    if (typeof bmi === 'number') {
        if (bmi < 18.5 || bmi >= 30) {
            score += 2;
            factors.push('BMI outside a typical healthy range');
        } else if (bmi >= 25) {
            score += 1;
            factors.push('BMI slightly elevated');
        }
    }

    if (typeof age === 'number') {
        if (age >= 60) {
            score += 2;
            factors.push('Age-related risk factor');
        } else if (age >= 40) {
            score += 1;
            factors.push('Moderate age-related risk');
        }
    }

    if (typeof sleepHours === 'number') {
        if (sleepHours < 6 || sleepHours > 9) {
            score += 1;
            factors.push('Sleep duration outside recommended range');
        }
    }

    if (typeof calories === 'number') {
        if (calories < 1400 || calories > 3500) {
            score += 1;
            factors.push('Calorie intake outside typical daily range');
        }
    }

    let riskLevel = 'Low';
    if (score >= 4) {
        riskLevel = 'High';
    } else if (score >= 2) {
        riskLevel = 'Moderate';
    }

    return { riskLevel, score, factors };
};

// ─── HEALTH GUIDANCE HELPERS ────────────────────────────────────────────────────
const generateSleepGuidance = (sleepHours) => {
    if (!sleepHours) return null;
    if (sleepHours < 6) {
        return {
            status: 'attention',
            message: 'You may not be getting enough sleep',
            tips: [
                'Try to maintain a consistent sleep schedule',
                'Aim for 7-9 hours of sleep per night',
                'Create a relaxing bedtime routine',
                'Avoid screens 30 minutes before sleep',
            ],
        };
    } else if (sleepHours <= 9) {
        return {
            status: 'good',
            message: 'Your sleep duration looks healthy',
            tips: ['Keep maintaining this excellent sleep routine'],
        };
    } else {
        return {
            status: 'caution',
            message: 'You might be sleeping more than recommended',
            tips: [
                'Excessive sleep can sometimes indicate underlying issues',
                'Consult a healthcare provider if this is unusual for you',
            ],
        };
    }
};

const generateExerciseGuidance = (exerciseMinutes) => {
    if (!exerciseMinutes) return null;
    if (exerciseMinutes < 150) {
        return {
            status: 'attention',
            message: 'Consider increasing your physical activity',
            tips: [
                'Aim for at least 150 minutes of moderate activity per week',
                'Start with 30 minutes of brisk walking, 5 days a week',
                'Find activities you enjoy to make exercise sustainable',
                'Consult a healthcare provider before starting a new exercise regimen',
            ],
        };
    } else if (exerciseMinutes <= 300) {
        return {
            status: 'good',
            message: 'Great job maintaining regular physical activity',
            tips: ['Keep up this excellent exercise routine'],
        };
    } else {
        return {
            status: 'good',
            message: 'You are very active',
            tips: ['Ensure you are getting adequate rest and recovery'],
        };
    }
};

const generateHydrationGuidance = (waterIntake) => {
    if (!waterIntake) return null;
    if (waterIntake < 2) {
        return {
            status: 'attention',
            message: 'You may not be drinking enough water',
            tips: [
                'Aim for at least 8-10 glasses (2-3 liters) of water daily',
                'Drink water consistently throughout the day',
                'More water needed if exercising or in hot weather',
            ],
        };
    } else if (waterIntake <= 3.5) {
        return {
            status: 'good',
            message: 'Your water intake appears adequate',
            tips: ['Continue drinking water consistently'],
        };
    } else {
        return {
            status: 'good',
            message: 'You are well hydrated',
            tips: ['Maintain this healthy hydration level'],
        };
    }
};

const generateWeightGuidance = (weight, height) => {
    if (!weight || !height) return null;
    const heightInMeters = height / 100;
    const bmi = weight / (heightInMeters * heightInMeters);

    if (bmi < 18.5) {
        return {
            status: 'caution',
            bmi: bmi.toFixed(1),
            message: 'Your BMI suggests you may be underweight',
            tips: ['Consult a healthcare provider about nutrition', 'Ensure balanced diet with adequate calories'],
        };
    } else if (bmi < 25) {
        return {
            status: 'good',
            bmi: bmi.toFixed(1),
            message: 'Your weight appears to be in a healthy range',
            tips: ['Maintain a balanced diet and regular exercise'],
        };
    } else if (bmi < 30) {
        return {
            status: 'caution',
            bmi: bmi.toFixed(1),
            message: 'Your BMI suggests overweight',
            tips: [
                'Consider consulting a healthcare provider',
                'Increase physical activity gradually',
                'Focus on balanced nutrition',
            ],
        };
    } else {
        return {
            status: 'attention',
            bmi: bmi.toFixed(1),
            message: 'Your BMI suggests obesity',
            tips: ['Strongly recommend consulting a healthcare provider', 'Consider professional guidance for weight management'],
        };
    }
};

const generateVitalsGuidance = (healthData) => {
    const guidance = {};

    if (healthData.heartRate) {
        if (healthData.heartRate < 60) {
            guidance.heartRate = { value: healthData.heartRate, status: 'good', message: 'Resting heart rate is excellent' };
        } else if (healthData.heartRate <= 100) {
            guidance.heartRate = { value: healthData.heartRate, status: 'good', message: 'Resting heart rate is normal' };
        } else {
            guidance.heartRate = { value: healthData.heartRate, status: 'caution', message: 'Resting heart rate is elevated, consider relaxation techniques' };
        }
    }

    if (healthData.bloodPressure && healthData.bloodPressure.systolic && healthData.bloodPressure.diastolic) {
        const sys = healthData.bloodPressure.systolic;
        const dia = healthData.bloodPressure.diastolic;
        if (sys < 120 && dia < 80) {
            guidance.bloodPressure = { value: `${sys}/${dia}`, status: 'good', message: 'Blood pressure is normal' };
        } else if (sys < 130 && dia < 80) {
            guidance.bloodPressure = {
                value: `${sys}/${dia}`,
                status: 'caution',
                message: 'Blood pressure is elevated',
                tips: ['Monitor regularly', 'Reduce salt intake', 'Increase physical activity'],
            };
        } else {
            guidance.bloodPressure = { value: `${sys}/${dia}`, status: 'attention', message: 'Blood pressure is high, consult a healthcare provider' };
        }
    }

    return Object.keys(guidance).length > 0 ? guidance : null;
};

const generateSymptomGuidance = (symptoms) => {
    if (!symptoms || symptoms.length === 0) return null;
    return {
        status: 'info',
        message: 'Symptoms recorded. If symptoms persist or worsen, consult a healthcare provider.',
        symptoms: symptoms.map((s) => ({
            name: s.name,
            severity: s.severity,
            recommendation: 'Please consult a healthcare professional for proper diagnosis and treatment',
        })),
    };
};

const generateGuidance = (healthData) => ({
    sleep: generateSleepGuidance(healthData.sleepHours),
    exercise: generateExerciseGuidance(healthData.exerciseMinutes),
    hydration: generateHydrationGuidance(healthData.waterIntake),
    weight: generateWeightGuidance(healthData.weight, healthData.height),
    vitals: generateVitalsGuidance(healthData),
    symptoms: generateSymptomGuidance(healthData.symptoms),
});

const WEEK_DAYS = 7;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const roundTo = (value, decimals = 1) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    const power = 10 ** decimals;
    return Math.round(value * power) / power;
};

const toDayKey = (dateValue) => {
    const dt = new Date(dateValue);
    return Number.isNaN(dt.getTime()) ? '' : dt.toISOString().slice(0, 10);
};

const getCurrentWeekRange = () => {
    const now = new Date();
    const weekEnd = new Date(now);
    weekEnd.setHours(23, 59, 59, 999);

    const weekStart = new Date(now);
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - (WEEK_DAYS - 1));

    return { weekStart, weekEnd };
};

const summarizeMetricSeries = (values) => {
    const validValues = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
    if (!validValues.length) {
        return { count: 0, avg: null, min: null, max: null, latest: null, trend: 'no_data' };
    }

    const first = validValues[0];
    const last = validValues[validValues.length - 1];
    const trend = last > first ? 'up' : (last < first ? 'down' : 'stable');

    return {
        count: validValues.length,
        avg: roundTo(validValues.reduce((sum, item) => sum + item, 0) / validValues.length, 1),
        min: roundTo(Math.min(...validValues), 1),
        max: roundTo(Math.max(...validValues), 1),
        latest: roundTo(last, 1),
        trend,
    };
};

const computeWeeklyScoreAndRisk = (summary) => {
    const trackedMetricKeys = [
        'steps',
        'heartRate',
        'sleepHours',
        'exerciseMinutes',
        'waterIntake',
        'stressLevel',
        'bloodOxygenLevel',
        'bodyTemperature',
        'weight',
    ];

    const hasAnyWeeklyData = trackedMetricKeys.some((key) => Number(summary ?.[key] ?.count) > 0);
    if (!hasAnyWeeklyData) {
        return { weeklyScore: 0, riskLevel: 'High' };
    }

    let score = 100;

    const avgSleep = summary ?.sleepHours ?.avg;
    const avgHeartRate = summary ?.heartRate ?.avg;
    const avgStress = summary ?.stressLevel ?.avg;
    const avgSpO2 = summary ?.bloodOxygenLevel ?.avg;
    const avgExercise = summary ?.exerciseMinutes ?.avg;
    const avgWater = summary ?.waterIntake ?.avg;

    if (typeof avgSleep === 'number') {
        if (avgSleep < 6) score -= 15;
        else if (avgSleep < 7) score -= 8;
    }

    if (typeof avgHeartRate === 'number') {
        if (avgHeartRate > 100) score -= 12;
        else if (avgHeartRate > 90) score -= 6;
    }

    if (typeof avgStress === 'number') {
        if (avgStress > 60) score -= 12;
        else if (avgStress > 40) score -= 6;
    }

    if (typeof avgSpO2 === 'number') {
        if (avgSpO2 < 93) score -= 12;
        else if (avgSpO2 < 95) score -= 6;
    }

    if (typeof avgExercise === 'number' && avgExercise < 21.4) {
        score -= 10;
    }

    if (typeof avgWater === 'number' && avgWater < 2) {
        score -= 8;
    }

    score = clamp(Math.round(score), 0, 100);
    let riskLevel = 'Moderate';
    if (score >= 80) riskLevel = 'Low';
    if (score < 50) riskLevel = 'High';

    return { weeklyScore: score, riskLevel };
};

const buildDeterministicWeeklyInsights = ({ weeklyScore, riskLevel, summary }) => {
    const trackedMetricKeys = [
        'steps',
        'heartRate',
        'sleepHours',
        'exerciseMinutes',
        'waterIntake',
        'stressLevel',
        'bloodOxygenLevel',
        'bodyTemperature',
        'weight',
    ];
    const hasAnyWeeklyData = trackedMetricKeys.some((key) => Number(summary ?.[key] ?.count) > 0);

    if (!hasAnyWeeklyData) {
        return {
            summary: 'No health data was recorded this week, so the weekly score is 0/100. Sync your device or log vitals to generate meaningful insights.',
            wins: ['Weekly report generated successfully.'],
            concerns: ['No usable steps, heart rate, sleep, or other vitals were found for this week.'],
            recommendations: ['Record at least one core metric (steps, heart rate, sleep) on 5 days this week.'],
            nextWeekGoals: [
                'Use Sync Device at least once daily or add manual records.',
                'Capture steps, sleep, and heart rate regularly for trend accuracy.',
            ],
        };
    }

    const wins = [];
    const concerns = [];
    const recommendations = [];
    const nextWeekGoals = [];

    if (typeof summary ?.exerciseMinutes ?.avg === 'number' && summary.exerciseMinutes.avg >= 30) {
        wins.push('You maintained a strong weekly exercise routine.');
    }
    if (typeof summary ?.sleepHours ?.avg === 'number' && summary.sleepHours.avg >= 7) {
        wins.push('Your average sleep duration is in a healthy range.');
    }
    if (typeof summary ?.bloodOxygenLevel ?.avg === 'number' && summary.bloodOxygenLevel.avg >= 95) {
        wins.push('Blood oxygen levels stayed within a good range this week.');
    }

    if (typeof summary ?.heartRate ?.avg === 'number' && summary.heartRate.avg > 100) {
        concerns.push('Average heart rate was elevated for the week.');
        recommendations.push('Add two daily 5-minute breathing breaks and avoid late caffeine.');
    }
    if (typeof summary ?.sleepHours ?.avg === 'number' && summary.sleepHours.avg < 6) {
        concerns.push('Sleep duration was consistently low.');
        recommendations.push('Set a fixed bedtime and avoid screens in the final hour before sleep.');
    }
    if (typeof summary ?.stressLevel ?.avg === 'number' && summary.stressLevel.avg > 60) {
        concerns.push('Stress trends are higher than ideal.');
        recommendations.push('Include short mindfulness sessions and one low-intensity walk daily.');
    }

    if (!wins.length) {
        wins.push('You recorded health data regularly, which improves trend accuracy.');
    }
    if (!concerns.length) {
        concerns.push('No major warning patterns were detected from available data.');
    }
    if (!recommendations.length) {
        recommendations.push('Continue current routine and track all core vitals for better weekly precision.');
    }

    nextWeekGoals.push('Record all major vitals on at least 5 days.');
    nextWeekGoals.push('Complete at least 150 total exercise minutes.');
    nextWeekGoals.push('Target 7 to 9 hours sleep on most nights.');

    return {
        summary: `Weekly score is ${weeklyScore}/100 with ${riskLevel.toLowerCase()} overall risk based on your latest 7-day trends.`,
        wins,
        concerns,
        recommendations,
        nextWeekGoals,
    };
};

const buildWeeklyReportWithInsights = async({ userId, weekStart, weekEnd, records }) => {
    const timelineMap = new Map();

    for (let day = 0; day < WEEK_DAYS; day += 1) {
        const date = new Date(weekStart.getTime() + day * ONE_DAY_MS);
        const key = toDayKey(date);
        timelineMap.set(key, {
            date: key,
            steps: null,
            heartRate: null,
            sleepHours: null,
            exerciseMinutes: null,
            waterIntake: null,
            stressLevel: null,
            bloodOxygenLevel: null,
            bodyTemperature: null,
            weight: null,
        });
    }

    for (const rec of records) {
        const key = toDayKey(rec.recordedAt);
        if (!timelineMap.has(key)) continue;
        const current = timelineMap.get(key);

        const mergeMetric = (field, value) => {
            if (typeof value !== 'number' || !Number.isFinite(value)) return;
            if (typeof current[field] !== 'number') {
                current[field] = value;
                return;
            }
            current[field] = roundTo((current[field] + value) / 2, 1);
        };

        mergeMetric('steps', rec.steps);
        mergeMetric('heartRate', rec.heartRate);
        mergeMetric('sleepHours', rec.sleepHours);
        mergeMetric('exerciseMinutes', rec.exerciseMinutes);
        mergeMetric('waterIntake', rec.waterIntake);
        mergeMetric('stressLevel', rec.stressLevel);
        mergeMetric('bloodOxygenLevel', rec.bloodOxygenLevel);
        mergeMetric('bodyTemperature', rec.bodyTemperature);
        mergeMetric('weight', rec.weight);
    }

    const dailyTimeline = [...timelineMap.values()];
    const summary = {
        steps: summarizeMetricSeries(dailyTimeline.map((d) => d.steps)),
        heartRate: summarizeMetricSeries(dailyTimeline.map((d) => d.heartRate)),
        sleepHours: summarizeMetricSeries(dailyTimeline.map((d) => d.sleepHours)),
        exerciseMinutes: summarizeMetricSeries(dailyTimeline.map((d) => d.exerciseMinutes)),
        waterIntake: summarizeMetricSeries(dailyTimeline.map((d) => d.waterIntake)),
        stressLevel: summarizeMetricSeries(dailyTimeline.map((d) => d.stressLevel)),
        bloodOxygenLevel: summarizeMetricSeries(dailyTimeline.map((d) => d.bloodOxygenLevel)),
        bodyTemperature: summarizeMetricSeries(dailyTimeline.map((d) => d.bodyTemperature)),
        weight: summarizeMetricSeries(dailyTimeline.map((d) => d.weight)),
    };

    const { weeklyScore, riskLevel } = computeWeeklyScoreAndRisk(summary);
    let aiInsights = buildDeterministicWeeklyInsights({ weeklyScore, riskLevel, summary });

    try {
        const promptPayload = {
            weeklyScore,
            riskLevel,
            weekStart: weekStart.toISOString(),
            weekEnd: weekEnd.toISOString(),
            summary,
            dailyTimeline,
        };

        const aiPrompt = `Create a patient-friendly weekly health report from this JSON data: ${JSON.stringify(promptPayload)}\n` +
            'Return ONLY valid JSON with keys: summary, wins, concerns, recommendations, nextWeekGoals. ' +
            'Use plain language, avoid diagnosis claims, and include urgent-care advice only when needed.';

        const aiResult = await geminiModel.generateContent(aiPrompt);
        const aiText = aiResult.response.text();
        const match = aiText.match(/\{[\s\S]*\}/);
        if (match) {
            const parsed = JSON.parse(match[0]);
            aiInsights = {
                summary: String(parsed.summary || aiInsights.summary),
                wins: Array.isArray(parsed.wins) ? parsed.wins.filter(Boolean).slice(0, 5) : aiInsights.wins,
                concerns: Array.isArray(parsed.concerns) ? parsed.concerns.filter(Boolean).slice(0, 5) : aiInsights.concerns,
                recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.filter(Boolean).slice(0, 6) : aiInsights.recommendations,
                nextWeekGoals: Array.isArray(parsed.nextWeekGoals) ? parsed.nextWeekGoals.filter(Boolean).slice(0, 6) : aiInsights.nextWeekGoals,
            };
        }
    } catch (error) {
        // Use deterministic fallback when AI response is unavailable.
    }

    const weekLabel = `${weekStart.toISOString().slice(0, 10)} to ${weekEnd.toISOString().slice(0, 10)}`;
    return {
        userId,
        weekStart,
        weekEnd,
        weekLabel,
        weeklyScore,
        riskLevel,
        summary,
        dailyTimeline,
        aiInsights,
        sourceRecordsCount: records.length,
        generatedAt: new Date(),
    };
};

const createWeeklyReportNotification = async({ userId, reportId, weekLabel, weeklyScore, riskLevel }) => {
    try {
        await AdminNotification.create({
            title: 'Your weekly report is ready',
            message: `Weekly report (${weekLabel}) is ready. Score: ${weeklyScore}/100. Risk: ${riskLevel}.`,
            targetType: 'specific',
            targetUserIds: [userId],
            createdBy: userId,
            status: 'sent',
            meta: {
                route: 'weekly-report',
                reportId: String(reportId),
                weekLabel,
            },
        });
    } catch (error) {
        console.error('Failed to create weekly report notification:', error.message);
    }
};

const generateOrFetchWeeklyReport = async({ userId, force = false }) => {
    const { weekStart, weekEnd } = getCurrentWeekRange();

    if (!force) {
        const existing = await WeeklyReport.findOne({ userId, weekStart }).sort({ generatedAt: -1 });
        if (existing) return { report: existing, created: false };
    }

    const records = await HealthData.find({
        userId,
        recordedAt: { $gte: weekStart, $lte: weekEnd },
    }).sort({ recordedAt: 1 });

    const payload = await buildWeeklyReportWithInsights({ userId, weekStart, weekEnd, records });
    const report = await WeeklyReport.findOneAndUpdate({ userId, weekStart },
        payload, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    return { report, created: true };
};

// ─── SYMPTOM ANALYSIS HELPERS ───────────────────────────────────────────────────
const normalizeList = (input) =>
    input.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);

const scoreForSeverity = (severity) => {
    if (severity === 'severe') return 3;
    if (severity === 'moderate') return 2;
    return 1;
};

const pickDoctorRecommendation = ({ severityScore, emergencyFlag, signalText }) => {
    if (emergencyFlag || severityScore >= 3) {
        return { suggestedDoctor: 'General Physician', reason: 'Symptoms show higher urgency. Seek prompt professional evaluation.' };
    }
    if (signalText.includes('heart') || signalText.includes('cardio') || signalText.includes('chest')) {
        return { suggestedDoctor: 'Cardiologist', reason: 'Cardiovascular-related signals present in symptoms or conditions.' };
    }
    if (signalText.includes('migraine') || signalText.includes('headache') || signalText.includes('neuro') || signalText.includes('dizziness')) {
        return { suggestedDoctor: 'Neurologist', reason: 'Neurological signals present in symptoms or conditions.' };
    }
    if (signalText.includes('diet') || signalText.includes('nutrition') || signalText.includes('weight') || signalText.includes('cholesterol')) {
        return { suggestedDoctor: 'Nutritionist', reason: 'Lifestyle or nutrition-focused support may help.' };
    }
    if (severityScore >= 2) {
        return { suggestedDoctor: 'General Physician', reason: 'Moderate symptom severity benefits from a professional review.' };
    }
    return { suggestedDoctor: 'General Physician', reason: 'Start with a general consultation for preventive guidance.' };
};

// ─── INITIALIZE EXPRESS ─────────────────────────────────────────────────────────
const app = express();
const dbConnection = await connectDB();

app.use(cors());
app.use(express.json());

// ─── AUTH ROUTES (/api/auth) ────────────────────────────────────────────────────
const authRouter = express.Router();

const serializeUser = (u) => ({
    id: u._id,
    name: u.name,
    email: u.email,
    age: u.age,
    gender: u.gender,
    authProvider: u.authProvider,
    avatar: u.avatar,
    phone: u.phone,
    dateOfBirth: u.dateOfBirth,
    bloodGroup: u.bloodGroup,
    height: u.height,
    weight: u.weight,
    address: u.address,
    city: u.city,
    state: u.state,
    pincode: u.pincode,
    country: u.country,
    allergies: u.allergies,
    chronicConditions: u.chronicConditions,
    currentMedications: u.currentMedications,
    role: u.role,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt,
    profileCompleted: u.profileCompleted,
    createdAt: u.createdAt,
});

authRouter.post('/register', async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const {
            name,
            email,
            password,
            confirmPassword,
            age,
            gender,
            phone,
            dateOfBirth,
            bloodGroup,
            height,
            weight,
            address,
            city,
            state,
            pincode,
            country,
            allergies,
            chronicConditions,
            currentMedications
        } = req.body;

        const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : email;
        if (!name || !email || !password || !confirmPassword) {
            return res.status(400).json({ message: 'Please provide all required fields' });
        }
        if (password !== confirmPassword) {
            return res.status(400).json({ message: 'Passwords do not match' });
        }
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists with this email' });
        }
        const user = new User({
            name,
            email: normalizedEmail,
            password,
            authProvider: 'local',
            role: resolveRoleByEmail(normalizedEmail),
            age,
            gender,
            phone,
            dateOfBirth,
            bloodGroup,
            height,
            weight,
            address,
            city,
            state,
            pincode,
            country,
            allergies,
            chronicConditions,
            currentMedications
        });
        await user.save();
        const token = generateToken(user._id);
        res.status(201).json({
            message: 'User registered successfully',
            token,
            user: serializeUser(user),
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error during registration', error: error.message });
    }
});

authRouter.post('/login', async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const { email, password } = req.body;
        const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : email;
        if (!email || !password) {
            return res.status(400).json({ message: 'Please provide email and password' });
        }
        const user = await User.findOne({ email: normalizedEmail }).select('+password');
        if (!user) {
            await recordLoginActivity({ email: normalizedEmail, success: false, authProvider: 'local', req, reason: 'User not found' });
            return res.status(401).json({ message: 'Invalid email or password' });
        }
        if (!user.isActive) {
            await recordLoginActivity({ userId: user._id, email: normalizedEmail, success: false, authProvider: 'local', req, reason: 'Account deactivated' });
            return res.status(403).json({ message: 'Account is deactivated. Please contact support.' });
        }
        if (user.authProvider === 'google' && !user.password) {
            return res.status(400).json({ message: 'This account uses Google sign-in. Please continue with Google.' });
        }
        // Verify admin email and password if user has admin role
        if (['admin', 'super_admin'].includes(user.role)) {
            const superAdminEmail = String(process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
            const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
            const superAdminPassword = String(process.env.SUPER_ADMIN_PASSWORD || '').trim();
            const adminPassword = String(process.env.ADMIN_PASSWORD || '').trim();

            // Verify email is configured as admin email
            const isValidAdminEmail = (
                (user.role === 'super_admin' && superAdminEmail && normalizedEmail === superAdminEmail) ||
                (user.role === 'admin' && adminEmail && normalizedEmail === adminEmail) ||
                (user.role === 'admin' && superAdminEmail && normalizedEmail === superAdminEmail)
            );

            if (!isValidAdminEmail) {
                await recordLoginActivity({ userId: user._id, email: normalizedEmail, success: false, authProvider: 'local', req, reason: 'Admin email not authorized' });
                await recordSecurityEvent({ eventType: 'unauthorized_admin_login', severity: 'high', userId: user._id, email: normalizedEmail, req, details: 'Email does not match configured admin email' });
                return res.status(403).json({ message: 'This email is not authorized for admin access.' });
            }

            // Verify admin password: allow configured env password or account password fallback
            const requiredPassword = user.role === 'super_admin' ? superAdminPassword : adminPassword;
            let adminPasswordMatched = false;
            if (requiredPassword && password === requiredPassword) {
                adminPasswordMatched = true;
            }
            if (!adminPasswordMatched && user.password) {
                adminPasswordMatched = await bcryptjs.compare(password, user.password);
            }

            if (!adminPasswordMatched) {
                await recordLoginActivity({ userId: user._id, email: normalizedEmail, success: false, authProvider: 'local', req, reason: 'Invalid admin password' });
                await recordSecurityEvent({ eventType: 'failed_admin_login', severity: 'high', userId: user._id, email: normalizedEmail, req, details: 'Incorrect admin password' });
                return res.status(401).json({ message: 'Invalid admin password.' });
            }
        } else {
            // For regular users, verify with bcrypt hashed password
            const isMatch = await user.matchPassword(password);
            if (!isMatch) {
                await recordLoginActivity({ userId: user._id, email: normalizedEmail, success: false, authProvider: 'local', req, reason: 'Invalid password' });
                await recordSecurityEvent({ eventType: 'failed_login', severity: 'medium', userId: user._id, email: normalizedEmail, req, details: 'Incorrect password' });
                return res.status(401).json({ message: 'Invalid email or password' });
            }
        }

        user.lastLoginAt = new Date();
        user.lastLoginIp = getRequestIp(req);
        await user.save();
        await recordLoginActivity({ userId: user._id, email: normalizedEmail, success: true, authProvider: 'local', req });
        const token = generateToken(user._id);
        res.status(200).json({
            message: 'Login successful',
            token,
            user: serializeUser(user),
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error during login', error: error.message });
    }
});

authRouter.post('/google', async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        if (!process.env.GOOGLE_CLIENT_ID) {
            return res.status(500).json({ message: 'Google sign-in is not configured on the server' });
        }

        const { idToken } = req.body;
        if (!idToken) {
            return res.status(400).json({ message: 'Google ID token is required' });
        }

        const ticket = await googleClient.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();

        if (!(payload && payload.email && payload.sub)) {
            return res.status(400).json({ message: 'Unable to verify Google account information' });
        }

        const email = payload.email.toLowerCase();
        let user = await User.findOne({ $or: [{ email }, { googleId: payload.sub }] }).select('+password');

        if (!user) {
            user = await User.create({
                name: payload.name || email.split('@')[0],
                email,
                authProvider: 'google',
                googleId: payload.sub,
                avatar: payload.picture || '',
                role: resolveRoleByEmail(email),
            });
        } else {
            let needsSave = false;
            if (!user.googleId) {
                user.googleId = payload.sub;
                needsSave = true;
            }
            if (!user.authProvider && !user.password) {
                user.authProvider = 'google';
                needsSave = true;
            }
            if (!user.avatar && payload.picture) {
                user.avatar = payload.picture;
                needsSave = true;
            }
            if (needsSave) {
                await user.save();
            }
        }

        if (!user.isActive) {
            await recordLoginActivity({ userId: user._id, email, success: false, authProvider: 'google', req, reason: 'Account deactivated' });
            return res.status(403).json({ message: 'Account is deactivated. Please contact support.' });
        }

        user.lastLoginAt = new Date();
        user.lastLoginIp = getRequestIp(req);
        await user.save();
        await recordLoginActivity({ userId: user._id, email, success: true, authProvider: 'google', req });

        const token = generateToken(user._id);
        return res.status(200).json({
            message: 'Google sign-in successful',
            token,
            user: serializeUser(user),
        });
    } catch (error) {
        return res.status(401).json({ message: 'Google sign-in failed', error: error.message });
    }
});

authRouter.get('/me', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.status(200).json({ user: serializeUser(user) });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

authRouter.put('/profile', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const {
            name,
            age,
            gender,
            phone,
            dateOfBirth,
            bloodGroup,
            height,
            weight,
            address,
            city,
            state,
            pincode,
            country,
            allergies,
            chronicConditions,
            currentMedications,
        } = req.body;

        const updateData = {
            name,
            age,
            gender,
            phone,
            dateOfBirth,
            bloodGroup,
            height,
            weight,
            address,
            city,
            state,
            pincode,
            country,
            allergies,
            chronicConditions,
            currentMedications,
            profileCompleted: true,
        };

        const user = await User.findByIdAndUpdate(
            req.userId,
            updateData, { new: true, runValidators: true }
        );
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.status(200).json({
            message: 'Profile updated successfully',
            user: serializeUser(user),
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

authRouter.put('/account/email', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const { newEmail } = req.body;
        const normalizedEmail = String(newEmail || '').trim().toLowerCase();
        if (!normalizedEmail) {
            return res.status(400).json({ message: 'New email is required' });
        }
        if (!/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,})+$/.test(normalizedEmail)) {
            return res.status(400).json({ message: 'Please provide a valid email address' });
        }

        const user = await User.findById(req.userId).select('+password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        if (['admin', 'super_admin'].includes(user.role)) {
            return res.status(400).json({ message: 'Admin email is managed by server configuration. Contact super admin to change it safely.' });
        }

        const existing = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
        if (existing) {
            return res.status(400).json({ message: 'Another account already uses this email' });
        }

        user.email = normalizedEmail;
        await user.save();
        return res.status(200).json({ message: 'Email updated successfully', user: serializeUser(user) });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to update email', error: error.message });
    }
});

authRouter.put('/account/password', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const { currentPassword, newPassword, confirmNewPassword } = req.body;
        if (!newPassword || !confirmNewPassword) {
            return res.status(400).json({ message: 'New password and confirmation are required' });
        }
        if (newPassword !== confirmNewPassword) {
            return res.status(400).json({ message: 'New passwords do not match' });
        }
        if (String(newPassword).length < 6) {
            return res.status(400).json({ message: 'New password must be at least 6 characters' });
        }

        const user = await User.findById(req.userId).select('+password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        let currentMatches = false;
        if (user.password) {
            currentMatches = await bcryptjs.compare(String(currentPassword || ''), user.password);
        }

        if (!currentMatches && ['admin', 'super_admin'].includes(user.role)) {
            const envPassword = user.role === 'super_admin' ?
                String(process.env.SUPER_ADMIN_PASSWORD || '').trim() :
                String(process.env.ADMIN_PASSWORD || '').trim();
            if (envPassword && String(currentPassword || '') === envPassword) {
                currentMatches = true;
            }
        }

        if (!currentMatches) {
            return res.status(400).json({ message: 'Current password is incorrect' });
        }

        user.password = String(newPassword);
        if (!user.authProvider) {
            user.authProvider = 'local';
        }
        await user.save();

        return res.status(200).json({ message: 'Password updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to update password', error: error.message });
    }
});

app.use('/api/auth', authRouter);

// ─── USER FEEDBACK ROUTES (/api/feedback) ──────────────────────────────────────
const feedbackRouter = express.Router();
feedbackRouter.use(authMiddleware);

feedbackRouter.post('/', async(req, res) => {
    try {
        const { type = 'feedback', subject, message } = req.body;
        if (!subject || !message) {
            return res.status(400).json({ message: 'Subject and message are required' });
        }
        const item = await FeedbackComplaint.create({
            userId: req.userId,
            type: ['feedback', 'complaint'].includes(type) ? type : 'feedback',
            subject,
            message,
        });
        return res.status(201).json({ message: 'Feedback submitted successfully', data: item });
    } catch (error) {
        return res.status(500).json({ message: 'Server error while submitting feedback', error: error.message });
    }
});

feedbackRouter.get('/mine', async(req, res) => {
    try {
        const items = await FeedbackComplaint.find({ userId: req.userId }).sort({ createdAt: -1 });
        return res.status(200).json({ data: items, count: items.length });
    } catch (error) {
        return res.status(500).json({ message: 'Server error while fetching feedback', error: error.message });
    }
});

app.use('/api/feedback', feedbackRouter);

// ─── ADMIN ROUTES (/api/admin) ─────────────────────────────────────────────────
const adminRouter = express.Router();
adminRouter.use(authMiddleware, requireAdmin);

adminRouter.get('/dashboard', async(req, res) => {
    try {
        const [
            totalUsers,
            activeUsers,
            totalHealthRecords,
            totalFeedback,
            openComplaints,
        ] = await Promise.all([
            User.countDocuments({}),
            User.countDocuments({ isActive: true }),
            HealthData.countDocuments({}),
            FeedbackComplaint.countDocuments({}),
            FeedbackComplaint.countDocuments({ type: 'complaint', status: { $in: ['open', 'in_progress'] } }),
        ]);

        return res.status(200).json({
            summary: {
                totalUsers,
                activeUsers,
                totalHealthRecords,
                totalFeedback,
                openComplaints,
            },
        });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to load admin dashboard', error: error.message });
    }
});

adminRouter.get('/users', async(req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
        const skip = (page - 1) * limit;
        const search = (req.query.search || '').trim();
        const status = req.query.status;

        const query = {};
        if (search) {
            const rx = new RegExp(escapeRegex(search), 'i');
            query.$or = [{ name: rx }, { email: rx }];
        }
        if (status === 'active') query.isActive = true;
        if (status === 'inactive') query.isActive = false;

        const [users, total] = await Promise.all([
            User.find(query).select('-password').sort({ createdAt: -1 }).skip(skip).limit(limit),
            User.countDocuments(query),
        ]);

        return res.status(200).json({ data: users.map(serializeUser), pagination: { page, limit, total } });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch users', error: error.message });
    }
});

adminRouter.post('/users', async(req, res) => {
    try {
        const { name, email, password, role = 'user', isActive = true } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Name, email and password are required' });
        }
        const normalizedEmail = email.trim().toLowerCase();
        const existing = await User.findOne({ email: normalizedEmail });
        if (existing) {
            return res.status(400).json({ message: 'User already exists with this email' });
        }
        const newUser = await User.create({
            name,
            email: normalizedEmail,
            password,
            role: ['user', 'admin', 'super_admin'].includes(role) ? role : 'user',
            isActive: Boolean(isActive),
            authProvider: 'local',
        });
        await recordAdminAudit({
            adminUserId: req.userId,
            action: 'admin_create_user',
            targetType: 'user',
            targetId: String(newUser._id),
            metadata: { email: newUser.email, role: newUser.role },
        });
        return res.status(201).json({ message: 'User created', data: serializeUser(newUser) });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to create user', error: error.message });
    }
});

adminRouter.put('/users/:id', async(req, res) => {
    try {
        const { name, email, role, isActive } = req.body;
        const updates = {};
        if (name !== undefined) updates.name = name;
        if (email !== undefined) updates.email = String(email).trim().toLowerCase();
        if (role !== undefined && ['user', 'admin', 'super_admin'].includes(role)) updates.role = role;
        if (isActive !== undefined) updates.isActive = Boolean(isActive);

        const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        await recordAdminAudit({
            adminUserId: req.userId,
            action: 'admin_update_user',
            targetType: 'user',
            targetId: String(user._id),
            metadata: updates,
        });
        return res.status(200).json({ message: 'User updated', data: serializeUser(user) });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to update user', error: error.message });
    }
});

adminRouter.delete('/users/:id', async(req, res) => {
    try {
        const user = await User.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true }).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        await recordAdminAudit({
            adminUserId: req.userId,
            action: 'admin_deactivate_user',
            targetType: 'user',
            targetId: String(user._id),
        });
        return res.status(200).json({ message: 'User deactivated', data: serializeUser(user) });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to deactivate user', error: error.message });
    }
});

adminRouter.patch('/users/:id/status', async(req, res) => {
    try {
        const { isActive } = req.body;
        const user = await User.findByIdAndUpdate(req.params.id, { isActive: Boolean(isActive) }, { new: true }).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        await recordAdminAudit({
            adminUserId: req.userId,
            action: 'admin_toggle_user_status',
            targetType: 'user',
            targetId: String(user._id),
            metadata: { isActive: Boolean(isActive) },
        });
        return res.status(200).json({ message: 'User status updated', data: serializeUser(user) });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to update user status', error: error.message });
    }
});

adminRouter.get('/users/:id/activity', async(req, res) => {
    try {
        const userId = req.params.id;
        const [logins, health, analyses] = await Promise.all([
            LoginActivity.find({ userId }).sort({ createdAt: -1 }).limit(25),
            HealthData.find({ userId }).sort({ recordedAt: -1 }).limit(25),
            SymptomAnalysis.find({ userId }).sort({ analyzedAt: -1 }).limit(25),
        ]);
        return res.status(200).json({ data: { logins, health, analyses } });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch user activity', error: error.message });
    }
});

adminRouter.get('/records', async(req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
        const skip = (page - 1) * limit;
        const [records, total] = await Promise.all([
            HealthData.find({}).populate('userId', 'name email').sort({ recordedAt: -1 }).skip(skip).limit(limit),
            HealthData.countDocuments({}),
        ]);
        return res.status(200).json({ data: records, pagination: { page, limit, total } });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch records', error: error.message });
    }
});

adminRouter.put('/records/:id', async(req, res) => {
    try {
        const allowed = [
            'steps', 'calories', 'weight', 'height', 'bloodPressure', 'heartRate', 'sleepHours', 'exerciseMinutes',
            'waterIntake', 'bodyTemperature', 'temperatureUnit', 'bloodOxygenLevel', 'respiratoryRate', 'stressLevel',
            'symptoms', 'notes',
        ];
        const updates = {};
        for (const field of allowed) {
            if (req.body[field] !== undefined) updates[field] = req.body[field];
        }
        const record = await HealthData.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
        if (!record) {
            return res.status(404).json({ message: 'Record not found' });
        }
        await updateLatestHealthData(record.userId, updates);
        await recordAdminAudit({
            adminUserId: req.userId,
            action: 'admin_update_health_record',
            targetType: 'health_record',
            targetId: String(record._id),
            metadata: updates,
        });
        return res.status(200).json({ message: 'Record updated', data: record });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to update record', error: error.message });
    }
});

adminRouter.delete('/records/:id', async(req, res) => {
    try {
        const record = await HealthData.findByIdAndDelete(req.params.id);
        if (!record) {
            return res.status(404).json({ message: 'Record not found' });
        }
        await recordAdminAudit({
            adminUserId: req.userId,
            action: 'admin_delete_health_record',
            targetType: 'health_record',
            targetId: String(record._id),
        });
        return res.status(200).json({ message: 'Record deleted' });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to delete record', error: error.message });
    }
});

adminRouter.get('/reports', async(req, res) => {
    try {
        const recentAnalyses = await SymptomAnalysis.find({}).populate('userId', 'name email').sort({ analyzedAt: -1 }).limit(100);
        const riskCounts = { low: 0, moderate: 0, high: 0 };
        for (const item of recentAnalyses) {
            const level = String((item.analysis && item.analysis.riskLevel) || '').toLowerCase();
            if (level.includes('high')) riskCounts.high += 1;
            else if (level.includes('moderate')) riskCounts.moderate += 1;
            else riskCounts.low += 1;
        }
        return res.status(200).json({ data: { riskCounts, recentAnalyses } });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch reports', error: error.message });
    }
});

adminRouter.get('/analytics', async(req, res) => {
    try {
        const now = new Date();
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        const [totalUsers, activeUsers, symptomAnalyses, monthRecords] = await Promise.all([
            User.countDocuments({}),
            User.countDocuments({ isActive: true, lastLoginAt: { $gte: monthAgo } }),
            SymptomAnalysis.find({ analyzedAt: { $gte: monthAgo } }).select('symptoms analyzedAt'),
            HealthData.find({ recordedAt: { $gte: monthAgo } }).select('recordedAt steps heartRate sleepHours'),
        ]);

        const symptomCounts = new Map();
        for (const item of symptomAnalyses) {
            for (const symptom of item.symptoms || []) {
                const key = String(symptom || '').trim().toLowerCase();
                if (!key) continue;
                symptomCounts.set(key, (symptomCounts.get(key) || 0) + 1);
            }
        }

        const mostCommonDiseasesSearched = [...symptomCounts.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([name, count]) => ({ name, count }));

        const trendByDay = {};
        for (const rec of monthRecords) {
            const day = new Date(rec.recordedAt).toISOString().slice(0, 10);
            if (!trendByDay[day]) {
                trendByDay[day] = { day, count: 0, steps: 0, heartRate: 0, heartRateCount: 0, sleep: 0, sleepCount: 0 };
            }
            trendByDay[day].count += 1;
            trendByDay[day].steps += rec.steps || 0;
            if (typeof rec.heartRate === 'number') {
                trendByDay[day].heartRate += rec.heartRate;
                trendByDay[day].heartRateCount += 1;
            }
            if (typeof rec.sleepHours === 'number') {
                trendByDay[day].sleep += rec.sleepHours;
                trendByDay[day].sleepCount += 1;
            }
        }

        const healthTrends = Object.values(trendByDay)
            .sort((a, b) => a.day.localeCompare(b.day))
            .map((d) => ({
                day: d.day,
                records: d.count,
                avgSteps: d.count ? Math.round(d.steps / d.count) : 0,
                avgHeartRate: d.heartRateCount ? Math.round(d.heartRate / d.heartRateCount) : null,
                avgSleep: d.sleepCount ? Math.round((d.sleep / d.sleepCount) * 10) / 10 : null,
            }));

        return res.status(200).json({
            data: {
                totalUsers,
                activeUsers,
                mostCommonDiseasesSearched,
                healthTrends,
            },
        });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch analytics', error: error.message });
    }
});

adminRouter.get('/notifications', async(req, res) => {
    try {
        const list = await AdminNotification.find({}).populate('createdBy', 'name email').sort({ createdAt: -1 }).limit(200);
        return res.status(200).json({ data: list, count: list.length });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch notifications', error: error.message });
    }
});

adminRouter.post('/notifications', async(req, res) => {
    try {
        const { title, message, targetType = 'all', targetUserIds = [] } = req.body;
        if (!title || !message) {
            return res.status(400).json({ message: 'Title and message are required' });
        }
        const item = await AdminNotification.create({ title, message, targetType, targetUserIds, createdBy: req.userId, status: 'sent' });
        await recordAdminAudit({
            adminUserId: req.userId,
            action: 'admin_send_notification',
            targetType: 'notification',
            targetId: String(item._id),
            metadata: { targetType: item.targetType },
        });
        return res.status(201).json({ message: 'Notification sent', data: item });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to create notification', error: error.message });
    }
});

adminRouter.put('/notifications/:id', async(req, res) => {
    try {
        const { title, message, status } = req.body;
        const updates = {};
        if (title !== undefined) updates.title = title;
        if (message !== undefined) updates.message = message;
        if (status !== undefined && ['draft', 'sent'].includes(status)) updates.status = status;
        const item = await AdminNotification.findByIdAndUpdate(req.params.id, updates, { new: true });
        if (!item) {
            return res.status(404).json({ message: 'Notification not found' });
        }
        return res.status(200).json({ message: 'Notification updated', data: item });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to update notification', error: error.message });
    }
});

adminRouter.delete('/notifications/:id', async(req, res) => {
    try {
        const item = await AdminNotification.findByIdAndDelete(req.params.id);
        if (!item) {
            return res.status(404).json({ message: 'Notification not found' });
        }
        return res.status(200).json({ message: 'Notification deleted' });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to delete notification', error: error.message });
    }
});

adminRouter.get('/feedback', async(req, res) => {
    try {
        const status = req.query.status;
        const query = {};
        if (status) query.status = status;
        const list = await FeedbackComplaint.find(query).populate('userId', 'name email').sort({ createdAt: -1 }).limit(300);
        return res.status(200).json({ data: list, count: list.length });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch feedback', error: error.message });
    }
});

adminRouter.put('/feedback/:id/respond', async(req, res) => {
    try {
        const { adminResponse, status = 'resolved' } = req.body;
        const item = await FeedbackComplaint.findByIdAndUpdate(
            req.params.id, {
                adminResponse: adminResponse || '',
                status: ['open', 'in_progress', 'resolved', 'closed'].includes(status) ? status : 'resolved',
                respondedBy: req.userId,
                respondedAt: new Date(),
            }, { new: true }
        );
        if (!item) {
            return res.status(404).json({ message: 'Feedback item not found' });
        }
        await recordAdminAudit({ adminUserId: req.userId, action: 'admin_respond_feedback', targetType: 'feedback', targetId: String(item._id) });
        return res.status(200).json({ message: 'Response saved', data: item });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to respond to feedback', error: error.message });
    }
});

adminRouter.get('/security/login-activity', async(req, res) => {
    try {
        const list = await LoginActivity.find({}).sort({ createdAt: -1 }).limit(500);
        return res.status(200).json({ data: list, count: list.length });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch login activity', error: error.message });
    }
});

adminRouter.get('/security/events', async(req, res) => {
    try {
        const list = await SecurityEvent.find({}).sort({ createdAt: -1 }).limit(500);
        return res.status(200).json({ data: list, count: list.length });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch security events', error: error.message });
    }
});

adminRouter.get('/security/audit-logs', async(req, res) => {
    try {
        const list = await AdminAuditLog.find({}).populate('adminUserId', 'name email role').sort({ createdAt: -1 }).limit(500);
        return res.status(200).json({ data: list, count: list.length });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch admin audit logs', error: error.message });
    }
});

adminRouter.get('/settings', async(req, res) => {
    try {
        const items = await AdminSetting.find({}).sort({ key: 1 });
        const settings = {};
        for (const item of items) settings[item.key] = item.value;
        return res.status(200).json({ data: settings });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch settings', error: error.message });
    }
});

adminRouter.put('/settings', requireSuperAdmin, async(req, res) => {
    try {
        const entries = Object.entries(req.body || {});
        for (const [key, value] of entries) {
            await AdminSetting.findOneAndUpdate({ key }, { value, updatedBy: req.userId }, { upsert: true, new: true, setDefaultsOnInsert: true });
        }
        await recordAdminAudit({ adminUserId: req.userId, action: 'admin_update_settings', targetType: 'settings', metadata: { keys: entries.map(([k]) => k) } });
        return res.status(200).json({ message: 'Settings updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to update settings', error: error.message });
    }
});

app.use('/api/admin', adminRouter);

app.get('/api/notifications/my', authMiddleware, async(req, res) => {
    try {
        const { limit = 20 } = req.query;
        const maxLimit = Math.min(Number(limit) || 20, 100);
        const userObjectId = new mongoose.Types.ObjectId(req.userId);

        const targetQuery = {
            status: 'sent',
            $or: [
                { targetType: 'all' },
                { targetType: 'active' },
                { targetType: 'highRisk' },
                { targetType: 'users', targetUserIds: userObjectId },
                { targetType: 'specific', targetUserIds: userObjectId },
            ],
        };

        const list = await AdminNotification.find(targetQuery)
            .select('_id title message targetType status meta createdAt updatedAt')
            .sort({ createdAt: -1 })
            .limit(maxLimit);

        const notificationIds = list.map((item) => item._id);
        const readRows = await UserNotificationRead.find({ userId: userObjectId, notificationId: { $in: notificationIds } })
            .select('notificationId');
        const readSet = new Set(readRows.map((row) => String(row.notificationId)));

        const data = list.map((item) => ({
            ...item.toObject(),
            isRead: readSet.has(String(item._id)),
        }));

        const readIds = await UserNotificationRead.find({ userId: userObjectId }).distinct('notificationId');
        const unreadCount = await AdminNotification.countDocuments({
            ...targetQuery,
            _id: { $nin: readIds },
        });

        return res.status(200).json({ data, unreadCount });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch user notifications', error: error.message });
    }
});

app.post('/api/notifications/:id/read', authMiddleware, async(req, res) => {
    try {
        const userObjectId = new mongoose.Types.ObjectId(req.userId);
        const notificationId = req.params.id;

        const notification = await AdminNotification.findOne({
            _id: notificationId,
            status: 'sent',
            $or: [
                { targetType: 'all' },
                { targetType: 'active' },
                { targetType: 'highRisk' },
                { targetType: 'users', targetUserIds: userObjectId },
                { targetType: 'specific', targetUserIds: userObjectId },
            ],
        }).select('_id');

        if (!notification) {
            return res.status(404).json({ message: 'Notification not found' });
        }

        await UserNotificationRead.findOneAndUpdate({
            userId: userObjectId,
            notificationId: notification._id,
        }, {
            readAt: new Date(),
        }, {
            upsert: true,
            new: true,
            setDefaultsOnInsert: true,
        });

        return res.status(200).json({ message: 'Notification marked as read' });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to mark notification as read', error: error.message });
    }
});

app.post('/api/notifications/read-all', authMiddleware, async(req, res) => {
    try {
        const userObjectId = new mongoose.Types.ObjectId(req.userId);
        const targetQuery = {
            status: 'sent',
            $or: [
                { targetType: 'all' },
                { targetType: 'active' },
                { targetType: 'highRisk' },
                { targetType: 'users', targetUserIds: userObjectId },
                { targetType: 'specific', targetUserIds: userObjectId },
            ],
        };

        const list = await AdminNotification.find(targetQuery).select('_id');
        const allIds = list.map((item) => item._id);

        if (!allIds.length) {
            return res.status(200).json({ message: 'No notifications to mark as read', updated: 0 });
        }

        const readIds = await UserNotificationRead.find({ userId: userObjectId, notificationId: { $in: allIds } }).distinct('notificationId');
        const readSet = new Set(readIds.map((id) => String(id)));
        const toInsert = allIds
            .filter((id) => !readSet.has(String(id)))
            .map((id) => ({ userId: userObjectId, notificationId: id, readAt: new Date() }));

        if (toInsert.length) {
            await UserNotificationRead.insertMany(toInsert, { ordered: false });
        }

        return res.status(200).json({ message: 'All notifications marked as read', updated: toInsert.length });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to mark all notifications as read', error: error.message });
    }
});

// ─── HEALTH ROUTES (/api/health) ────────────────────────────────────────────────
const healthRouter = express.Router();
healthRouter.use(authMiddleware);

healthRouter.post('/google-fit/proxy', async(req, res) => {
    try {
        const { accessToken, path: rawPath, method = 'GET', body } = req.body || {};

        if (!accessToken || typeof accessToken !== 'string') {
            return res.status(400).json({ ok: false, status: 400, data: { message: 'Missing Google access token' } });
        }

        if (!rawPath || typeof rawPath !== 'string') {
            return res.status(400).json({ ok: false, status: 400, data: { message: 'Missing Google Fit path' } });
        }

        const normalizedMethod = String(method || 'GET').toUpperCase();
        if (!['GET', 'POST'].includes(normalizedMethod)) {
            return res.status(400).json({ ok: false, status: 400, data: { message: 'Unsupported method' } });
        }

        let normalizedPath = rawPath.trim();
        if (normalizedPath.startsWith('https://www.googleapis.com')) {
            const parsed = new URL(normalizedPath);
            normalizedPath = `${parsed.pathname}${parsed.search}`;
        }

        if (!normalizedPath.startsWith('/fitness/v1/users/me/')) {
            return res.status(400).json({ ok: false, status: 400, data: { message: 'Path is not allowed' } });
        }

        const targetUrl = `https://www.googleapis.com${normalizedPath}`;
        const response = await fetch(targetUrl, {
            method: normalizedMethod,
            headers: {
                Authorization: `Bearer ${accessToken}`,
                ...(normalizedMethod === 'POST' ? { 'Content-Type': 'application/json' } : {}),
            },
            ...(normalizedMethod === 'POST' ? { body: JSON.stringify(body || {}) } : {}),
        });

        const rawText = await response.text();
        let payload;
        try {
            payload = rawText ? JSON.parse(rawText) : {};
        } catch {
            payload = { raw: rawText };
        }

        return res.status(200).json({
            ok: response.ok,
            status: response.status,
            data: payload,
        });
    } catch (error) {
        return res.status(200).json({
            ok: false,
            status: 502,
            data: { message: error.message || 'Google Fit proxy request failed' },
        });
    }
});

healthRouter.post('/data', authMiddleware, async(req, res) => {
    try {
        const toNumber = (value) => {
            if (value === null || value === undefined) return null;
            if (typeof value === 'string' && value.trim() === '') return null;
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : null;
        };
        const inRange = (value, min, max) => (typeof value === 'number' && value >= min && value <= max ? value : null);

        const input = req.body || {};
        const normalized = {
            steps: inRange(toNumber(input.steps), 0, Number.MAX_SAFE_INTEGER),
            calories: inRange(toNumber(input.calories), 0, Number.MAX_SAFE_INTEGER),
            weight: inRange(toNumber(input.weight), 0, Number.MAX_SAFE_INTEGER),
            height: inRange(toNumber(input.height), 0, Number.MAX_SAFE_INTEGER),
            heartRate: inRange(toNumber(input.heartRate), 1, 300),
            sleepHours: inRange(toNumber(input.sleepHours), 0, 24),
            exerciseMinutes: inRange(toNumber(input.exerciseMinutes), 0, Number.MAX_SAFE_INTEGER),
            waterIntake: inRange(toNumber(input.waterIntake), 0, Number.MAX_SAFE_INTEGER),
            bodyTemperature: inRange(toNumber(input.bodyTemperature), 35, 115),
            temperatureUnit: ['C', 'F'].includes(input.temperatureUnit) ? input.temperatureUnit : undefined,
            bloodOxygenLevel: inRange(toNumber(input.bloodOxygenLevel), 1, 100),
            respiratoryRate: inRange(toNumber(input.respiratoryRate), 1, 100),
            stressLevel: inRange(toNumber(input.stressLevel), 1, 100),
            notes: typeof input.notes === 'string' ? input.notes : undefined,
            symptoms: Array.isArray(input.symptoms) ? input.symptoms : undefined,
        };

        const systolic = inRange(toNumber(input ?.bloodPressure ?.systolic), 0, 300);
        const diastolic = inRange(toNumber(input ?.bloodPressure ?.diastolic), 0, 200);
        if (systolic !== null || diastolic !== null) {
            normalized.bloodPressure = {
                ...(systolic !== null ? { systolic } : {}),
                ...(diastolic !== null ? { diastolic } : {}),
            };
        }

        const healthDataPayload = { userId: req.userId };
        Object.entries(normalized).forEach(([key, value]) => {
            if (value !== null && value !== undefined) {
                healthDataPayload[key] = value;
            }
        });

        const healthData = new HealthData(healthDataPayload);
        await healthData.save();

        // Update the latest health data record (merge with existing values)
        await updateLatestHealthData(req.userId, normalized);

        res.status(201).json({ message: 'Health data recorded successfully', data: healthData });
    } catch (error) {
        if (error ?.name === 'ValidationError') {
            return res.status(400).json({ message: 'Invalid health data payload', error: error.message });
        }
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

healthRouter.get('/data', async(req, res) => {
    try {
        const healthData = await HealthData.find({ userId: req.userId }).sort({ recordedAt: -1 });
        res.status(200).json({ data: healthData, count: healthData.length });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

healthRouter.get('/latest', async(req, res) => {
    try {
        // Fetch from unified latest record
        const latestData = await LatestHealthData.findOne({ userId: req.userId });
        if (!latestData) {
            return res.status(200).json({ data: null });
        }
        res.status(200).json({ data: latestData });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

healthRouter.get('/verify-storage', authMiddleware, async(req, res) => {
    try {
        // Verify all health data is being stored correctly
        const allHealthData = await HealthData.find({ userId: req.userId }).sort({ recordedAt: -1 }).limit(1);
        const latestData = await LatestHealthData.findOne({ userId: req.userId });

        if (!allHealthData.length && !latestData) {
            return res.status(404).json({
                message: 'No health data found',
                verification: { stored: false }
            });
        }

        const data = allHealthData[0] || latestData;
        const verification = {
            stored: true,
            timestamp: data.recordedAt || data.updatedAt,
            fields: {
                steps: data.steps,
                calories: data.calories,
                weight: data.weight,
                height: data.height,
                heartRate: data.heartRate,
                sleepHours: data.sleepHours,
                exerciseMinutes: data.exerciseMinutes,
                waterIntake: data.waterIntake,
                bodyTemperature: data.bodyTemperature,
                temperatureUnit: data.temperatureUnit,
                bloodOxygenLevel: data.bloodOxygenLevel,
                respiratoryRate: data.respiratoryRate,
                stressLevel: data.stressLevel,
                bloodPressure: data.bloodPressure,
                symptoms: data.symptoms,
                notes: data.notes,
            },
            storageStatus: {
                healthDataRecords: (await HealthData.countDocuments({ userId: req.userId })) + ' total records',
                latestDataExists: !!latestData,
                allFieldsPresent: Object.values(data.toObject ? data.toObject().fieldss : {}).filter(f => f !== null && f !== undefined).length,
            }
        };

        res.status(200).json({
            message: 'Health data verification',
            verification,
            success: true
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

healthRouter.delete('/data/:id', async(req, res) => {
    try {
        const healthData = await HealthData.findOne({ _id: req.params.id, userId: req.userId });
        if (!healthData) {
            return res.status(404).json({ message: 'Health data not found' });
        }
        await HealthData.deleteOne({ _id: req.params.id });
        res.status(200).json({ message: 'Health data deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

healthRouter.get('/guidance', async(req, res) => {
    try {
        const latestData = await HealthData.findOne({ userId: req.userId }).sort({ recordedAt: -1 });
        if (!latestData) {
            return res.status(404).json({ message: 'Please record health data first' });
        }
        const guidance = generateGuidance(latestData);
        res.status(200).json({ message: 'Health guidance generated based on your data', guidance });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

healthRouter.get('/weekly-report/latest', async(req, res) => {
    try {
        const autoGenerate = String(req.query.autoGenerate || 'true').toLowerCase() !== 'false';
        let latest = await WeeklyReport.findOne({ userId: req.userId }).sort({ weekStart: -1, generatedAt: -1 });

        if (!latest && autoGenerate) {
            const { report, created } = await generateOrFetchWeeklyReport({ userId: req.userId, force: false });
            latest = report;
            if (created && latest) {
                await createWeeklyReportNotification({
                    userId: req.userId,
                    reportId: latest._id,
                    weekLabel: latest.weekLabel,
                    weeklyScore: latest.weeklyScore,
                    riskLevel: latest.riskLevel,
                });
            }
        }

        if (!latest) {
            return res.status(404).json({ message: 'No weekly report found' });
        }

        return res.status(200).json({ data: latest });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch weekly report', error: error.message });
    }
});

healthRouter.get('/weekly-report/history', async(req, res) => {
    try {
        const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 52);
        const history = await WeeklyReport.find({ userId: req.userId })
            .sort({ weekStart: -1, generatedAt: -1 })
            .limit(limit);

        return res.status(200).json({ data: history, count: history.length });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch weekly report history', error: error.message });
    }
});

healthRouter.get('/weekly-report/:id', async(req, res) => {
    try {
        const report = await WeeklyReport.findOne({ _id: req.params.id, userId: req.userId });
        if (!report) {
            return res.status(404).json({ message: 'Weekly report not found' });
        }
        return res.status(200).json({ data: report });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch weekly report', error: error.message });
    }
});

healthRouter.post('/weekly-report/generate', async(req, res) => {
    try {
        const force = Boolean(req.body ?.force);
        const { report, created } = await generateOrFetchWeeklyReport({ userId: req.userId, force });

        if (report && created) {
            await createWeeklyReportNotification({
                userId: req.userId,
                reportId: report._id,
                weekLabel: report.weekLabel,
                weeklyScore: report.weeklyScore,
                riskLevel: report.riskLevel,
            });
        }

        return res.status(200).json({
            message: created ? 'Weekly report generated successfully' : 'Weekly report already exists',
            data: report,
            created,
        });
    } catch (error) {
        return res.status(500).json({ message: 'Unable to generate weekly report', error: error.message });
    }
});

app.use('/api/health', healthRouter);

// ─── MEDICINE ROUTES (/api/medicine) ────────────────────────────────────────────
const medicineRouter = express.Router();

const BRAND_NAMES = {
    ibuprofen: ['Advil', 'Motrin'],
    acetaminophen: ['Tylenol', 'Panadol'],
    aspirin: ['Bayer', 'Ecotrin'],
    amoxicillin: ['Amoxil', 'Trimox'],
    metformin: ['Glucophage', 'Fortamet'],
    omeprazole: ['Prilosec', 'Losec'],
    lisinopril: ['Prinivil', 'Zestril'],
    atorvastatin: ['Lipitor'],
    amlodipine: ['Norvasc'],
    metoprolol: ['Lopressor', 'Toprol-XL'],
    losartan: ['Cozaar'],
    albuterol: ['Ventolin', 'ProAir'],
    gabapentin: ['Neurontin'],
    sertraline: ['Zoloft'],
    cetirizine: ['Zyrtec'],
    loratadine: ['Claritin'],
    pantoprazole: ['Protonix'],
    prednisone: ['Deltasone'],
    azithromycin: ['Zithromax', 'Z-Pack'],
    ciprofloxacin: ['Cipro'],
};

medicineRouter.get('/:name', async(req, res) => {
    try {
        const rawName = req.params.name || '';
        const name = rawName.trim();
        if (!name) {
            return res.status(400).json({ message: 'Medication name is required', query: rawName, disclaimer: buildDisclaimer() });
        }

        // First, validate if the query is medicine-related
        const validationPrompt = `Is "${name}" a valid medicine/medication name or a medicine-related question? 
        Answer ONLY with "yes" or "no". 
        Examples of valid: "Ibuprofen", "Aspirin", "side effects of paracetamol"
        Examples of invalid: "weather", "how to cook", "tell me a joke"`;

        const validationResult = await geminiModel.generateContent(validationPrompt);
        const validationResponse = validationResult.response.text().trim().toLowerCase();

        if (!validationResponse.includes('yes')) {
            return res.status(400).json({
                message: 'Invalid query. Please enter a valid medicine name or medicine-related question only.',
                query: name,
                note: 'This service is dedicated to medicine and health information only.',
                disclaimer: buildDisclaimer()
            });
        }

        // Use Gemini AI to get medicine information
        const prompt = `You are a medical information assistant. Provide detailed, accurate information about the medication or medicine-related query "${name}" in JSON format with these exact fields:
        {
        "name": "Medicine name",
        "brandNames": ["List of common brand names"],
        "uses": ["List 3-5 main uses/indications"],
        "dosage": "Typical dosage information",
        "sideEffects": ["List 5-8 common side effects"],
        "warnings": ["List 3-5 important warnings"],
        "contraindications": ["List conditions where this medicine should not be used"],
        "interactions": ["List common drug interactions"],
        "doctorSuggestion": "Brief recommendation about consulting a doctor"
        }

        Provide ONLY valid JSON response without any markdown or extra text.`;

        const result = await geminiModel.generateContent(prompt);
        const responseText = result.response.text();

        // Parse JSON from response
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            return res.status(500).json({ message: 'Failed to parse medication information', query: name, disclaimer: buildDisclaimer() });
        }

        const medicationInfo = JSON.parse(jsonMatch[0]);

        return res.status(200).json({
            query: name,
            medication: {
                name: medicationInfo.name || name,
                brandNames: medicationInfo.brandNames || [],
                uses: medicationInfo.uses || [],
                dosage: medicationInfo.dosage || 'Consult a healthcare professional.',
                sideEffects: medicationInfo.sideEffects || [],
                warnings: medicationInfo.warnings || [],
                contraindications: medicationInfo.contraindications || [],
                interactions: medicationInfo.interactions || [],
                doctorSuggestion: medicationInfo.doctorSuggestion || 'Always consult with a healthcare provider.',
            },
            disclaimer: buildDisclaimer() + ' Information generated by AI - please verify with healthcare professionals.',
            aiPowered: true,
        });
    } catch (error) {
        return res.status(500).json({
            message: 'Server error while fetching medication information',
            error: error.message,
            disclaimer: buildDisclaimer(),
            note: 'Please check that GEMINI_API_KEY is properly configured in environment variables.'
        });
    }
});

// ─── SAVE MEDICINE SEARCH (Search History) ─────────────────────────────────────
medicineRouter.post('/search-history', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const { medicineName, searchQuery, medication } = req.body;

        console.log('📝 Saving medicine search:', { medicineName, searchQuery });

        if (!medicineName) {
            return res.status(400).json({ message: 'Medicine name is required' });
        }

        const searchRecord = new MediSearch({
            userId: req.userId,
            medicineName: medicineName.trim(),
            searchQuery: searchQuery || medicineName,
            medication: medication || {},
            searchedAt: new Date(),
        });

        await searchRecord.save();
        console.log('✅ Medicine search saved successfully:', searchRecord._id);

        res.status(201).json({
            message: 'Medicine search saved successfully',
            data: searchRecord
        });
    } catch (error) {
        console.error('❌ Error saving medicine search:', error.message);
        return res.status(500).json({
            message: 'Server error while saving medicine search',
            error: error.message
        });
    }
});

// ─── GET MEDICINE SEARCH HISTORY ───────────────────────────────────────────────
medicineRouter.get('/search-history/all', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const searches = await MediSearch.find({ userId: req.userId })
            .sort({ searchedAt: -1 })
            .limit(50);

        console.log(`📚 Retrieved ${searches.length} medicine searches for user ${req.userId}`);

        res.status(200).json({
            message: 'Medicine search history retrieved',
            searches,
            count: searches.length
        });
    } catch (error) {
        console.error('❌ Error fetching medicine search history:', error.message);
        return res.status(500).json({
            message: 'Server error while fetching medicine search history',
            error: error.message
        });
    }
});

// ─── SAVE MEDICINE ──────────────────────────────────────────────────────────────
medicineRouter.post('/save', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const { medicineName, brandNames, uses, sideEffects, dosage, warnings, contraindications, dosageSchedule, notes } = req.body;

        if (!medicineName) {
            return res.status(400).json({ message: 'Medicine name is required' });
        }

        const savedMedicine = new SavedMedicineHistory({
            userId: req.userId,
            medicineName: medicineName.trim(),
            brandNames: brandNames || [],
            uses: uses || [],
            sideEffects: sideEffects || [],
            dosage: dosage || '',
            warnings: warnings || [],
            contraindications: contraindications || [],
            dosageSchedule: dosageSchedule || '',
            notes: notes || '',
        });

        await savedMedicine.save();
        res.status(201).json({
            message: 'Medicine saved successfully',
            savedMedicine: {
                _id: savedMedicine._id,
                medicineName: savedMedicine.medicineName,
                dosageSchedule: savedMedicine.dosageSchedule,
                notes: savedMedicine.notes,
                savedAt: savedMedicine.savedAt,
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error while saving medicine', error: error.message });
    }
});

// ─── GET SAVED MEDICINES HISTORY ────────────────────────────────────────────────
medicineRouter.get('/history/all', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const savedMedicines = await SavedMedicineHistory.find({ userId: req.userId })
            .sort({ savedAt: -1 })
            .limit(50);

        res.status(200).json({
            message: 'Medicines history retrieved',
            count: savedMedicines.length,
            medicines: savedMedicines.map(med => ({
                _id: med._id,
                medicineName: med.medicineName,
                brandNames: med.brandNames,
                dosage: med.dosage,
                dosageSchedule: med.dosageSchedule,
                notes: med.notes,
                savedAt: med.savedAt,
            }))
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error while fetching history', error: error.message });
    }
});

// ─── DELETE SAVED MEDICINE ──────────────────────────────────────────────────────
medicineRouter.delete('/:id', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const deletedMedicine = await SavedMedicineHistory.findOneAndDelete({
            _id: req.params.id,
            userId: req.userId
        });

        if (!deletedMedicine) {
            return res.status(404).json({ message: 'Medicine not found' });
        }

        res.json({ message: 'Medicine removed from history' });
    } catch (error) {
        res.status(500).json({ message: 'Server error while deleting medicine', error: error.message });
    }
});

app.use('/api/medicine', medicineRouter);

// ─── SYMPTOM ROUTES (/api/symptoms) ─────────────────────────────────────────────
const symptomRouter = express.Router();

symptomRouter.post('/analyze', authMiddleware, async(req, res) => {
    try {
        const { symptoms, age, existingConditions } = req.body;
        if (!Array.isArray(symptoms) || symptoms.length === 0) {
            return res.status(400).json({ message: 'Please provide a non-empty symptoms array', disclaimer: buildDisclaimer() });
        }
        const normalizedSymptoms = normalizeList(symptoms);
        if (normalizedSymptoms.length === 0) {
            return res.status(400).json({ message: 'Symptoms must contain valid values', disclaimer: buildDisclaimer() });
        }

        // Use Gemini AI for detailed symptom analysis
        const aiPrompt = `You are a medical educational assistant. Analyze the following symptoms and provide educational guidance ONLY (not medical diagnosis). 
        
        Symptoms: ${normalizedSymptoms.join(', ')}
        Age: ${age || 'Not provided'}
        Existing Conditions: ${normalizedSymptoms.length > 0 && Array.isArray(existingConditions) ? existingConditions.join(', ') : 'None'}

        Provide a JSON response with:
        {
        "symptomSummary": "Brief explanation of what these symptoms might indicate educationally",
        "possibleCategories": ["List", "of", "possible", "condition", "categories"],
        "severityLevel": "mild|moderate|severe",
        "educationalGuidance": ["Educational", "points", "about", "these", "symptoms"],
        "recommendedSpecialists": ["List", "of", "Dr.", "types", "to", "consult"],
        "immediateActions": ["Educational", "suggestions", "for", "next", "steps"],
        "warningFlags": ["Any", "symptoms", "requiring", "urgent", "attention"],
        "commonAssociations": ["Other", "conditions", "commonly", "associated", "with", "these", "symptoms"]
        }

        IMPORTANT: This is for EDUCATIONAL purposes only. Do not diagnose. Always recommend consulting healthcare professionals.`;

        console.log('🔍 Analyzing symptoms with Gemini AI:', normalizedSymptoms);

        const aiResult = await geminiModel.generateContent(aiPrompt);
        const aiResponseText = aiResult.response.text();

        // Parse JSON from response
        const jsonMatch = aiResponseText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            return res.status(500).json({
                message: 'Failed to parse symptom analysis',
                query: normalizedSymptoms,
                disclaimer: buildDisclaimer()
            });
        }

        const analysisData = JSON.parse(jsonMatch[0]);

        // Determine emergency warning
        let emergencyWarning = null;
        const hasUrgentFlags = analysisData.warningFlags && analysisData.warningFlags.length > 0;
        const isSevere = analysisData.severityLevel === 'severe';

        if (hasUrgentFlags || isSevere) {
            emergencyWarning = 'Some symptoms may require urgent attention. If you experience severe symptoms, seek immediate medical care.';
        } else if (typeof age === 'number' && age >= 65 && analysisData.severityLevel === 'moderate') {
            emergencyWarning = 'Older adults may need quicker evaluation for moderate symptoms. Consider contacting a healthcare professional.';
        }

        return res.status(200).json({
            input: {
                symptoms: normalizedSymptoms,
                age: age || null,
                existingConditions: Array.isArray(existingConditions) ? existingConditions : []
            },
            analysis: {
                symptomSummary: analysisData.symptomSummary || '',
                possibleCategories: analysisData.possibleCategories || [],
                severityLevel: analysisData.severityLevel || 'mild',
                educationalGuidance: analysisData.educationalGuidance || [],
                recommendedSpecialists: analysisData.recommendedSpecialists || [],
                immediateActions: analysisData.immediateActions || [],
                commonAssociations: analysisData.commonAssociations || [],
            },
            emergencyWarning,
            disclaimer: buildDisclaimer() + ' Analysis generated by AI - always consult with healthcare professionals for proper diagnosis.',
            aiPowered: true,
        });
    } catch (error) {
        console.error('❌ Error analyzing symptoms:', error.message);
        return res.status(500).json({
            message: 'Server error while analyzing symptoms',
            error: error.message,
            disclaimer: buildDisclaimer(),
            note: 'Please check that GEMINI_API_KEY is properly configured.'
        });
    }
});

// ─── SAVE SYMPTOM ANALYSIS ──────────────────────────────────────────────────────
symptomRouter.post('/analysis-history', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const { symptoms, age, existingConditions, analysis } = req.body;

        console.log('📝 Saving symptom analysis:', { symptoms, age });

        if (!symptoms || !Array.isArray(symptoms) || symptoms.length === 0) {
            return res.status(400).json({ message: 'Symptoms are required' });
        }

        const analysisRecord = new SymptomAnalysis({
            userId: req.userId,
            symptoms: symptoms,
            age: age || null,
            existingConditions: existingConditions || [],
            analysis: analysis || {},
            analyzedAt: new Date(),
        });

        await analysisRecord.save();
        console.log('✅ Symptom analysis saved successfully:', analysisRecord._id);

        res.status(201).json({
            message: 'Symptom analysis saved successfully',
            data: analysisRecord
        });
    } catch (error) {
        console.error('❌ Error saving symptom analysis:', error.message);
        return res.status(500).json({
            message: 'Server error while saving symptom analysis',
            error: error.message
        });
    }
});

// ─── GET SYMPTOM ANALYSIS HISTORY ───────────────────────────────────────────────
symptomRouter.get('/analysis-history/all', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const analyses = await SymptomAnalysis.find({ userId: req.userId })
            .sort({ analyzedAt: -1 })
            .limit(50);

        console.log(`📚 Retrieved ${analyses.length} symptom analyses for user ${req.userId}`);

        res.status(200).json({
            message: 'Symptom analysis history retrieved',
            analyses,
            count: analyses.length
        });
    } catch (error) {
        console.error('❌ Error fetching symptom analysis history:', error.message);
        return res.status(500).json({
            message: 'Server error while fetching symptom analysis history',
            error: error.message
        });
    }
});

// ─── DELETE SYMPTOM ANALYSIS ───────────────────────────────────────────────────
symptomRouter.delete('/analysis-history/:id', authMiddleware, async(req, res) => {
    try {
        if (!requireDatabase(res)) return;

        const { id } = req.params;

        // Verify the analysis belongs to the user
        const analysis = await SymptomAnalysis.findById(id);
        if (!analysis) {
            return res.status(404).json({ message: 'Symptom analysis not found' });
        }

        if (analysis.userId !== req.userId) {
            return res.status(403).json({ message: 'Unauthorized to delete this analysis' });
        }

        await SymptomAnalysis.findByIdAndDelete(id);
        console.log('🗑️ Symptom analysis deleted:', id);

        res.status(200).json({
            message: 'Symptom analysis deleted successfully',
            deletedId: id
        });
    } catch (error) {
        console.error('❌ Error deleting symptom analysis:', error.message);
        return res.status(500).json({
            message: 'Server error while deleting symptom analysis',
            error: error.message
        });
    }
});

app.use('/api/symptoms', symptomRouter);

// ─── RISK ROUTES (/api/risk) ────────────────────────────────────────────────────
const riskRouter = express.Router();

riskRouter.post('/evaluate', authMiddleware, async(req, res) => {
    try {
        const { bmi, age, sleepHours, calories } = req.body;
        const parsedBmi = bmi !== undefined ? Number(bmi) : undefined;
        const parsedAge = age !== undefined ? Number(age) : undefined;
        const parsedSleep = sleepHours !== undefined ? Number(sleepHours) : undefined;
        const parsedCalories = calories !== undefined ? Number(calories) : undefined;

        if (parsedBmi === undefined && parsedAge === undefined && parsedSleep === undefined && parsedCalories === undefined) {
            return res.status(400).json({ message: 'Provide at least one input for risk evaluation', disclaimer: buildDisclaimer() });
        }

        const result = evaluateRisk({
            bmi: Number.isFinite(parsedBmi) ? parsedBmi : undefined,
            age: Number.isFinite(parsedAge) ? parsedAge : undefined,
            sleepHours: Number.isFinite(parsedSleep) ? parsedSleep : undefined,
            calories: Number.isFinite(parsedCalories) ? parsedCalories : undefined,
        });

        return res.status(200).json({
            input: {
                bmi: Number.isFinite(parsedBmi) ? parsedBmi : undefined,
                age: Number.isFinite(parsedAge) ? parsedAge : undefined,
                sleepHours: Number.isFinite(parsedSleep) ? parsedSleep : undefined,
                calories: Number.isFinite(parsedCalories) ? parsedCalories : undefined,
            },
            riskLevel: result.riskLevel,
            factors: result.factors,
            disclaimer: buildDisclaimer(),
        });
    } catch (error) {
        return res.status(500).json({ message: 'Server error while evaluating risk', error: error.message, disclaimer: buildDisclaimer() });
    }
});

app.use('/api/risk', riskRouter);

// ─── USER MEDICATION ROUTES (/api/user/medications) ─────────────────────────────
const userMedRouter = express.Router();
userMedRouter.use(authMiddleware);

userMedRouter.post('/', async(req, res) => {
    try {
        const { medicineName, startDate, dosageSchedule, sideEffectsExperienced } = req.body;
        if (!medicineName) {
            return res.status(400).json({ message: 'Medicine name is required', disclaimer: buildDisclaimer() });
        }
        const userMedication = new UserMedication({
            userId: req.userId,
            medicineName,
            startDate: startDate ? new Date(startDate) : undefined,
            dosageSchedule: dosageSchedule || '',
            sideEffectsExperienced: Array.isArray(sideEffectsExperienced) ? sideEffectsExperienced.filter(Boolean) : [],
        });
        await userMedication.save();
        return res.status(201).json({ message: 'Medication tracking entry created', data: userMedication, disclaimer: buildDisclaimer() });
    } catch (error) {
        return res.status(500).json({ message: 'Server error while saving medication entry', error: error.message, disclaimer: buildDisclaimer() });
    }
});

userMedRouter.get('/', async(req, res) => {
    try {
        const medications = await UserMedication.find({ userId: req.userId }).sort({ createdAt: -1 });
        return res.status(200).json({ data: medications, count: medications.length, disclaimer: buildDisclaimer() });
    } catch (error) {
        return res.status(500).json({ message: 'Server error while fetching medications', error: error.message, disclaimer: buildDisclaimer() });
    }
});

app.use('/api/user/medications', userMedRouter);

// ─── AI ASSISTANT ROUTES (/api/ai) ──────────────────────────────────────────────
const aiRouter = express.Router();

const AI_KNOWLEDGE = {
    health: [
        'Stay hydrated by drinking at least 8 glasses of water daily.',
        'Get at least 7-8 hours of quality sleep each night.',
        'Schedule regular health check-ups with your doctor.',
        'Wash your hands frequently to prevent infections.',
        'Maintain a healthy weight through balanced diet and exercise.',
        'Manage stress through meditation, deep breathing, or yoga.',
        'Avoid smoking and limit alcohol consumption.',
        'Keep your vaccinations up to date.',
    ],
    lifestyle: [
        'Start your day with a 10-minute morning stretch or walk.',
        'Limit screen time to reduce eye strain — follow the 20-20-20 rule.',
        'Practice mindfulness or meditation for 10 minutes daily.',
        'Maintain a consistent sleep schedule, even on weekends.',
        'Take short breaks every hour if you work at a desk.',
        'Spend time outdoors to boost vitamin D and mood.',
        'Build a routine that includes time for hobbies and relaxation.',
        'Stay socially connected — relationships improve mental health.',
    ],
    diet: [
        'Eat a variety of fruits and vegetables — aim for 5 servings daily.',
        'Choose whole grains over refined grains for sustained energy.',
        'Include lean proteins like chicken, fish, beans, and lentils.',
        'Limit added sugars — avoid sugary drinks and processed snacks.',
        'Eat healthy fats from nuts, seeds, olive oil, and avocados.',
        'Control portion sizes — use smaller plates to avoid overeating.',
        'Don\'t skip breakfast — it kickstarts your metabolism.',
        'Reduce sodium intake to maintain healthy blood pressure.',
    ],
    exercise: [
        'Aim for at least 150 minutes of moderate aerobic activity per week.',
        'Include strength training exercises at least twice a week.',
        'Start with brisk walking if you\'re new to exercise.',
        'Stretch before and after workouts to prevent injuries.',
        'Try yoga or pilates for flexibility and core strength.',
        'Take the stairs instead of the elevator when possible.',
        'Mix cardio (running, cycling) with strength exercises for best results.',
        'Listen to your body — rest when needed and avoid overtraining.',
    ],
    risk: [
        'High BMI (over 30) increases risk for diabetes, heart disease, and joint problems.',
        'Smoking is a leading risk factor for lung cancer and cardiovascular disease.',
        'Chronic stress can weaken your immune system and raise blood pressure.',
        'A sedentary lifestyle increases the risk of obesity, heart disease, and depression.',
        'Poor sleep quality is linked to increased risk of chronic conditions.',
        'Excessive alcohol consumption can damage the liver and raise cancer risk.',
        'Family history of chronic diseases means you should get screened earlier.',
        'High blood pressure often has no symptoms — monitor it regularly.',
    ],
    doctor: [
        'For general wellness: start with a General Physician or Family Doctor.',
        'For heart-related concerns: consult a Cardiologist.',
        'For persistent headaches or neurological symptoms: see a Neurologist.',
        'For skin issues: visit a Dermatologist.',
        'For bone or joint pain: consult an Orthopedic Specialist.',
        'For mental health concerns: reach out to a Psychiatrist or Psychologist.',
        'For dietary guidance: work with a certified Nutritionist or Dietitian.',
        'For women\'s health needs: consult a Gynecologist.',
    ],
};

const getAIResponse = (question, category) => {
    const q = question.toLowerCase();
    let cat = category;

    if (!cat || !AI_KNOWLEDGE[cat]) {
        if (q.includes('diet') || q.includes('food') || q.includes('eat') || q.includes('nutrition') || q.includes('meal')) cat = 'diet';
        else if (q.includes('exercise') || q.includes('workout') || q.includes('fitness') || q.includes('gym') || q.includes('yoga')) cat = 'exercise';
        else if (q.includes('lifestyle') || q.includes('routine') || q.includes('habit') || q.includes('sleep') || q.includes('stress')) cat = 'lifestyle';
        else if (q.includes('risk') || q.includes('danger') || q.includes('warning') || q.includes('bmi') || q.includes('smoking')) cat = 'risk';
        else if (q.includes('doctor') || q.includes('consult') || q.includes('specialist') || q.includes('hospital')) cat = 'doctor';
        else cat = 'health';
    }

    const tips = AI_KNOWLEDGE[cat];
    const count = Math.min(3, tips.length);
    const shuffled = [...tips].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, count);

    return `Here are some suggestions:\n\n• ${selected.join('\n• ')}\n\nRemember, these are general wellness tips. For personalized advice, please consult a healthcare professional.`;
};

aiRouter.post('/ask', authMiddleware, async(req, res) => {
    try {
        const { question, category } = req.body;
        if (!question || typeof question !== 'string' || !question.trim()) {
            return res.status(400).json({ message: 'Please provide a question', disclaimer: buildDisclaimer() });
        }
        const answer = getAIResponse(question.trim(), category);
        return res.status(200).json({ answer, disclaimer: buildDisclaimer() });
    } catch (error) {
        return res.status(500).json({ message: 'Server error', error: error.message, disclaimer: buildDisclaimer() });
    }
});

// ─── CHATBOT ENDPOINT (Uses Separate API Key) ───────────────────────────────────
aiRouter.post('/chat', authMiddleware, async(req, res) => {
            try {
                const { question, category } = req.body;
                const userId = req.userId;

                if (!question || typeof question !== 'string' || !question.trim()) {
                    return res.status(400).json({ message: 'Please provide a question', disclaimer: buildDisclaimer() });
                }

                const userQuestion = question.trim();

                // Check if question seems non-medical
                const isHealthRelated = isHealthQuestion(userQuestion);
                if (!isHealthRelated) {
                    return res.status(200).json({
                        answer: "I'm specialized in health and medical information. Your question doesn't appear to be health-related. Please ask me about health, nutrition, diet, fitness, symptoms, wellness, medicines, or any medical topics and I'd be happy to help!",
                        disclaimer: buildDisclaimer()
                    });
                }

                // Fetch user profile data
                const user = await User.findById(userId).select('-password');

                // Fetch latest health data
                const latestHealthData = await LatestHealthData.findOne({ userId });

                // Fetch user's medicines
                const savedMedicines = await SavedMedicineHistory.find({ userId }).limit(10);

                // Check if user is asking for their personal health data
                const lowerQuestion = userQuestion.toLowerCase();
                const isPersonalDataQuery = (lowerQuestion.includes('my') || lowerQuestion.includes('today') ||
                    lowerQuestion.includes('my today') || lowerQuestion.includes('tell me'));

                // If asking for personal data, provide direct response first
                if (isPersonalDataQuery && latestHealthData) {
                    let personalDataResponse = '';

                    if (lowerQuestion.includes('step')) {
                        personalDataResponse = `Your step count today: ${latestHealthData.steps || 'Not recorded yet'} steps.`;
                    } else if (lowerQuestion.includes('heart rate')) {
                        personalDataResponse = `Your current heart rate: ${latestHealthData.heartRate || 'Not recorded yet'} bpm.`;
                    } else if (lowerQuestion.includes('blood pressure') || lowerQuestion.includes('pressure')) {
                        if (latestHealthData.bloodPressure && latestHealthData.bloodPressure.systolic) {
                            personalDataResponse = `Your blood pressure: ${latestHealthData.bloodPressure.systolic}/${latestHealthData.bloodPressure.diastolic} mmHg.`;
                        } else {
                            personalDataResponse = 'Blood pressure data not recorded yet.';
                        }
                    } else if (lowerQuestion.includes('temperature')) {
                        personalDataResponse = `Your body temperature: ${latestHealthData.bodyTemperature || 'Not recorded yet'}°${latestHealthData.temperatureUnit || 'C'}.`;
                    } else if (lowerQuestion.includes('oxygen') || lowerQuestion.includes('blood oxygen')) {
                        personalDataResponse = `Your blood oxygen level: ${latestHealthData.bloodOxygenLevel || 'Not recorded yet'}%.`;
                    } else if (lowerQuestion.includes('sleep')) {
                        personalDataResponse = `Your sleep last night: ${latestHealthData.sleepHours || 'Not recorded yet'} hours.`;
                    } else if (lowerQuestion.includes('exercise') || lowerQuestion.includes('workout')) {
                        personalDataResponse = `Your exercise today: ${latestHealthData.exerciseMinutes || 'Not recorded yet'} minutes.`;
                    } else if (lowerQuestion.includes('weight')) {
                        personalDataResponse = `Your current weight: ${latestHealthData.weight || 'Not recorded yet'} kg.`;
                    } else if (lowerQuestion.includes('stress')) {
                        personalDataResponse = `Your stress level: ${latestHealthData.stressLevel || 'Not recorded yet'}/100.`;
                    } else if (lowerQuestion.includes('symptom')) {
                        if (latestHealthData.symptoms && latestHealthData.symptoms.length > 0) {
                            personalDataResponse = `Your current symptoms: ${latestHealthData.symptoms.map(s => `${s.name} (${s.severity})`).join(', ')}.`;
                } else {
                    personalDataResponse = 'No symptoms recorded.';
                }
            }
            
            if (personalDataResponse) {
                return res.status(200).json({ 
                    answer: personalDataResponse,
                    disclaimer: buildDisclaimer()
                });
            }
        }
        let userContext = '';
        
        if (user) {
            userContext += `USER PROFILE:\n`;
            if (user.name) userContext += `- Name: ${user.name}\n`;
            if (user.age) userContext += `- Age: ${user.age} years\n`;
            if (user.gender) userContext += `- Gender: ${user.gender}\n`;
            if (user.weight) userContext += `- Weight: ${user.weight} kg\n`;
            if (user.height) userContext += `- Height: ${user.height} cm\n`;
            if (user.bloodGroup && user.bloodGroup !== '') userContext += `- Blood Group: ${user.bloodGroup}\n`;
            if (user.allergies) userContext += `- Allergies: ${user.allergies}\n`;
            if (user.chronicConditions) userContext += `- Chronic Conditions: ${user.chronicConditions}\n`;
            if (user.currentMedications) userContext += `- Current Medications: ${user.currentMedications}\n`;
            userContext += '\n';
        }
        
        if (latestHealthData) {
            userContext += `LATEST HEALTH METRICS:\n`;
            if (latestHealthData.bloodPressure && latestHealthData.bloodPressure.systolic) {
                userContext += `- Blood Pressure: ${latestHealthData.bloodPressure.systolic}/${latestHealthData.bloodPressure.diastolic} mmHg\n`;
            }
            if (latestHealthData.heartRate) userContext += `- Heart Rate: ${latestHealthData.heartRate} bpm\n`;
            if (latestHealthData.bodyTemperature) userContext += `- Body Temperature: ${latestHealthData.bodyTemperature}°${latestHealthData.temperatureUnit}\n`;
            if (latestHealthData.bloodOxygenLevel) userContext += `- Blood Oxygen: ${latestHealthData.bloodOxygenLevel}%\n`;
            if (latestHealthData.weight) userContext += `- Weight: ${latestHealthData.weight} kg\n`;
            if (latestHealthData.sleepHours) userContext += `- Sleep: ${latestHealthData.sleepHours} hours\n`;
            if (latestHealthData.exerciseMinutes) userContext += `- Exercise: ${latestHealthData.exerciseMinutes} minutes\n`;
            if (latestHealthData.stressLevel) userContext += `- Stress Level: ${latestHealthData.stressLevel}/100\n`;
            if (latestHealthData.symptoms && latestHealthData.symptoms.length > 0) {
                userContext += `- Current Symptoms: ${latestHealthData.symptoms.map(s => `${s.name} (${s.severity})`).join(', ')}\n`;
            }
            userContext += '\n';
        }
        
        if (savedMedicines && savedMedicines.length > 0) {
            userContext += `MEDICINES YOU TAKE:\n`;
            savedMedicines.forEach((med, idx) => {
                userContext += `${idx + 1}. ${med.medicineName}`;
                if (med.dosageSchedule) userContext += ` - ${med.dosageSchedule}`;
                userContext += '\n';
            });
            userContext += '\n';
        }

        // Concise system prompt with user context
        const systemPrompt = `You are a brief, friendly Health Assistant AI. Provide SHORT, DIRECT answers.

${userContext}

STRICT RULES:
1. MAXIMUM 100 WORDS - Keep responses very short and concise
2. NO markdown formatting - No asterisks, no bold, no lists with bullets
3. Plain text only - Use simple sentences and line breaks
4. 2-3 key tips maximum - Only the most important points
5. Direct answer first, then brief tips
6. Consider user's profile and health data when giving advice
7. Mention potential interactions if user is taking specific medicines
8. End with: "Consult a doctor for personalized advice."

Style:
- Simple, conversational tone
- Clear and easy to read
- No medical jargon
- Actionable advice only
- PERSONALIZED to user's health profile

Question: ${userQuestion}

Give a SHORT, PLAIN TEXT response (max 100 words):`;

        // Use the separate chatbot Gemini model
        const response = await chatbotGeminiModel.generateContent({
            contents: [{
                role: 'user',
                parts: [{
                    text: systemPrompt
                }]
            }]
        });

        const answer = response.response.text() || 'Unable to generate response';
        return res.status(200).json({ answer, disclaimer: buildDisclaimer() });
    } catch (error) {
        console.error('Chatbot error:', error);
        return res.status(500).json({ message: 'Server error', error: error.message, disclaimer: buildDisclaimer() });
    }
});

// Helper function to determine if question is health-related
const isHealthQuestion = (question) => {
    const healthKeywords = [
        // Basic health terms
        'health', 'medical', 'doctor', 'disease', 'symptom', 'illness', 'medicine', 'medication',
        'nutrition', 'diet', 'food', 'eat', 'exercise', 'fitness', 'workout', 'gym', 'running',
        'sleep', 'stress', 'anxiety', 'depression', 'mental', 'wellness', 'heal', 'healing',
        'treatment', 'cure', 'vaccine', 'infection', 'pain', 'blood', 'heart', 'weight', 'lose',
        'diabetes', 'cancer', 'flu', 'cold', 'cough', 'covid', 'virus', 'bacterial', 'fever',
        'cholesterol', 'pressure', 'hospital', 'clinic', 'therapy', 'rehab', 'injury', 'hurt',
        'supplement', 'vitamin', 'protein', 'calorie', 'bmi', 'breathing', 'allergy', 'asthma',
        'skin', 'hair', 'bone', 'muscle', 'joint', 'stretch', 'cardio', 'yoga', 'pregnancy',
        'healthy', 'tip', 'advice', 'recommend', 'help', 'improve', 'better', 'condition',
        'weakness', 'fatigue', 'energy', 'pulse', 'heartbeat', 'hydration', 'water',
        // Activity and metrics tracking
        'step', 'steps', 'activity', 'active', 'metric', 'metrics', 'data', 'record', 'log', 'track',
        'heart rate', 'blood pressure', 'temperature', 'oxygen', 'sleep hours', 'exercise minutes',
        'stress level', 'body temperature', 'respiratory', 'symptom',
        // Time-based queries for personal data
        'today', 'todays', 'daily', 'my', 'count', 'reading', 'value', 'how much', 'how many'
    ];
    
    const lowerQuestion = question.toLowerCase();
    return healthKeywords.some(keyword => lowerQuestion.includes(keyword));
};

// ─── CHAT HISTORY ENDPOINTS ───────────────────────────────────────────────────────
// Save a message to chat history
aiRouter.post('/chat-history/save', authMiddleware, async(req, res) => {
    try {
        const { chatSessionId, message, role, title, category } = req.body;
        const userId = req.userId;

        if (!chatSessionId || !message || !role) {
            return res.status(400).json({ message: 'Missing required fields: chatSessionId, message, role' });
        }

        // Find existing chat session or create new one
        let chatSession = await ChatHistory.findOne({ userId, chatSessionId });

        if (!chatSession) {
            // Create new chat session
            chatSession = new ChatHistory({
                userId,
                chatSessionId,
                title: title || `Chat - ${new Date().toLocaleDateString()}`,
                category: category || 'General',
                messages: [{
                    role,
                    content: message,
                    timestamp: new Date(),
                }],
            });
        } else {
            // Add message to existing session (don't overwrite title or category)
            chatSession.messages.push({
                role,
                content: message,
                timestamp: new Date(),
            });
            chatSession.updatedAt = new Date();
            // Only update category if provided and different
            if (category && category !== chatSession.category) {
                chatSession.category = category;
            }
        }

        await chatSession.save();
        return res.status(200).json({ 
            success: true, 
            chatSessionId: chatSession.chatSessionId,
            messageCount: chatSession.messages.length,
            message: 'Chat message saved successfully' 
        });
    } catch (error) {
        console.error('Save chat history error:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get all chat sessions for a user
aiRouter.get('/chat-history/all', authMiddleware, async(req, res) => {
    try {
        const userId = req.userId;

        const chatSessions = await ChatHistory.find({ userId })
            .select('chatSessionId title category createdAt updatedAt')
            .sort({ updatedAt: -1 });

        return res.status(200).json({ 
            success: true,
            chatSessions,
            totalChats: chatSessions.length 
        });
    } catch (error) {
        console.error('Get chat history error:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get messages for a specific chat session
aiRouter.get('/chat-history/:chatSessionId', authMiddleware, async(req, res) => {
    try {
        const userId = req.userId;
        const { chatSessionId } = req.params;

        const chatSession = await ChatHistory.findOne({ userId, chatSessionId });

        if (!chatSession) {
            return res.status(404).json({ message: 'Chat session not found' });
        }

        return res.status(200).json({ 
            success: true,
            chatSession
        });
    } catch (error) {
        console.error('Get chat messages error:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Update chat session title
aiRouter.put('/chat-history/:chatSessionId', authMiddleware, async(req, res) => {
    try {
        const userId = req.userId;
        const { chatSessionId } = req.params;
        const { title, category } = req.body;

        const chatSession = await ChatHistory.findOne({ userId, chatSessionId });

        if (!chatSession) {
            return res.status(404).json({ message: 'Chat session not found' });
        }

        if (title) chatSession.title = title;
        if (category) chatSession.category = category;
        chatSession.updatedAt = new Date();

        await chatSession.save();

        return res.status(200).json({ 
            success: true,
            message: 'Chat session updated successfully',
            chatSession
        });
    } catch (error) {
        console.error('Update chat session error:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Delete a chat session
aiRouter.delete('/chat-history/:chatSessionId', authMiddleware, async(req, res) => {
    try {
        const userId = req.userId;
        const { chatSessionId } = req.params;

        const result = await ChatHistory.deleteOne({ userId, chatSessionId });

        if (result.deletedCount === 0) {
            return res.status(404).json({ message: 'Chat session not found' });
        }

        return res.status(200).json({ 
            success: true,
            message: 'Chat session deleted successfully'
        });
    } catch (error) {
        console.error('Delete chat session error:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Delete all chat sessions for a user
aiRouter.delete('/chat-history-all/delete-all', authMiddleware, async(req, res) => {
    try {
        const userId = req.userId;

        const result = await ChatHistory.deleteMany({ userId });

        return res.status(200).json({ 
            success: true,
            message: `Deleted ${result.deletedCount} chat sessions`,
            deletedCount: result.deletedCount
        });
    } catch (error) {
        console.error('Delete all chat sessions error:', error);
        return res.status(500).json({ message: 'Server error', error: error.message });
    }
});

app.use('/api/ai', aiRouter);

// ─── DOCTOR FINDER (OPENSTREETMAP) ─────────────────────────────────────────────
const doctorRouter = express.Router();

const DOCTOR_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const doctorSearchCache = new Map();

const toNumber = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

const buildDoctorCacheKey = ({ location, area, specialization, symptom, radius, sortBy, sortOrder }) =>
    `${String(location || '').trim().toLowerCase()}|${String(area || '').trim().toLowerCase()}|${String(specialization || '').trim().toLowerCase()}|${String(symptom || '').trim().toLowerCase()}|${radius}|${sortBy}|${sortOrder}`;

const normalizeText = (value) => String(value || '').trim().toLowerCase();

const includesWord = (haystack, needle) => {
    const h = normalizeText(haystack);
    const n = normalizeText(needle);
    if (!n) return false;
    return h.includes(n);
};

const symptomSpecialtyMap = [
    { terms: ['thyroid', 'endocrine', 'hormone', 'diabetes', 'sugar'], specialties: ['Endocrinologist', 'General Physician'] },
    { terms: ['heart', 'chest pain', 'bp', 'blood pressure', 'cardiac'], specialties: ['Cardiologist', 'General Physician'] },
    { terms: ['skin', 'rash', 'acne', 'allergy', 'itching'], specialties: ['Dermatologist', 'General Physician'] },
    { terms: ['stomach', 'gastr', 'acid', 'digestion', 'vomit', 'nausea'], specialties: ['Gastroenterologist', 'General Physician'] },
    { terms: ['bone', 'joint', 'fracture', 'back pain', 'knee', 'arthritis'], specialties: ['Orthopedic Surgeon', 'General Physician'] },
    { terms: ['ear', 'nose', 'throat', 'sinus', 'cold', 'cough'], specialties: ['ENT Specialist', 'General Physician'] },
    { terms: ['pregnan', 'period', 'women', 'pcos', 'gyne'], specialties: ['Gynecologist', 'General Physician'] },
    { terms: ['child', 'baby', 'kid', 'pediatric', 'fever in child'], specialties: ['Pediatrician', 'General Physician'] },
    { terms: ['eye', 'vision', 'blurred', 'sight'], specialties: ['Ophthalmologist', 'General Physician'] },
    { terms: ['anxiety', 'depress', 'stress', 'panic', 'mental'], specialties: ['Psychiatrist', 'General Physician'] },
];

const inferSpecialtiesFromSymptom = (symptom) => {
    const text = normalizeText(symptom);
    if (!text) return [];

    for (const entry of symptomSpecialtyMap) {
        if (entry.terms.some((term) => text.includes(term))) {
            return entry.specialties;
        }
    }

    return ['General Physician'];
};

const uniqueStrings = (values) => {
    const seen = new Set();
    const output = [];
    for (const value of values) {
        const original = String(value || '').trim();
        if (!original) continue;
        const key = normalizeText(original);
        if (seen.has(key)) continue;
        seen.add(key);
        output.push(original);
    }
    return output;
};

const getCachedDoctorResults = (key) => {
    const cached = doctorSearchCache.get(key);
    if (!cached) return null;
    if (Date.now() - cached.ts > DOCTOR_CACHE_TTL_MS) {
        doctorSearchCache.delete(key);
        return null;
    }
    if (!Array.isArray(cached.data) || cached.data.length === 0) {
        doctorSearchCache.delete(key);
        return null;
    }
    return cached.data;
};

const setCachedDoctorResults = (key, data) => {
    if (!Array.isArray(data) || data.length === 0) return;
    doctorSearchCache.set(key, { ts: Date.now(), data });
};

const haversineKm = (lat1, lon1, lat2, lon2) => {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 6371 * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

const safeTag = (tags, key) => {
    if (!tags || typeof tags !== 'object') return '';
    const value = tags[key];
    return typeof value === 'string' ? value.trim() : '';
};

const composeAddress = (tags) => {
    const lines = [
        safeTag(tags, 'addr:housenumber'),
        safeTag(tags, 'addr:street'),
        safeTag(tags, 'addr:suburb'),
        safeTag(tags, 'addr:city') || safeTag(tags, 'addr:town') || safeTag(tags, 'addr:village'),
        safeTag(tags, 'addr:state'),
        safeTag(tags, 'addr:postcode'),
    ].filter(Boolean);

    if (lines.length) return lines.join(', ');
    return safeTag(tags, 'name') || 'Address unavailable';
};

const inferSpecialization = (tags, fallback) => {
    const specialty = safeTag(tags, 'healthcare:speciality') || safeTag(tags, 'healthcare:specialty');
    if (specialty) return specialty;

    const amenity = safeTag(tags, 'amenity');
    const healthcare = safeTag(tags, 'healthcare');
    const text = `${amenity} ${healthcare}`.toLowerCase();
    if (text.includes('hospital')) return 'General Physician';
    if (text.includes('clinic') || text.includes('doctor') || text.includes('doctors')) return fallback || 'General Physician';
    return fallback || 'General Physician';
};

const geocodeLocationWithNominatim = async(location) => {
    const query = encodeURIComponent(location || 'India');
    const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${query}`,
        {
            headers: {
                'User-Agent': 'DigitalHealthDoctorFinder/1.0 (contact: support@healthify.local)',
                Accept: 'application/json',
            },
        }
    );

    if (!response.ok) return null;
    const results = await response.json().catch(() => []);
    if (!Array.isArray(results) || !results.length) return null;

    const first = results[0];
    const lat = toNumber(first.lat, null);
    const lon = toNumber(first.lon, null);
    if (lat === null || lon === null) return null;
    return { lat, lon, displayName: first.display_name || location };
};

const searchDoctorsWithOverpassRadius = async({ lat, lon, radiusMeters, specializationFallback }) => {
    const doctors = await searchDoctorsWithOverpass({ lat, lon, radiusMeters, specializationFallback });
    return doctors;
};

const searchDoctorsWithNominatim = async({ searchQuery, locationLabel, lat, lon, specializationFallback }) => {
    const query = encodeURIComponent(`${searchQuery || 'doctor'} in ${locationLabel || 'India'}`);
    const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=40&addressdetails=1&q=${query}`,
        {
            headers: {
                'User-Agent': 'DigitalHealthDoctorFinder/1.0 (contact: support@healthify.local)',
                Accept: 'application/json',
            },
        }
    );

    if (!response.ok) return [];
    const rows = await response.json().catch(() => []);
    if (!Array.isArray(rows)) return [];

    return rows
        .filter((item) => {
            const text = `${item.type || ''} ${item.class || ''} ${item.display_name || ''}`.toLowerCase();
            return /(hospital|clinic|doctor|medical)/.test(text);
        })
        .map((item, idx) => {
            const latitude = toNumber(item.lat, null);
            const longitude = toNumber(item.lon, null);
            const distanceKm = latitude !== null && longitude !== null && typeof lat === 'number' && typeof lon === 'number'
                ? Math.round(haversineKm(lat, lon, latitude, longitude) * 10) / 10
                : null;

            return {
                id: `nominatim-${item.place_id || idx}`,
                name: item.display_name?.split(',')[0] || 'Medical Facility',
                specialization: specializationFallback || 'General Physician',
                address: item.display_name || 'Address unavailable',
                phone: 'Phone unavailable',
                website: null,
                latitude,
                longitude,
                distanceKm,
                rating: 4.1,
                reviews: 0,
                experience: 8,
            };
        });
};

const searchDoctorsWithOverpass = async({ lat, lon, radiusMeters, specializationFallback }) => {
    const query = `
      [out:json][timeout:25];
      (
        node["amenity"~"hospital|clinic|doctors"](around:${radiusMeters},${lat},${lon});
        way["amenity"~"hospital|clinic|doctors"](around:${radiusMeters},${lat},${lon});
        relation["amenity"~"hospital|clinic|doctors"](around:${radiusMeters},${lat},${lon});
        node["healthcare"~"hospital|clinic|doctor"](around:${radiusMeters},${lat},${lon});
        way["healthcare"~"hospital|clinic|doctor"](around:${radiusMeters},${lat},${lon});
        relation["healthcare"~"hospital|clinic|doctor"](around:${radiusMeters},${lat},${lon});
      );
      out center tags 120;
    `;

    const response = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'User-Agent': 'DigitalHealthDoctorFinder/1.0 (contact: support@healthify.local)',
        },
        body: `data=${encodeURIComponent(query)}`,
    });

    if (!response.ok) return [];

    const payload = await response.json().catch(() => ({}));
    const elements = Array.isArray(payload.elements) ? payload.elements : [];

    const seen = new Set();
    const mapped = [];
    for (const element of elements) {
        const tags = element.tags || {};
        const latitude = toNumber(element.lat || element.center?.lat, null);
        const longitude = toNumber(element.lon || element.center?.lon, null);
        if (latitude === null || longitude === null) continue;

        const id = `${element.type || 'el'}-${element.id || `${latitude}-${longitude}`}`;
        if (seen.has(id)) continue;
        seen.add(id);

        const name = safeTag(tags, 'name') || 'Medical Facility';
        const phone =
            safeTag(tags, 'phone') ||
            safeTag(tags, 'contact:phone') ||
            safeTag(tags, 'mobile') ||
            'Phone unavailable';
        const website = safeTag(tags, 'website') || safeTag(tags, 'contact:website');
        const address = composeAddress(tags);
        const distanceKm = haversineKm(lat, lon, latitude, longitude);
        const specialization = inferSpecialization(tags, specializationFallback);

        const amenity = safeTag(tags, 'amenity').toLowerCase();
        const healthcare = safeTag(tags, 'healthcare').toLowerCase();
        const isHospital = amenity === 'hospital' || healthcare === 'hospital';

        mapped.push({
            id,
            name,
            specialization,
            address,
            phone,
            website: website || null,
            latitude,
            longitude,
            distanceKm: Math.round(distanceKm * 10) / 10,
            rating: isHospital ? 4.5 : 4.2,
            reviews: 0,
            experience: isHospital ? 12 : 8,
        });
    }

    return mapped;
};

const sortDoctors = (doctors, sortBy = 'rating', sortOrder = 'desc') => {
    const direction = String(sortOrder).toLowerCase() === 'asc' ? 1 : -1;
    const sorted = [...doctors];
    sorted.sort((a, b) => {
        if (sortBy === 'experience') {
            return (toNumber(a.experience, 0) - toNumber(b.experience, 0)) * direction;
        }
        if (sortBy === 'distance') {
            return (toNumber(a.distanceKm, Number.MAX_SAFE_INTEGER) - toNumber(b.distanceKm, Number.MAX_SAFE_INTEGER)) * direction;
        }
        return (toNumber(a.rating, 0) - toNumber(b.rating, 0)) * direction;
    });
    return sorted;
};

const rankDoctorsByRelevance = ({ doctors, area, specialization, symptom }) => {
    const areaText = normalizeText(area);
    const specializationText = normalizeText(specialization);
    const symptomText = normalizeText(symptom);

    const withScore = doctors.map((doc) => {
        let score = 0;
        const name = normalizeText(doc.name);
        const addr = normalizeText(doc.address);
        const spec = normalizeText(doc.specialization);

        if (areaText && (addr.includes(areaText) || name.includes(areaText))) score += 5;
        if (specializationText && (spec.includes(specializationText) || name.includes(specializationText))) score += 4;
        if (symptomText && (name.includes(symptomText) || spec.includes(symptomText) || addr.includes(symptomText))) score += 2;
        if (typeof doc.distanceKm === 'number') score += Math.max(0, 3 - (doc.distanceKm / 5));

        return { ...doc, relevanceScore: Math.round(score * 100) / 100 };
    });

    withScore.sort((a, b) => {
        if (b.relevanceScore !== a.relevanceScore) return b.relevanceScore - a.relevanceScore;
        return toNumber(a.distanceKm, Number.MAX_SAFE_INTEGER) - toNumber(b.distanceKm, Number.MAX_SAFE_INTEGER);
    });

    return withScore;
};

// GET /api/doctors/meta - Get specializations and cities from multiple sources
doctorRouter.get('/meta', async (req, res) => {
    try {
        const specializations = [
            'General Physician',
            'Cardiologist',
            'Neurologist',
            'Orthopedic Surgeon',
            'Dermatologist',
            'Pediatrician',
            'Gynecologist',
            'ENT Specialist',
            'Psychiatrist',
            'Ophthalmologist',
            'Gastroenterologist',
            'Endocrinologist',
        ];
        
        const cities = [
            'Bengaluru',
            'Mumbai',
            'Ahmedabad',
            'Hyderabad',
            'New Delhi',
            'Pune',
            'Chennai',
            'Kolkata',
            'Lucknow',
            'Jaipur',
            'Chandigarh',
            'Vadodara',
        ];
        
        res.json({ 
            specializations,
            locations: cities
        });
    } catch (error) {
        console.error('Error fetching metadata:', error);
        res.status(500).json({ message: 'Error fetching specializations and locations' });
    }
});

// GET /api/doctors/search - Real-time search from OpenStreetMap APIs with nearby areas fallback
doctorRouter.get('/search', async (req, res) => {
    try {
        const { symptom, specialization, location, area, sortBy = 'rating', sortOrder = 'desc' } = req.query;

        const locationValue = location && location !== 'All Locations' ? String(location) : 'India';
        const areaValue = String(area || '').trim();
        const locationQuery = areaValue ? `${areaValue}, ${locationValue}` : locationValue;
        const symptomSpecialties = inferSpecialtiesFromSymptom(symptom);
        const selectedSpecialization = specialization && specialization !== 'All Specializations' ? String(specialization) : '';
        const specializationCandidates = uniqueStrings([
            ...symptomSpecialties,
            selectedSpecialization,
            'General Physician',
        ]);
        const primarySpecialization = specializationCandidates[0] || 'General Physician';
        const radiusMeters = areaValue ? 9000 : 12000;

        const cacheKey = buildDoctorCacheKey({
            location: locationValue,
            area: areaValue,
            specialization: primarySpecialization,
            symptom,
            radius: radiusMeters,
            sortBy,
            sortOrder,
        });

        const cached = getCachedDoctorResults(cacheKey);
        if (cached) {
            return res.json({
                doctors: cached.slice(0, 20),
                total: cached.length,
                source: 'OpenStreetMap cache',
            });
        }

        const geo = await geocodeLocationWithNominatim(locationQuery);
        if (!geo) {
            return res.status(404).json({ message: 'Location not found', doctors: [], total: 0 });
        }

        const combinedSearchTerms = uniqueStrings([
            symptom,
            ...specializationCandidates,
            'doctor',
        ]);

        let doctors = await searchDoctorsWithOverpassRadius({
            lat: geo.lat,
            lon: geo.lon,
            radiusMeters,
            specializationFallback: primarySpecialization,
        });

        if (!doctors.length) {
            for (const searchQuery of combinedSearchTerms) {
                doctors = await searchDoctorsWithNominatim({
                    searchQuery,
                    locationLabel: locationQuery,
                    lat: geo.lat,
                    lon: geo.lon,
                    specializationFallback: primarySpecialization,
                });
                if (doctors.length) break;
            }
        }

        if (!doctors.length && areaValue) {
            doctors = await searchDoctorsWithOverpassRadius({
                lat: geo.lat,
                lon: geo.lon,
                radiusMeters: 25000,
                specializationFallback: primarySpecialization,
            });
        }

        if (areaValue) {
            const maxDistanceKm = 15;
            const areaMatches = doctors.filter((doc) => includesWord(doc.address, areaValue) || includesWord(doc.name, areaValue));
            const nearMatches = doctors.filter((doc) => typeof doc.distanceKm === 'number' && doc.distanceKm <= maxDistanceKm);
            doctors = areaMatches.length > 0 ? areaMatches : nearMatches;
        }

        const symptomAlignedSpecialization = symptomSpecialties.some((item) => normalizeText(item) === normalizeText(selectedSpecialization));

        if (selectedSpecialization && symptomAlignedSpecialization) {
            const target = selectedSpecialization.toLowerCase();
            const strongMatches = doctors.filter((doc) => String(doc.specialization || '').toLowerCase().includes(target));
            if (strongMatches.length >= 3) {
                doctors = strongMatches;
            }
        }

        let isNearbyAreaResult = false;
        
        // Progressive radius expansion for nearby areas
        if (!doctors.length) {
            const radiusSteps = [40000, 60000, 100000];
            for (const radiusMeters of radiusSteps) {
                doctors = await searchDoctorsWithOverpassRadius({
                    lat: geo.lat,
                    lon: geo.lon,
                    radiusMeters,
                    specializationFallback: primarySpecialization,
                });

                if (doctors.length) {
                    isNearbyAreaResult = true;
                    break;
                }

                if (!doctors.length) {
                    for (const searchQuery of combinedSearchTerms) {
                        doctors = await searchDoctorsWithNominatim({
                            searchQuery,
                            locationLabel: locationValue,
                            lat: geo.lat,
                            lon: geo.lon,
                            specializationFallback: primarySpecialization,
                        });
                        if (doctors.length) {
                            isNearbyAreaResult = true;
                            break;
                        }
                    }
                }
                
                if (doctors.length) break;
            }
        }

        doctors = rankDoctorsByRelevance({
            doctors,
            area: areaValue,
            specialization: selectedSpecialization || symptomSpecialties[0] || '',
            symptom,
        });

        doctors = sortDoctors(doctors, sortBy, sortOrder);
        setCachedDoctorResults(cacheKey, doctors);

        return res.json({
            doctors: doctors.slice(0, 20),
            total: doctors.length,
            source: 'OpenStreetMap real-time',
            locationResolved: geo.displayName,
            nearbyAreaResult: isNearbyAreaResult,
            message: isNearbyAreaResult && doctors.length > 0 
                ? `Found doctors in nearby areas of ${locationValue}. Showing results within 100km.`
                : undefined,
        });
    } catch (error) {
        console.error('Error searching doctors:', error);
        res.status(500).json({ message: 'Error searching doctors' });
    }
});

app.use('/api/doctors', doctorRouter);

// ─── FITNESS & TRACKING (/api/fitness) ──────────────────────────────────────────
const fitnessRouter = express.Router();
fitnessRouter.use(authMiddleware);

// Get fitness dashboard data (aggregated from health records)
fitnessRouter.get('/dashboard', async(req, res) => {
    try {
        const now = new Date();
        const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
        const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

        const allData = await HealthData.find({ userId: req.userId }).sort({ recordedAt: -1 });
        const weekData = allData.filter(d => new Date(d.recordedAt) >= weekAgo);
        const monthData = allData.filter(d => new Date(d.recordedAt) >= monthAgo);

        // Latest values
        const latest = allData[0] || {};

        // Weekly aggregates
        const weeklySteps = weekData.reduce((sum, d) => sum + (d.exerciseMinutes || 0), 0);
        const weeklyCalories = weekData.reduce((sum, d) => sum + ((d.exerciseMinutes || 0) * 7), 0);
        const avgSleep = weekData.length ? (weekData.reduce((sum, d) => sum + (d.sleepHours || 0), 0) / weekData.filter(d => d.sleepHours).length || 0) : 0;
        const avgHeartRate = weekData.length ? (weekData.reduce((sum, d) => sum + (d.heartRate || 0), 0) / weekData.filter(d => d.heartRate).length || 0) : 0;

        // Heart rate trend (last 7 records)
        const heartRateTrend = allData.filter(d => d.heartRate).slice(0, 7).reverse().map(d => ({
            date: d.recordedAt,
            value: d.heartRate,
        }));

        // Sleep chart (last 7 records)
        const sleepChart = allData.filter(d => d.sleepHours).slice(0, 7).reverse().map(d => ({
            date: d.recordedAt,
            value: d.sleepHours,
        }));

        // Exercise trend (last 7 records)
        const exerciseTrend = allData.filter(d => d.exerciseMinutes).slice(0, 7).reverse().map(d => ({
            date: d.recordedAt,
            value: d.exerciseMinutes,
        }));

        // Weight trend
        const weightTrend = allData.filter(d => d.weight).slice(0, 7).reverse().map(d => ({
            date: d.recordedAt,
            value: d.weight,
        }));

        // Water intake trend
        const waterTrend = allData.filter(d => d.waterIntake).slice(0, 7).reverse().map(d => ({
            date: d.recordedAt,
            value: d.waterIntake,
        }));

        // Monthly summary (last 4 weeks)
        const monthlySummary = [];
        for (let i = 0; i < 4; i++) {
            const start = new Date(now - (i + 1) * 7 * 24 * 60 * 60 * 1000);
            const end = new Date(now - i * 7 * 24 * 60 * 60 * 1000);
            const wk = allData.filter(d => { const dt = new Date(d.recordedAt); return dt >= start && dt < end; });
            monthlySummary.push({
                week: `Week ${4 - i}`,
                exerciseMin: wk.reduce((s, d) => s + (d.exerciseMinutes || 0), 0),
                avgSleep: wk.filter(d => d.sleepHours).length ? +(wk.reduce((s, d) => s + (d.sleepHours || 0), 0) / wk.filter(d => d.sleepHours).length).toFixed(1) : 0,
                avgHeartRate: wk.filter(d => d.heartRate).length ? Math.round(wk.reduce((s, d) => s + (d.heartRate || 0), 0) / wk.filter(d => d.heartRate).length) : 0,
            });
        }

        res.json({
            summary: {
                totalExerciseMin: weeklySteps,
                estimatedSteps: weeklySteps * 100,
                caloriesBurned: weeklyCalories,
                avgSleep: +avgSleep.toFixed(1),
                avgHeartRate: Math.round(avgHeartRate),
                currentWeight: latest.weight || null,
                currentWater: latest.waterIntake || null,
            },
            trends: { heartRateTrend, sleepChart, exerciseTrend, weightTrend, waterTrend },
            monthlySummary,
            totalRecords: allData.length,
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Save activity goals
fitnessRouter.post('/goals', async(req, res) => {
    try {
        const { dailySteps, dailyExerciseMin, dailySleep, dailyWater, dailyCalories } = req.body;
        // Store goals in a simple way — using notes field of a health record with a special marker
        const goalData = new HealthData({
            userId: req.userId,
            notes: JSON.stringify({ _type: 'fitness_goal', dailySteps, dailyExerciseMin, dailySleep, dailyWater, dailyCalories }),
            exerciseMinutes: 0,
        });
        await goalData.save();
        res.status(201).json({ message: 'Goals saved', goals: { dailySteps, dailyExerciseMin, dailySleep, dailyWater, dailyCalories } });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get latest goals
fitnessRouter.get('/goals', async(req, res) => {
    try {
        const records = await HealthData.find({ userId: req.userId }).sort({ recordedAt: -1 });
        const goalRecord = records.find(r => {
            try { const p = JSON.parse(r.notes); return p._type === 'fitness_goal'; } catch { return false; }
        });
        if (goalRecord) {
            res.json({ goals: JSON.parse(goalRecord.notes) });
        } else {
            res.json({ goals: { dailySteps: 10000, dailyExerciseMin: 30, dailySleep: 8, dailyWater: 2.5, dailyCalories: 300 } });
        }
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Log manual activity
fitnessRouter.post('/log', async(req, res) => {
    try {
        const { steps, exerciseMinutes, caloriesBurned, activityType } = req.body;
        const data = new HealthData({
            userId: req.userId,
            exerciseMinutes: exerciseMinutes || 0,
            notes: `Activity: ${activityType || 'General'} | Steps: ${steps || 0} | Calories: ${caloriesBurned || 0}`,
        });
        await data.save();

        // Update the latest health data record
        await updateLatestHealthData(req.userId, {
            steps: steps || undefined,
            exerciseMinutes: exerciseMinutes || undefined,
            calories: caloriesBurned || undefined,
        });

        res.status(201).json({ message: 'Activity logged', data });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

app.use('/api/fitness', fitnessRouter);

// ─── EMERGENCY CONTACTS (/api/emergency) ────────────────────────────────────────
const emergencyRouter = express.Router();
emergencyRouter.use(authMiddleware);

// In-memory store per user (persisted in DB via HealthData notes)
const NEARBY_HOSPITALS = [
    { name: 'City General Hospital', address: '100 Medical Center Dr, New York, NY 10001', phone: '(555) 100-2000', type: 'General', distance: '0.8 mi', emergency: true },
    { name: 'St. Mary\'s Medical Center', address: '250 Healthcare Ave, New York, NY 10002', phone: '(555) 200-3000', type: 'Multi-Specialty', distance: '1.2 mi', emergency: true },
    { name: 'Metro Heart Institute', address: '400 Cardiac Blvd, New York, NY 10003', phone: '(555) 300-4000', type: 'Cardiac', distance: '2.1 mi', emergency: true },
    { name: 'Children\'s Wellness Hospital', address: '600 Pediatric Ln, New York, NY 10004', phone: '(555) 400-5000', type: 'Pediatric', distance: '2.8 mi', emergency: true },
    { name: 'Sunrise Community Clinic', address: '800 Wellness St, New York, NY 10005', phone: '(555) 500-6000', type: 'Clinic', distance: '3.5 mi', emergency: false },
    { name: 'National Trauma Center', address: '1000 Emergency Rd, New York, NY 10006', phone: '(555) 600-7000', type: 'Trauma', distance: '4.0 mi', emergency: true },
];

const AMBULANCE_NUMBERS = [
    { country: 'India', number: '102', label: 'Ambulance' },
    { country: 'India', number: '108', label: 'Emergency Medical' },
    { country: 'USA', number: '911', label: 'Emergency Services' },
    { country: 'UK', number: '999', label: 'Emergency Services' },
    { country: 'EU', number: '112', label: 'European Emergency' },
    { country: 'India', number: '112', label: 'Unified Emergency' },
];

// Get contacts
emergencyRouter.get('/contacts', async(req, res) => {
    try {
        const records = await HealthData.find({ userId: req.userId }).sort({ recordedAt: -1 });
        const contacts = [];
        for (const r of records) {
            try {
                const parsed = JSON.parse(r.notes);
                if (parsed._type === 'emergency_contact') {
                    contacts.push({...parsed, _id: r._id });
                }
            } catch {}
        }
        res.json({ contacts });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Add contact
emergencyRouter.post('/contacts', async(req, res) => {
    try {
        const { name, phone, relation } = req.body;
        if (!name || !phone) {
            return res.status(400).json({ message: 'Name and phone are required' });
        }
        const data = new HealthData({
            userId: req.userId,
            notes: JSON.stringify({ _type: 'emergency_contact', name, phone, relation: relation || 'Other' }),
            exerciseMinutes: 0,
        });
        await data.save();
        res.status(201).json({ message: 'Contact added', contact: { _id: data._id, name, phone, relation: relation || 'Other' } });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Delete contact
emergencyRouter.delete('/contacts/:id', async(req, res) => {
    try {
        await HealthData.deleteOne({ _id: req.params.id, userId: req.userId });
        res.json({ message: 'Contact deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get hospitals and ambulance numbers
emergencyRouter.get('/info', (req, res) => {
    res.json({ hospitals: NEARBY_HOSPITALS, ambulanceNumbers: AMBULANCE_NUMBERS });
});

app.use('/api/emergency', emergencyRouter);

// ─── GENERAL ENDPOINTS ──────────────────────────────────────────────────────────
app.get('/api/status', (req, res) => {
    res.status(200).json({
        message: 'Server is running',
        database: isDatabaseConnected() ? 'Connected' : 'Disconnected',
        timestamp: new Date().toISOString(),
    });
});

app.get('/api/health/check', (req, res) => {
    res.status(200).json({
        message: 'Server is running',
        database: isDatabaseConnected() ? 'Connected' : 'Disconnected',
        timestamp: new Date().toISOString(),
    });
});

// ─── SERVE CLIENT FRONTEND ──────────────────────────────────────────────────────
// After building the client (npm run build in client/), serve the static files
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDistPath));

// SPA catch-all: any non-API route serves the client's index.html
app.get('*', (req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ message: 'Something went wrong', error: err.message });
});

// ─── START SERVER ───────────────────────────────────────────────────────────────
const SERVER_PORT = Number(process.env.BACKEND_PORT || process.env.PORT) || 5000;

const server = app.listen(SERVER_PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${SERVER_PORT}`);
    console.log(`📡 API Health Check: http://localhost:${SERVER_PORT}/api/health/check`);
    console.log(`\n✅ Backend is ready!\n`);
});

server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
        console.error(`❌ Port ${SERVER_PORT} is already in use. Set BACKEND_PORT (and match Vite proxy) or free this port.`);
    } else {
        console.error('❌ Failed to start backend:', error.message);
    }
    process.exit(1);
});

export default app;