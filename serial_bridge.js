/**
 * FOMO Study - Arduino UNO Serial Bridge
 *
 * Reads HRV data from Arduino UNO (USB Serial)
 * and sends it to the backend server
 *
 * Run alongside main server: node serial_bridge.js
 */

const SerialPort = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');
const axios = require('axios');

// Configuration
const CONFIG = {
  BAUD_RATE: 9600,
  SERVER_URL: 'http://localhost:3000',
  AUTO_DETECT_PORT: true,
  PORTS_TO_TRY: ['COM3', 'COM4', 'COM5', '/dev/ttyUSB0', '/dev/ttyACM0'],
  SESSION_ID: process.argv[2] || null
};

let port = null;
let sessionId = CONFIG.SESSION_ID;
let currentPhase = 'baseline';
let isConnected = false;

// Store the latest active session from main server
let latestSessionId = null;

console.log(`
╔════════════════════════════════════════╗
║   FOMO Study - Arduino UNO Serial       ║
║           Bridge                       ║
╚════════════════════════════════════════╝

Configuration:
- Baud Rate: ${CONFIG.BAUD_RATE}
- Server: ${CONFIG.SERVER_URL}
- Session ID: ${sessionId || 'Will be assigned'}

`);

// Function to find and open serial port
async function findAndOpenPort() {
  try {
    const ports = await SerialPort.SerialPort.list();

    if (ports.length === 0) {
      console.error('❌ No serial ports found!');
      console.log('   Please connect Arduino UNO via USB cable.');
      setTimeout(findAndOpenPort, 5000);
      return;
    }

    console.log('Available ports:');
    ports.forEach(p => {
      console.log(`  - ${p.path} (${p.manufacturer || 'Unknown'})`);
    });

    // Try to find Arduino port (usually FTDI or Arduino)
    let arduinoPort = ports.find(p =>
      p.manufacturer && (
        p.manufacturer.includes('Arduino') ||
        p.manufacturer.includes('FTDI') ||
        p.manufacturer.includes('CH340')
      )
    );

    // If not found, try common ports
    if (!arduinoPort) {
      for (let portPath of CONFIG.PORTS_TO_TRY) {
        if (ports.find(p => p.path === portPath)) {
          arduinoPort = { path: portPath };
          break;
        }
      }
    }

    // If still not found, use first available port
    if (!arduinoPort) {
      console.log('\n⚠ Could not identify Arduino port. Using first available port.');
      arduinoPort = ports[0];
    }

    console.log(`\n✓ Connecting to: ${arduinoPort.path}`);

    openPort(arduinoPort.path);

  } catch (error) {
    console.error('Error listing ports:', error.message);
    setTimeout(findAndOpenPort, 5000);
  }
}

function openPort(portPath) {
  port = new SerialPort.SerialPort({
    path: portPath,
    baudRate: CONFIG.BAUD_RATE,
    autoOpen: false
  });

  const parser = port.pipe(new ReadlineParser({ delimiter: '\n' }));

  port.open((err) => {
    if (err) {
      console.error(`❌ Failed to open port ${portPath}:`, err.message);
      setTimeout(findAndOpenPort, 5000);
      return;
    }

    console.log(`✓ Serial port opened: ${portPath}`);
    isConnected = true;
  });

  // Handle data from Arduino
  parser.on('data', (data) => {
    handleArduinoData(data);
  });

  // Handle errors
  port.on('error', (err) => {
    console.error('❌ Serial port error:', err.message);
    isConnected = false;
    setTimeout(findAndOpenPort, 5000);
  });

  port.on('close', () => {
    console.log('Serial port closed.');
    isConnected = false;
    setTimeout(findAndOpenPort, 5000);
  });
}

function handleArduinoData(data) {
  data = data.trim();

  if (!data) return;

  // Log to console
  console.log(`[Arduino] ${data}`);

  // Parse different message types
  if (data.startsWith('DATA,')) {
    // Format: DATA,<hr>,<rmssd>,<beat_count>
    // (Arduino doesn't send phase - server determines it)
    const parts = data.substring(5).split(',');
    if (parts.length >= 3) {
      handleHRVData({
        hr: parseInt(parts[0]),
        rmssd: parseFloat(parts[1]),
        beatCount: parseInt(parts[2])
      });
    }

  } else if (data.startsWith('BEAT,')) {
    // Format: BEAT,<bpm>,<rr>,<peak>,<amplitude>
    const parts = data.substring(5).split(',');
    const bpm = parseFloat(parts[0]);
    const rr = parseInt(parts[1]);
    const peak = parseInt(parts[2]);
    const amplitude = parseInt(parts[3]);
    console.log(`  ♥ Heartbeat detected: ${bpm.toFixed(1)} bpm, RR=${rr}ms, peak=${peak}, amplitude=${amplitude}`);

  } else if (data.startsWith('STATUS,')) {
    // Format: STATUS,<phase>,<hr>,<rmssd>,<stress>
    const parts = data.substring(7).split(',');
    console.log(`  Status: Phase=${parts[0]}, HR=${parts[1]}, RMSSD=${parts[2]}, Stress=${parts[3]}`);

  } else if (data.includes('Phase changed to:')) {
    // Phase change confirmation
    const phase = data.split(':')[1]?.trim();
    if (phase) {
      currentPhase = phase;
      console.log(`  ✓ Current phase: ${currentPhase}`);
    }

  } else if (data.startsWith('✓') || data.startsWith('❌') || data.startsWith('⚠')) {
    // Status messages - just log them
    console.log(`  ${data}`);
  }
}

async function handleHRVData(data) {
  // Use either sessionId or latestSessionId
  const activeSessionId = sessionId || latestSessionId;

  if (!activeSessionId) {
    console.log('⚠ No session ID yet. Create session first.');
    return;
  }

  try {
    // Send only measurements to server - server determines phase
    const response = await axios.post(
      `${CONFIG.SERVER_URL}/api/hrv/${activeSessionId}`,
      {
        hr: data.hr,
        rmssd: data.rmssd,
        beatCount: data.beatCount,
        timestamp: new Date().toISOString()
      },
      { timeout: 5000 }
    );

    // Silently succeed (no spam in console)
    // Uncomment to debug:
    // console.log('  → Sent to server');

  } catch (error) {
    console.error(`  ❌ Failed to send to server: ${error.message}`);
  }
}

// API Routes
const express = require('express');
const app = express();

app.use(express.json());

// Notify serial bridge of new session from main server
app.post('/api/session/notify', (req, res) => {
  try {
    const newSessionId = req.body.sessionId;
    if (newSessionId) {
      latestSessionId = newSessionId;
      console.log(`✓ Session updated: ${newSessionId}`);
      res.json({ success: true, sessionId: newSessionId });
    } else {
      res.status(400).json({ error: 'No sessionId provided' });
    }
  } catch (error) {
    console.error('Error updating session:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Create session
app.post('/api/session/create', async (req, res) => {
  try {
    const response = await axios.post(`${CONFIG.SERVER_URL}/api/session/create`, {});
    sessionId = response.data.sessionId;
    latestSessionId = sessionId;

    console.log(`✓ Session created: ${sessionId}`);

    // Tell Arduino about the session
    if (isConnected && port) {
      port.write(`SESSION,${sessionId}\n`);
    }

    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start phase - receive notification from server and send to Arduino
app.post('/api/phase/:sessionId/start/:phase', async (req, res) => {
  const phase = req.params.phase;
  currentPhase = phase;

  console.log(`📤 Phase change request: ${phase}`);

  // Send command to Arduino (use colon format: PHASE:baseline)
  if (isConnected && port) {
    port.write(`PHASE:${phase}\n`, (err) => {
      if (err) {
        console.error('Failed to send phase command to Arduino:', err);
      } else {
        console.log(`✓ Sent to Arduino: PHASE:${phase}`);
      }
    });
  }

  // Just acknowledge - don't call server back (prevents loop)
  res.json({ success: true, phase: phase });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    serial: {
      connected: isConnected,
      sessionId: sessionId,
      currentPhase: currentPhase
    }
  });
});

// Query Arduino status
app.get('/api/arduino/status', (req, res) => {
  if (!isConnected) {
    return res.json({ connected: false });
  }

  // Send QUERY command to Arduino
  if (port) {
    port.write('QUERY\n');
  }

  res.json({
    connected: isConnected,
    phase: currentPhase,
    sessionId: sessionId
  });
});

// Start local API server
const BRIDGE_PORT = 3001;
app.listen(BRIDGE_PORT, () => {
  console.log(`\nSerial bridge API running on http://localhost:${BRIDGE_PORT}`);
  console.log(`Connected to backend: ${CONFIG.SERVER_URL}\n`);

  // Start looking for Arduino
  findAndOpenPort();
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nClosing serial port...');
  if (port && port.isOpen) {
    port.close(() => {
      console.log('Serial port closed.');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
});
