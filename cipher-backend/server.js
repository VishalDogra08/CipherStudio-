const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 8080;
// IMPORTANT: Update this URI if your MongoDB is hosted elsewhere or uses credentials
const MONGODB_URI = 'mongodb+srv://dogravishalsingh76_db_user:fAAN0NmSFIoTEvnq@cluster0.e1e77qf.mongodb.net/?appName=Cluster0';

// --- Middleware Setup ---
app.use(cors()); // Allow all origins for development
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// --- MongoDB Connection ---
// FIX 1: Removed deprecated 'useNewUrlParser' and 'useUnifiedTopology'
mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 5000 // Timeout after 5s instead of 30s
})
    .then(() => console.log('MongoDB successfully connected.'))
    .catch(err => console.error('MongoDB connection error:', err.message));

// --- Schemas ---

// 1. Project Schema (Stores the code for each unique user/app combination)
const ProjectSchema = new mongoose.Schema({
    userId: { type: String, required: true }, // The unique ID of the authenticated user
    appId: { type: String, required: true },   // The unique ID of the project space (e.g., 'cipherstudio-v1')
    files: { type: String, required: true },   // Stringified JSON of the project files
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

// FIX 2: Correctly define the compound unique index
ProjectSchema.index({ userId: 1, appId: 1 }, { unique: true });

const Project = mongoose.model('Project', ProjectSchema);

// 2. User Schema (NEW: Stores usernames and passwords for authentication)
const UserSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    // NOTE: In a production app, the password MUST be hashed using bcrypt or similar!
    createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', UserSchema);

// --- API Routes ---

// --- Authentication Routes ---

// POST /api/auth/register: Creates a new user
app.post('/api/auth/register', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: 'Username and password are required.' });
    }

    try {
        // Check if user already exists
        let user = await User.findOne({ username });
        if (user) {
            return res.status(409).json({ message: 'User already exists.' });
        }

        // Create new user (Password is NOT hashed for this demo)
        user = new User({ username, password });
        await user.save();

        // Return the unique MongoDB _id as the userId for the frontend
        res.status(201).json({
            message: 'User registered successfully. Logged in automatically.',
            userId: user._id.toString(),
            username: user.username
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: 'Server error during registration.' });
    }
});

// POST /api/auth/login: Authenticates an existing user
app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: 'Username and password are required.' });
    }

    try {
        const user = await User.findOne({ username });
        if (!user) {
            return res.status(401).json({ message: 'User not found.' });
        }

        // Check password (Simple string comparison for demo)
        if (user.password !== password) {
            return res.status(401).json({ message: 'Incorrect password.' });
        }

        // Login successful. Return the unique MongoDB _id.
        res.status(200).json({
            message: 'Login successful.',
            userId: user._id.toString(),
            username: user.username
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error during login.' });
    }
});


// --- Project Persistence Routes (Now require userId) ---

// POST /api/project - Saves or creates a project state
app.post('/api/project', async (req, res) => {
    // The userId is now provided by the authenticated frontend
    const { userId, appId, files } = req.body;

    if (!userId || !appId || !files) {
        return res.status(400).json({ message: 'Missing userId, appId, or files in request body.' });
    }

    try {
        const update = {
            userId: userId,
            appId: appId,
            files: files,
            updatedAt: Date.now()
        };

        // Find the project by the unique compound key and update/insert (upsert: true)
        const result = await Project.findOneAndUpdate(
            { userId: userId, appId: appId },
            update,
            { new: true, upsert: true }
        );

        res.status(200).json({ message: 'Project saved successfully.', project: result });
    } catch (error) {
        console.error('Project save error:', error);
        res.status(500).json({ message: 'Server error while saving project.' });
    }
});

// GET /api/project/:userId/:appId - Loads a project state
app.get('/api/project/:userId/:appId', async (req, res) => {
    const { userId, appId } = req.params;

    try {
        const project = await Project.findOne({ userId, appId });

        if (!project) {
            // Return 404 to signal the frontend to initialize with default files
            return res.status(404).json({ message: 'Project not found for this user/app.' });
        }

        // The project.files is the stringified JSON
        res.status(200).json({
            userId: project.userId,
            appId: project.appId,
            files: project.files,
            updatedAt: project.updatedAt
        });

    } catch (error) {
        console.error('Project load error:', error);
        res.status(500).json({ message: 'Server error while loading project.' });
    }
});


app.listen(PORT, () => {
    // Use backticks (`) here to allow the ${PORT} variable to work
    console.log(`Server is running on http://localhost:${PORT}`);

    // Use regular quotes (' or ") for simple strings
    console.log('--- API Endpoints ---');
    console.log('POST /api/auth/register (New User)');
    console.log('POST /api/auth/login (Existing User)');
    console.log('POST /api/project (Save Code)');
    console.log('GET  /api/project/:userId/:appId (Load Code)');
});