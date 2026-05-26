# FOMO Study - IoT Heart Rate Variability System

A complete IoT system for measuring stress/FOMO responses using HRV (Heart Rate Variability) data from a finger-mounted sensor, with separate interfaces for participants and experimenters.

## 🏗️ System Architecture

```
Participant (Study Room)          Experimenter (Adjacent Room)
└─ participant.html               └─ experimenter.html
   ├─ Phase 1: Baseline               ├─ Real-time HRV graph
   ├─ Phase 2: Math (timer visible)   ├─ Hidden phase timers
   ├─ Phase 3: Social Media           ├─ Manual alert control
   │  (NO TIMER shown)                ├─ Data statistics
   └─ Phase 4: Questionnaire          └─ Export data

        Heart Rate Sensor (on finger)
                    │
              Backend Server (Node.js)
                    │
         ┌──────────┴──────────┐
         │                     │
    Participant                Experimenter
    (WebSocket)                (WebSocket)
```

## 📋 Protocol

### Phase 1: Baseline (2 minutes)
- **What participant sees:** Timer counting down (2:00)
- **What experimenter sees:** Hidden timer + live HRV data
- **Task:** Sit quietly and relax with finger on sensor
- **Auto-alert:** Vibration + sound when complete

### Phase 2: Math Challenge (2 minutes)
- **What participant sees:** Timer counting down (2:00)
- **What experimenter sees:** Hidden timer + live HRV data
- **Task:** Solve math problems as fast as possible
- **Auto-alert:** Vibration + sound when complete

### Phase 3: Social Media (5 minutes)
- **What participant sees:** NO TIMER (instructions only)
- **What experimenter sees:** Hidden 5:00 timer + live HRV data
- **Task:** Use Instagram/WhatsApp on their phone naturally
- **Auto-alert:** Vibration + sound when complete
- **Key point:** Timer is hidden to avoid artificial time pressure

### Phase 4: Questionnaire
- **Question 1:** "What stood out to you while scrolling?"
- **Question 2:** "Compared to math, social media felt: (less/same/more stressful)"

## 🚀 Quick Start

### 1. Prerequisites
- Node.js 14+ installed
- ESP32 microcontroller or compatible Arduino board
- MAX30102 heart rate sensor (optical pulse oximeter)
- WiFi connection

### 2. Backend Server Setup

```bash
# Navigate to project directory
cd D:\2026-1\IoT\code

# Install Node.js dependencies
npm install

# Start the server
npm start

# Server will be available at http://localhost:3000
```

The server will output:
```
╔═══════════════════════════════════════════╗
║   FOMO Study - Backend Server              ║
╚═══════════════════════════════════════════╝

Server running on http://localhost:3000
```

### 3. Arduino Setup

1. **Install Arduino IDE** or **PlatformIO**

2. **Install required libraries:**
   - SparkFun MAX30105 (for sensor)
   - ArduinoJson (for JSON serialization)
   - WiFi (built-in for ESP32)

3. **Configure WiFi credentials** in `arduino_hrv_sensor.ino`:
   ```cpp
   const char* ssid = "YOUR_SSID";
   const char* password = "YOUR_PASSWORD";
   ```

4. **Hardware connections:**
   ```
   MAX30102          ESP32
   ─────────────────────────
   VCC         →     3.3V
   GND         →     GND
   SDA         →     GPIO 21 (I2C)
   SCL         →     GPIO 22 (I2C)
   ```

5. **Upload sketch** to ESP32

6. **Open Serial Monitor** (115200 baud) to verify:
   ```
   ✓ System ready. Waiting for phase start...
   ```

### 4. Run Study

**For Participant:**
1. Open browser: `http://localhost:3000` on participant's laptop
2. Click "Start Study"
3. Follow on-screen instructions

**For Experimenter:**
1. Open browser: `http://localhost:3000/experimenter.html` on another laptop (adjacent room)
2. Select participant session
3. Monitor real-time HRV data
4. Hidden timers auto-trigger participant alerts

## 📊 Data Collection

### What gets recorded:
- **HRV Data per phase:** RMSSD (Root Mean Square of Successive Differences)
- **Heart Rate:** Live BPM readings
- **Timestamps:** Precise timing for each data point
- **Participant Responses:** Math answers + questionnaire answers
- **Experimenter Notes:** Any observations

### Data Storage:
```
data/
└── USER_[timestamp]_[sessionid].json
    ├── session info
    ├── baseline measurements
    ├── math task measurements
    ├── social media measurements
    ├── math answers
    ├── questionnaire responses
    └── experimenter notes
```

## 🔧 API Endpoints

### Server Routes

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/session/create` | Create new session |
| GET | `/api/session/:id` | Get session info |
| POST | `/api/hrv/:sessionId` | Record HRV data |
| POST | `/api/phase/:sessionId/start/:phase` | Start phase |
| POST | `/api/alert/:sessionId` | Send alert to participant |
| POST | `/api/event/:sessionId` | Record participant event |
| GET | `/api/session/:id/data` | Get session data |
| POST | `/api/session/:id/export` | Export data to JSON file |
| GET | `/api/health` | Health check |

### WebSocket Events

```javascript
// Participant receives:
{
  type: 'phase_started',
  phase: 'baseline',
  duration: 120,
  timestamp: '2026-05-26T...'
}

{
  type: 'alert',
  action: 'vibrate_and_sound'
}

// Experimenter receives:
{
  type: 'hrv_update',
  phase: 'baseline',
  hr: 68,
  rmssd: 52.5
}
```

## 📈 HRV Interpretation

**RMSSD (Root Mean Square of Successive Differences):**
- **Measurement:** Variability between consecutive heartbeats (in milliseconds)
- **Interpretation:**
  - **High RMSSD (>50 ms):** Relaxed, low stress, good parasympathetic tone
  - **Normal (30-50 ms):** Baseline state
  - **Elevated (20-30 ms):** Moderate stress
  - **Low (<20 ms):** High stress, fight-or-flight response

**In FOMO Study Context:**
- Baseline RMSSD = calm resting state (reference)
- Math RMSSD = stress ceiling (controlled stressor)
- Social Media RMSSD = compare to math to detect FOMO-induced stress

## 🎯 Key Design Features

### ✓ Minimized Bias
- Participant doesn't see timers during social media phase
- No "stress" language in questionnaires
- Clean separation between study interface and monitoring

### ✓ Real Physiological Measurement
- HRV is primary measure, not subjective feeling
- Finger-based optical sensor for accurate beat detection
- Server-side timer ensures no participant cheating

### ✓ Remote Monitoring
- Experimenter in adjacent room (no visual reactivity)
- Auto-alerts through device vibration/sound (not voice)
- Real-time HRV streaming to experimenter dashboard

### ✓ Data Integrity
- Timestamped HRV readings every second
- Server-side phase management
- Automatic data export to JSON files

## 🔐 File Structure

```
D:\2026-1\IoT\code\
├── participant.html           # Participant-facing study interface
├── experimenter.html          # Experimenter monitoring dashboard
├── server.js                  # Node.js backend server
├── arduino_hrv_sensor.ino     # Arduino sketch for sensor
├── package.json               # Node.js dependencies
├── README.md                  # This file
├── data/                      # Data storage directory
│   └── USER_[id]_[time].json
└── node_modules/              # Installed packages (after npm install)
```

## 🐛 Troubleshooting

### Arduino won't connect to WiFi
- Check SSID and password
- Verify WiFi router is 2.4GHz (not 5GHz)
- Serial output: `WiFi connection failed. Continuing in offline mode.`

### Sensor not detecting finger
- Check I2C connections (SDA/SCL)
- Ensure finger is placed firmly on sensor
- Serial output: `❌ Finger not detected`

### Server won't start
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
npm start
```

### No data flowing to experimenter
- Check WebSocket connection in browser console
- Verify server is running on port 3000
- Check CORS settings if running on different machines

## 📝 Example Study Flow

```
1. Experimenter opens http://localhost:3000/experimenter.html
2. Participant opens http://localhost:3000 on another computer
3. Participant clicks "Start Study"
4. Session created: USER_1716759186234
5. Experimenter sees real-time HRV graph
6. Participant: Baseline phase begins
   - Timer: 2:00 (visible)
   - Experimenter sees hidden timer + RMSSD graph
7. [2 minutes pass]
8. Auto-alert: Vibration + sound on participant device
9. Participant: Math challenge phase begins
   - Timer: 2:00 (visible)
   - Solve problems while HRV increases
10. [2 minutes pass]
11. Auto-alert sent
12. Participant: Social media phase begins
    - NO TIMER shown to participant
    - Experimenter sees hidden 5:00 timer
    - Participant uses phone for Instagram/WhatsApp
13. [5 minutes pass]
14. Auto-alert sent
15. Participant completes questionnaire
16. Experimenter exports data
17. Analysis: Compare HRV across phases
```

## 🔬 Research Insights

### Expected Findings:
- **Math task** causes stress: RMSSD drops to ~28 ms
- **Social media** causes FOMO stress: RMSSD drops to ~35 ms (67% of math stress)
- **Baseline** is calm: RMSSD ~50-52 ms
- **Recovery** shows if stress persists or recovers quickly

### Validation:
- Compare HRV peaks with participant's self-reported FOMO feeling
- "What stood out?" responses should mention FOMO triggers (vacations, missed events)

## 📚 References

- **RMSSD Calculation:** [Heart Rate Variability - pNN50 & RMSSD](https://www.kubios.com/blog/hrv-rmssd-pnn50/)
- **MAX30102 Sensor:** [SparkFun MAX30102 Documentation](https://learn.sparkfun.com/tutorials/max30102-particle-sensor-hookup-guide)
- **HRV & Stress:** [Heart Rate Variability as a Stress Biomarker](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5624990/)

## 📄 License

MIT

## 👥 Team

Created for FOMO + HRV Research Study at PUCP

---

**Questions?** Check the troubleshooting section or review the code comments for detailed explanations.
