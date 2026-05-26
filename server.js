/**
 * FOMO Study - Backend Server
 * Manages timers, HRV data, and communication between participant and experimenter
 *
 * Run with: node server.js
 * Access: http://localhost:3000
 */

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

// Initialize Express app
const app = express();
const server = http.createServer(app);

// WebSocket setup
const wss = new WebSocket.Server({ server });

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(__dirname));

// Configuration
const CONFIG = {
  PORT: 3000,
  BASELINE_DURATION: 120,
  MATH_DURATION: 120,
  SOCIAL_MEDIA_DURATION: 300,
  DATA_DIR: path.join(__dirname, 'data')
};

// Ensure data directory exists
if (!fs.existsSync(CONFIG.DATA_DIR)) {
  fs.mkdirSync(CONFIG.DATA_DIR);
}

// State management
const sessions = new Map();
const wsClients = new Map();

// Session class
class Session {
  constructor(id) {
    this.id = id;
    this.createdAt = Date.now();
    this.currentPhase = null;
    this.phaseStartTime = null;
    this.phaseTimers = {};
    this.data = {
      baseline: [],
      math: [],
      social_media: []
    };
    this.mathAnswers = null;
    this.questionnaire = null;
    this.notes = '';
  }

  startPhase(phase, duration) {
    this.currentPhase = phase;
    this.phaseStartTime = Date.now();

    // Clear any existing timer
    if (this.phaseTimers[phase]) {
      clearInterval(this.phaseTimers[phase]);
    }

    // Log phase start
    console.log(`[${this.id}] Phase started: ${phase} (${duration}s)`);

    // Set timer for auto-completion
    this.phaseTimers[phase] = setTimeout(() => {
      this.completePhase(phase);
    }, duration * 1000);

    // Broadcast to connected clients
    broadcastToSession(this.id, {
      type: 'phase_started',
      phase: phase,
      duration: duration,
      timestamp: new Date().toISOString()
    });
  }

  completePhase(phase) {
    const duration = Date.now() - this.phaseStartTime;
    console.log(`[${this.id}] Phase completed: ${phase} (${(duration / 1000).toFixed(1)}s)`);

    // Broadcast completion
    broadcastToSession(this.id, {
      type: 'phase_completed',
      phase: phase,
      duration: duration,
      timestamp: new Date().toISOString()
    });

    // Determine next phase
    const phaseOrder = ['baseline', 'math', 'social_media'];
    const currentIndex = phaseOrder.indexOf(phase);
    if (currentIndex < phaseOrder.length - 1) {
      const nextPhase = phaseOrder[currentIndex + 1];
      console.log(`[${this.id}] Next phase available: ${nextPhase}`);
    }

    this.currentPhase = null;
  }

  addHRVData(phase, hrv) {
    if (this.data[phase]) {
      this.data[phase].push({
        timestamp: Date.now(),
        ...hrv
      });
    }
  }

  saveToFile() {
    const filename = path.join(CONFIG.DATA_DIR, `${this.id}_${Date.now()}.json`);
    fs.writeFileSync(filename, JSON.stringify({
      session: {
        id: this.id,
        createdAt: this.createdAt,
        duration: Date.now() - this.createdAt
      },
      data: this.data,
      responses: {
        mathAnswers: this.mathAnswers,
        questionnaire: this.questionnaire
      },
      notes: this.notes
    }, null, 2));

    console.log(`[${this.id}] Data saved to ${filename}`);
    return filename;
  }
}

// HTTP Routes

// Serve static files
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'participant.html'));
});

// Create new session
app.post('/api/session/create', (req, res) => {
  const sessionId = `USER_${Date.now()}`;
  const session = new Session(sessionId);
  sessions.set(sessionId, session);

  console.log(`[${sessionId}] Session created`);

  res.json({
    success: true,
    sessionId: sessionId,
    config: CONFIG
  });
});

// Get session info
app.get('/api/session/:id', (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  res.json({
    sessionId: session.id,
    currentPhase: session.currentPhase,
    createdAt: session.createdAt,
    phaseData: session.data
  });
});

// Record HRV data
app.post('/api/hrv/:sessionId', (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const { phase, hr, rmssd } = req.body;

  if (phase && session.data[phase]) {
    session.addHRVData(phase, { hr, rmssd });

    // Broadcast to experimenter dashboard
    broadcastToSession(req.params.sessionId, {
      type: 'hrv_update',
      phase: phase,
      hr: hr,
      rmssd: rmssd,
      timestamp: new Date().toISOString()
    });
  }

  res.json({ success: true });
});

// Start phase
app.post('/api/phase/:sessionId/start/:phase', (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const phase = req.params.phase;
  const duration = CONFIG[`${phase.toUpperCase()}_DURATION`] || 120;

  session.startPhase(phase, duration);

  res.json({
    success: true,
    phase: phase,
    duration: duration,
    startTime: Date.now()
  });
});

// Send alert to participant
app.post('/api/alert/:sessionId', (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  broadcastToSession(req.params.sessionId, {
    type: 'alert',
    action: 'vibrate_and_sound',
    timestamp: new Date().toISOString()
  });

  console.log(`[${req.params.sessionId}] Alert sent`);

  res.json({ success: true });
});

// Record event
app.post('/api/event/:sessionId', (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const { action, data } = req.body;

  console.log(`[${req.params.sessionId}] Event: ${action}`, data);

  // Handle different event types
  switch (action) {
    case 'math_answers':
      session.mathAnswers = data;
      break;
    case 'questionnaire_submit':
      session.questionnaire = data;
      break;
    case 'notes_save':
      session.notes = data;
      break;
  }

  // Broadcast to experimenter
  broadcastToSession(req.params.sessionId, {
    type: 'event',
    action: action,
    data: data,
    timestamp: new Date().toISOString()
  });

  res.json({ success: true });
});

// Get session data
app.get('/api/session/:id/data', (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  res.json({
    sessionId: session.id,
    phaseData: session.data,
    responses: {
      mathAnswers: session.mathAnswers,
      questionnaire: session.questionnaire
    }
  });
});

// Export session data
app.post('/api/session/:id/export', (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const filename = session.saveToFile();

  res.json({
    success: true,
    filename: path.basename(filename),
    message: `Data exported successfully`
  });
});

// WebSocket handling
wss.on('connection', (ws) => {
  console.log('WebSocket client connected');

  ws.on('message', (message) => {
    try {
      const msg = JSON.parse(message);

      if (msg.type === 'register') {
        const sessionId = msg.sessionId;
        const clientType = msg.clientType; // 'participant' or 'experimenter'

        if (!wsClients.has(sessionId)) {
          wsClients.set(sessionId, {});
        }

        wsClients.get(sessionId)[clientType] = ws;

        console.log(`[${sessionId}] ${clientType} connected`);

        ws.send(JSON.stringify({
          type: 'registered',
          success: true,
          clientType: clientType
        }));
      }
    } catch (error) {
      console.error('WebSocket message error:', error);
    }
  });

  ws.on('close', () => {
    console.log('WebSocket client disconnected');
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

// Helper function to broadcast to session clients
function broadcastToSession(sessionId, message) {
  const clients = wsClients.get(sessionId);
  if (!clients) return;

  const msgStr = JSON.stringify(message);

  if (clients.participant) {
    try {
      clients.participant.send(msgStr);
    } catch (error) {
      console.error('Error sending to participant:', error);
    }
  }

  if (clients.experimenter) {
    try {
      clients.experimenter.send(msgStr);
    } catch (error) {
      console.error('Error sending to experimenter:', error);
    }
  }
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    activeSessions: sessions.size
  });
});

// Error handling
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message
  });
});

// Start server
server.listen(CONFIG.PORT, () => {
  console.log(`
╔═══════════════════════════════════════════╗
║   FOMO Study - Backend Server              ║
╚═══════════════════════════════════════════╝

Server running on http://localhost:${CONFIG.PORT}

Configuration:
- Baseline duration: ${CONFIG.BASELINE_DURATION}s
- Math duration: ${CONFIG.MATH_DURATION}s
- Social media duration: ${CONFIG.SOCIAL_MEDIA_DURATION}s
- Data directory: ${CONFIG.DATA_DIR}

API Endpoints:
- POST   /api/session/create                 Create new session
- GET    /api/session/:id                    Get session info
- POST   /api/hrv/:sessionId                 Record HRV data
- POST   /api/phase/:sessionId/start/:phase  Start phase
- POST   /api/alert/:sessionId               Send alert
- POST   /api/event/:sessionId               Record event
- GET    /api/session/:id/data               Get session data
- POST   /api/session/:id/export             Export data
- GET    /api/health                         Health check

Press Ctrl+C to stop
  `);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
