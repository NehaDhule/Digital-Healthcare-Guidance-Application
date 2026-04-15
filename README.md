# Digital Health Guidance Platform

A full-stack MERN application providing non-diagnostic health guidance and wellness tracking.

## Features

- **User Authentication**: JWT-based registration and login
- **Health Data Tracking**: Record physical measurements, vital signs, and lifestyle metrics
- **Personalized Guidance**: AI-generated wellness recommendations based on recorded data
- **Profile Management**: Update user information and preferences
- **Responsive Design**: Modern, clean UI for all devices

## Tech Stack

### Frontend
- React 18 with Vite
- Axios for API calls
- React Context API for state management
- Modern CSS with responsive design

### Backend
- Node.js & Express
- MongoDB with Mongoose
- JWT authentication
- MVC architecture

### Database
- MongoDB (Atlas recommended)

## Project Structure

```
digital_health_app/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── pages/          # Page components
│   │   ├── services/       # API services
│   │   ├── context/        # React context
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── App.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── server/                 # Express backend
│   ├── config/             # Configuration files
│   ├── controllers/        # Request handlers
│   ├── models/             # Mongoose schemas
│   ├── routes/             # API routes
│   ├── middleware/         # Custom middleware
│   ├── index.js            # Entry point
│   └── package.json
│
├── .env.example            # Environment variables template
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites
- Node.js (v14 or higher)
- MongoDB account
- npm or yarn

### Setup Instructions

#### 1. Backend Setup

```bash
cd server
cp ../.env.example .env
npm install
```

Update `.env` with your MongoDB URI and JWT secret:
```
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/digital_health
JWT_SECRET=your_jwt_secret_key_here
PORT=5000
```

Start the backend server:
```bash
npm run dev
```

The server runs on `http://localhost:5000`

#### 2. Frontend Setup

```bash
cd client
npm install
npm run dev
```

The frontend runs on `http://localhost:3000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user (protected)
- `PUT /api/auth/profile` - Update profile (protected)

### Health Data
- `POST /api/health/data` - Record health data (protected)
- `GET /api/health/data` - Get all health data (protected)
- `GET /api/health/latest` - Get latest health data (protected)
- `GET /api/health/guidance` - Get wellness guidance (protected)
- `DELETE /api/health/data/:id` - Delete health record (protected)

## Usage

1. **Register**: Create a new account with email and password
2. **Record Data**: Log your health metrics (weight, blood pressure, sleep, etc.)
3. **View Guidance**: Get personalized wellness recommendations based on your data
4. **Manage Profile**: Update your personal information

## Health Guidance

The platform provides general wellness recommendations based on:
- Sleep patterns (7-9 hours recommended)
- Physical activity (150+ minutes weekly)
- Hydration (8-10 glasses daily)
- BMI calculation and weight assessment
- Vital signs monitoring
- Symptom tracking

⚠️ **Disclaimer**: This is for informational purposes only and is NOT a substitute for professional medical advice. Always consult with a qualified healthcare provider for diagnosis and treatment.

## Development

### Backend Architecture

The backend follows the **MVC (Model-View-Controller)** pattern:

- **Models**: Define MongoDB schemas (User, HealthData)
- **Controllers**: Handle business logic (authController, healthController)
- **Routes**: Define API endpoints (authRoutes, healthRoutes)
- **Middleware**: Handle authentication and validation

### Frontend Architecture

- **Components**: Reusable UI components (Navigation)
- **Pages**: Full-page components (Login, Dashboard, etc.)
- **Services**: API communication (authService, healthService)
- **Context**: Global state management (AuthContext)

## Environment Variables

### Backend (.env)
```
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
PORT=5000
```

### Frontend (.env)
```
VITE_API_URL=http://localhost:5000
```

## Security Features

- JWT token-based authentication
- Password hashing with bcryptjs
- Protected API routes
- Input validation
- CORS configuration

## Future Enhancements

- [ ] Email verification
- [ ] Password reset functionality
- [ ] Health data export (PDF/CSV)
- [ ] Advanced analytics and charts
- [ ] Integration with wearable devices
- [ ] Mobile app version
- [ ] Doctor consultation scheduling
- [ ] Medication tracking

## Contributing

This is a demonstration project. Feel free to fork and modify for your needs.

## License

ISC

## Support

For issues and questions, please create an issue in the repository.

---

**Health Disclaimer**: This application provides general wellness information only. It is not intended to diagnose, treat, cure, or prevent any medical condition. Always consult a healthcare professional before making health decisions.
