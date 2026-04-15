import mongoose from 'mongoose';
import bcryptjs from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const userSchema = new mongoose.Schema({
    name: String,
    email: { type: String, unique: true, lowercase: true },
    password: String,
    authProvider: { type: String, default: 'local' },
    role: { type: String, default: 'user' },
    isActive: { type: Boolean, default: true },
    profileCompleted: { type: Boolean, default: false },
    age: Number,
    gender: String,
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

async function setupAdmin() {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Connected to MongoDB');

        const adminEmail = 'admin@gmail.com';
        const adminPassword = 'Admin@123';

        // Check if admin already exists
        const existing = await User.findOne({ email: adminEmail });
        if (existing) {
            console.log('⚠️ Admin account already exists with email:', adminEmail);
            console.log('Role:', existing.role);
            await mongoose.connection.close();
            process.exit(0);
        }

        // Hash password
        const salt = await bcryptjs.genSalt(10);
        const hashedPassword = await bcryptjs.hash(adminPassword, salt);

        // Create admin user
        const admin = new User({
            name: 'Admin User',
            email: adminEmail,
            password: hashedPassword,
            authProvider: 'local',
            age: 30,
            gender: 'Male',
            role: 'admin',
            isActive: true,
            profileCompleted: true
        });

        await admin.save();
        console.log('✅ Admin account created successfully!');
        console.log('\n📋 Login Credentials:');
        console.log('   Email: admin@gmail.com');
        console.log('   Admin Password: Admin@123');
        console.log('\n✅ You can now login with Admin Login button');

        await mongoose.connection.close();
        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }
}

setupAdmin();