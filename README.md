# CleanMap - Garbage Solution

CleanMap is a smart waste management platform that empowers citizens to report garbage issues, learn about responsible waste management, and communicate with municipal authorities.

## Features

### Citizen Features
- **Landing Page**: Introduction to the platform
- **Registration & Login**: Secure user authentication
- **User Profile**: Personal information and complaint history
- **Photo Capture/Upload**: Report garbage with images
- **GPS Location**: Automatic location detection with manual fallback
- **Waste Category & Severity**: Categorize complaints appropriately
- **Complaint History**: Track submitted reports
- **Live Map**: View reported issues in real-time
- **Community Feed**: Share and discuss waste management topics
- **Awareness Articles**: Educational content in Hindi and English
- **Notifications**: Get updates on complaint status
- **Eco Points & Leaderboard**: Gamification for community participation

### Admin Features
- **Role-based Dashboard**: Administrative controls
- **Report Verification**: Validate citizen submissions
- **Report Filtering**: Sort and filter complaints
- **Map Clustering & Heatmap**: Visualize waste distribution
- **Jurisdiction Assignment**: Assign to appropriate authorities
- **Cleaning Teams**: Manage response teams
- **Status Tracking**: Monitor complaint resolution progress
- **Before/After Photos**: Document cleanup efforts
- **Analytics & CSV Export**: Data insights and reporting

## Tech Stack

### Frontend
- React with Vite
- Tailwind CSS for styling
- Framer Motion for animations
- Leaflet for map integration
- Recharts for data visualization

### Backend
- Node.js with Express
- MongoDB with Mongoose
- JWT for authentication
- bcrypt for password hashing
- Multer for file uploads
- Nodemailer for email notifications

### AI Integration
- Ollama for generating social media captions and formal emails
- Mock adapters for testing without real API calls

## Project Structure

```
cleanmap/
├── client/              # Frontend React application
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── assets/
│   │   └── App.jsx
│   └── vite.config.js
├── server/              # Backend Node.js application
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── config/
│   ├── utils/
│   └── server.js
├── .env.example
├── .gitignore
└── PROJECT_PLAN.md
```

## Getting Started

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn
- MongoDB instance

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd cleanmap
```

2. Install dependencies for both client and server:
```bash
# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

3. Set up environment variables:
```bash
# Copy the example .env file
cp .env.example .env
```

4. Start the development servers:
```bash
# Start the backend server
cd server
npm run dev

# Start the frontend development server
cd ../client
npm run dev
```

## Development Phases

### Phase 1: Setup and Authentication (Completed)
- Project structure initialization
- React frontend with Vite setup
- Tailwind CSS configuration
- Backend Express server setup
- User authentication system
- MongoDB connection

### Phase 2: Garbage Reporting System
- Complaint reporting forms
- GPS location capture
- Photo upload functionality
- Submission workflow

### Phase 3: Map Integration
- Leaflet integration with OpenStreetMap
- Verified report display
- Filtering and clustering
- Marker popups

### Phase 4: Admin Portal
- Dashboard creation
- Report verification system
- Status management
- Administrative controls

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a pull request

## License

This project is licensed under the MIT License.

## Acknowledgments

- Built with React, Node.js, and MongoDB
- Inspired by community waste management initiatives