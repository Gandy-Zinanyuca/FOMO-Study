/**
 * FOMO Study - Enhanced Backend Server with WebSocket Diagnostics
 * Manages timers, HRV data, and communication between participant and experimenter
 *
 * IMPROVEMENTS:
 * - Runs on port 8080 (more likely to be open on university networks)
 * - Extensive WebSocket debugging and logging
 * - Diagnostic endpoints to test connectivity
 * - Better error messages for connection failures
 *
 * Run with: node server-enhanced.js
 * Access: http://localhost:8080
 */

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

// Initialize Express app
const app = express();
const server = http.createServer(app);

// WebSocket setup with error handling
const wss = new WebSocket.Server({
  server,
  // These settings help with network compatibility
  perMessageDeflate: false,  // Disable compression for compatibility
  clientTracking: true,
  maxPayload: 100 * 1024 * 1024  // 100MB max message size
});

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(__dirname));

// Configuration - try port 8080 first (more open on university networks)
const CONFIG = {
  PORT: process.env.PORT || 8080,  // Allow override via environment variable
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

// WebSocket connection tracking for diagnostics
const wsConnections = {
  totalAttempts: 0,
  successfulConnections: 0,
  failedConnections: 0,
  activeConnections: 0
};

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
    this.wsConnected = false;
    this.participantConnected = false;
    this.experimenterConnected = false;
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
app.post('/api/session/create', async (req, res) => {
  const sessionId = `USER_${Date.now()}`;
  const session = new Session(sessionId);
  sessions.set(sessionId, session);

  console.log(`[${sessionId}] Session created`);

  // Notify serial bridge of new session
  try {
    await axios.post('http://localhost:3001/api/session/notify', {
      sessionId: sessionId
    });
    console.log(`[${sessionId}] Serial bridge notified`);
  } catch (error) {
    console.warn(`[${sessionId}] Could not notify serial bridge: ${error.message}`);
  }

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
    phaseData: session.data,
    wsConnected: session.wsConnected,
    participantConnected: session.participantConnected,
    experimenterConnected: session.experimenterConnected
  });
});

// Validate HRV data quality
function validateHRVData(hr, rmssd) {
  /**
   * Validate HRV measurements to detect sensor errors
   * Returns: { valid: boolean, reason: string }
   */
  if (!hr || hr === 0) {
    return { valid: false, reason: 'No heart rate detected' };
  }
  if (hr < 40 || hr > 200) {
    return { valid: false, reason: 'Heart rate out of biological range: ' + hr };
  }
  if (!rmssd || rmssd === 0) {
    return { valid: false, reason: 'No beat variability detected (RMSSD=0)' };
  }
  if (rmssd < 3) {
    return { valid: false, reason: 'Very weak signal (RMSSD=' + rmssd + ')' };
  }
  return { valid: true, reason: 'Valid measurement' };
}

// Record HRV data
app.post('/api/hrv/:sessionId', (req, res) => {
  const session = sessions.get(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const { phase, hr, rmssd } = req.body;

  // Validate data quality
  const validation = validateHRVData(hr, rmssd);

  if (phase && session.data[phase]) {
    // Only record valid data
    if (validation.valid) {
      session.addHRVData(phase, { hr, rmssd });
      console.log(`[${req.params.sessionId}] Valid HRV data recorded: HR=${hr}, RMSSD=${rmssd}`);
    } else {
      console.warn(`[${req.params.sessionId}] Invalid HRV data rejected: ${validation.reason}`);
    }

    // Always broadcast to experimenter (so they see the issue)
    broadcastToSession(req.params.sessionId, {
      type: 'hrv_update',
      phase: phase,
      hr: hr,
      rmssd: rmssd,
      valid: validation.valid,
      validationReason: validation.reason,
      timestamp: new Date().toISOString()
    });
  }

  res.json({
    success: true,
    dataValid: validation.valid,
    validationReason: validation.reason
  });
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
    case 'phase_start':
      // Notify serial bridge about phase change
      try {
        axios.post('http://localhost:3001/api/phase/' + req.params.sessionId + '/start/' + data.phase, {})
          .then(() => console.log(`[${req.params.sessionId}] Serial bridge notified of phase change: ${data.phase}`))
          .catch(err => console.warn(`Could not notify serial bridge: ${err.message}`));
      } catch (error) {
        console.warn(`Error notifying serial bridge: ${error.message}`);
      }
      break;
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

// WebSocket handling with extensive diagnostics
wss.on('connection', (ws) => {
  wsConnections.totalAttempts++;
  wsConnections.activeConnections++;

  console.log(`
╔═══════════════════════════════════════════╗
║      🔌 WebSocket Connection Received      ║
╚═══════════════════════════════════════════╝
Total attempts: ${wsConnections.totalAttempts}
Active connections: ${wsConnections.activeConnections}
Ready state: ${ws.readyState} (1=OPEN)
URL: ${ws.url || 'Not available'}
Protocol: ${ws.protocol || 'Not specified'}
  `);

  let clientSessionId = null;
  let clientType = null;

  ws.on('message', (message) => {
    try {
      const msg = JSON.parse(message);
      console.log(`📩 WS Message [${clientSessionId || 'unknown'}]:`, msg.type);

      if (msg.type === 'register') {
        clientSessionId = msg.sessionId;
        clientType = msg.clientType; // 'participant' or 'experimenter'

        console.log(`✓ Registering ${clientType} for session ${clientSessionId}`);

        const session = sessions.get(clientSessionId);
        if (session) {
          if (clientType === 'participant') {
            session.participantConnected = true;
          } else if (clientType === 'experimenter') {
            session.experimenterConnected = true;
          }
          session.wsConnected = true;
        }

        if (!wsClients.has(clientSessionId)) {
          wsClients.set(clientSessionId, {});
        }

        wsClients.get(clientSessionId)[clientType] = ws;

        console.log(`[${clientSessionId}] ${clientType} connected`);

        ws.send(JSON.stringify({
          type: 'registered',
          success: true,
          clientType: clientType,
          timestamp: new Date().toISOString()
        }));

        wsConnections.successfulConnections++;
      }
    } catch (error) {
      console.error('❌ WebSocket message error:', error);
      console.error('   Raw message:', message.substring(0, 100));
    }
  });

  ws.on('close', () => {
    wsConnections.activeConnections--;
    if (clientSessionId) {
      console.log(`⏹️ [${clientSessionId}] ${clientType || 'unknown'} disconnected`);
      const session = sessions.get(clientSessionId);
      if (session) {
        if (clientType === 'participant') {
          session.participantConnected = false;
        } else if (clientType === 'experimenter') {
          session.experimenterConnected = false;
        }
        if (!session.participantConnected && !session.experimenterConnected) {
          session.wsConnected = false;
        }
      }
    } else {
      console.log('WebSocket closed (client not registered)');
    }
  });

  ws.on('error', (error) => {
    console.error('❌ WebSocket error:', error.message);
    wsConnections.failedConnections++;
  });

  ws.on('pong', () => {
    console.log(`💓 Pong received from ${clientSessionId || 'unknown'}`);
  });
});

// Helper function to broadcast to session clients
function broadcastToSession(sessionId, message) {
  const clients = wsClients.get(sessionId);
  if (!clients) {
    console.warn(`[${sessionId}] No clients connected to broadcast to`);
    return;
  }

  const msgStr = JSON.stringify(message);

  if (clients.participant) {
    try {
      clients.participant.send(msgStr);
      console.log(`[${sessionId}] → Participant: ${message.type}`);
    } catch (error) {
      console.error(`[${sessionId}] Error sending to participant:`, error.message);
    }
  }

  if (clients.experimenter) {
    try {
      clients.experimenter.send(msgStr);
      console.log(`[${sessionId}] → Experimenter: ${message.type}`);
    } catch (error) {
      console.error(`[${sessionId}] Error sending to experimenter:`, error.message);
    }
  }
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    activeSessions: sessions.size,
    activeWSConnections: wsConnections.activeConnections,
    wsStats: {
      totalAttempts: wsConnections.totalAttempts,
      successfulConnections: wsConnections.successfulConnections,
      failedConnections: wsConnections.failedConnections
    }
  });
});

// WebSocket diagnostic endpoint
app.get('/api/ws-diagnostic', (req, res) => {
  res.json({
    wsStatus: 'WebSocket server is running',
    port: CONFIG.PORT,
    wsUrl: `ws://localhost:${CONFIG.PORT}`,
    serverTime: new Date().toISOString(),
    stats: wsConnections,
    activeSessions: Array.from(sessions.entries()).map(([id, session]) => ({
      sessionId: id,
      participantConnected: session.participantConnected,
      experimenterConnected: session.experimenterConnected,
      currentPhase: session.currentPhase,
      createdAt: new Date(session.createdAt).toISOString()
    }))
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

// Start server - Listen on all network interfaces (0.0.0.0) so remote devices can connect
const getLocalIP = () => {
  const interfaces = require('os').networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // Skip internal and non-IPv4 addresses
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '10.20.32.49';
};

const localIP = getLocalIP();

server.listen(CONFIG.PORT, '0.0.0.0', () => {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║   FOMO Study - ENHANCED Backend Server (WebSocket Debugging)   ║
╚═══════════════════════════════════════════════════════════════╝

🚀 Server running on http://localhost:${CONFIG.PORT}
🌐 Remote access: http://${localIP}:${CONFIG.PORT}

📡 WebSocket URL: ws://${localIP}:${CONFIG.PORT}

⚙️  Configuration:
   - Port: ${CONFIG.PORT} (try port 8080 first on university networks)
   - Baseline duration: ${CONFIG.BASELINE_DURATION}s
   - Math duration: ${CONFIG.MATH_DURATION}s
   - Social media duration: ${CONFIG.SOCIAL_MEDIA_DURATION}s
   - Data directory: ${CONFIG.DATA_DIR}

🔗 API Endpoints:
   - POST   /api/session/create                 Create new session
   - GET    /api/session/:id                    Get session info
   - POST   /api/hrv/:sessionId                 Record HRV data
   - POST   /api/phase/:sessionId/start/:phase  Start phase
   - POST   /api/alert/:sessionId               Send alert
   - POST   /api/event/:sessionId               Record event
   - GET    /api/session/:id/data               Get session data
   - POST   /api/session/:id/export             Export data
   - GET    /api/health                         Health check
   - GET    /api/ws-diagnostic                  WebSocket diagnostics

🧪 Diagnostic Tools:
   Open http://${localIP}:${CONFIG.PORT}/api/ws-diagnostic to check connection status

Press Ctrl+C to stop
  `);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');

  // Close all WebSocket connections
  wss.clients.forEach((ws) => {
    ws.close(1000, 'Server shutting down');
  });

  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

// Periodic health check log
setInterval(() => {
  const sessionCount = sessions.size;
  const activeConnections = wsConnections.activeConnections;
  console.log(`📊 [Status] Sessions: ${sessionCount}, Active WS: ${activeConnections}, Success rate: ${wsConnections.totalAttempts > 0 ? (wsConnections.successfulConnections / wsConnections.totalAttempts * 100).toFixed(1) : 'N/A'}%`);
}, 30000);
