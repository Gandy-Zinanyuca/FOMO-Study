# 📱 FOMO Study: Heart Rate Variability & Stress Response Analysis

## Overview

The **FOMO Study** is a real-time physiological research system that measures **Heart Rate Variability (HRV)** as a stress biomarker across three experimental phases. It captures how stress and anxiety (FOMO) affect the autonomic nervous system through changes in heart rate patterns.

### What It Measures

- **Heart Rate (HR)**: Beats per minute
- **RMSSD (Root Mean Square of Successive Differences)**: Heart rate variability in milliseconds
  - **Higher RMSSD** = More relaxed, parasympathetic dominance
  - **Lower RMSSD** = More stressed, sympathetic activation

### The Three Phases

1. **Baseline (2 min)** - Participant relaxes and establishes baseline HRV
2. **Math Challenge (2 min)** - Cognitive stress task to trigger stress response
3. **Social Media (5 min)** - Participant uses social media; measures FOMO-related stress

---

## System Architecture

### Components

```
┌─────────────────────────────────────────────────────────────┐
│                     FOMO STUDY SYSTEM                       │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────────┐          ┌──────────────────┐         │
│  │    PARTICIPANT   │          │   EXPERIMENTER   │         │
│  │  (participant    │◄────────►│   (experimenter  │         │
│  │   .html)         │ WebSocket│    .html)        │         │
│  └────────┬─────────┘          └────────┬─────────┘         │
│           │                             │                   │
│           │ HRV Data (POST)             │ Test Data         │
│           │ Phase Events                │                   │
│           │                             │                   │
│           └─────────────┬───────────────┘                   │
│                         │                                   │
│                    ┌────▼────┐                             │
│                    │ SERVER  │                             │
│                    │ (Node.js)                             │
│                    │ Port 3000                             │
│                    └────┬────┘                             │
│                         │                                   │
│              ┌──────────┴──────────┐                       │
│              │                     │                       │
│         ┌────▼────┐          ┌─────▼──────┐              │
│         │ Arduino │          │ Data Store │              │
│         │ Sensor  │          │ (CSV)      │              │
│         │ (HW-827)│          │            │              │
│         └─────────┘          └────────────┘              │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

### Key Files

| File | Purpose |
|------|---------|
| `participant.html` | Interface where participant completes study phases |
| `experimenter.html` | Dashboard where experimenter monitors HRV data in real-time |
| `data_analysis.html` | Tool to upload CSV and analyze stress patterns |
| `server.js` | Node.js backend - manages sessions, WebSocket, API endpoints |
| `arduino_uno_hw827_pulsesensor.ino` | Arduino sketch - reads pulse sensor and calculates RMSSD |
| `sample_data.csv` | Test data for analysis without Arduino |

---

## How It Works: Data Flow

### Step 1: Participant Starts Study
```
Participant clicks "Start Study"
  ↓
Generates unique Session ID (USER_xxxxx)
  ↓
Displays Session ID for Experimenter to join
```

### Step 2: Experimenter Joins
```
Experimenter pastes Session ID in dashboard
  ↓
WebSocket connection established
  ↓
Both client and server register in same session
  ↓
Dashboard shows "✓ Connected to participant"
```

### Step 3: HRV Data Collection
```
Arduino reads pulse sensor every cycle
  ↓
Calculates RR intervals (milliseconds between beats)
  ↓
Calculates RMSSD from last 30 RR intervals
  ↓
Sends: DATA,phase,hr,rmssd,beat_count
  ↓
Server receives via REST API
  ↓
Broadcasts to both participant and experimenter via WebSocket
  ↓
Experimenter dashboard updates live HRV display
  ↓
Data stored in server memory and CSV export
```

### Step 4: Phase Progression
```
Each phase timer counts down (visible in experimenter dashboard)
  ↓
When timer expires → phase_completed event
  ↓
Automatically advances to next phase
  ↓
All metrics reset for new phase
```

### Step 5: Data Analysis
```
After study completes, experimenter exports CSV
  ↓
Participant opens data_analysis.html
  ↓
Uploads CSV file
  ↓
System calculates phase-by-phase statistics
  ↓
Generates stress analysis report with conclusions
```

---

## Setup & Installation

### Prerequisites
- Node.js (v14+)
- Arduino UNO with HW-827 pulse sensor
- Modern web browser (Chrome, Firefox, Edge)
- USB serial connection for Arduino

### Installation Steps

1. **Install Node.js dependencies:**
```bash
cd D:\2026-1\IoT\code-Project\FOMO-Study\arduino_uno_hw827_pulsesensor
npm install
```

2. **Upload Arduino sketch:**
   - Open `arduino_uno_hw827_pulsesensor.ino` in Arduino IDE
   - Select Arduino UNO board
   - Select correct COM port
   - Click Upload
   - Serial monitor should show: `DATA,baseline,0,0,0` (initial readings)

3. **Start the server:**
```bash
node server.js
```
   - Should print: `✓ Server running on http://localhost:3000`

4. **Open in browser:**
   - Participant: `http://localhost:3000/participant.html`
   - Experimenter: `http://localhost:3000/experimenter.html`
   - Data Analysis: `http://localhost:3000/data_analysis.html`

---

## Usage

### For Participant

1. **Open `http://localhost:3000/participant.html`**
2. **Copy the Session ID** shown on screen (e.g., `USER_1234567890`)
3. **Send to Experimenter** (via email, text, verbal, etc.)
4. **Wait for Experimenter to join** (page shows "Waiting for experimenter...")
5. **Click "Start Study"** once experimenter is ready
6. **Follow on-screen instructions** for each phase:
   - **Baseline**: Relax quietly for 2 minutes
   - **Math**: Solve arithmetic problems as quickly as possible for 2 minutes
   - **Social Media**: Use Instagram/Twitter/TikTok for 5 minutes
7. **Study completes** automatically with completion message

### For Experimenter

1. **Open `http://localhost:3000/experimenter.html`**
2. **Paste Session ID** from participant in header
3. **Click "Join Session"**
4. **Monitor real-time data:**
   - **Live HRV Data**: Current HR and RMSSD values
   - **Phase Manager**: Which phase is active, time remaining
   - **Statistics Table**: Aggregate data per phase
   - **Chart**: Visual comparison of RMSSD across phases
5. **To export data:**
   - Click "📥 Export Data (CSV)" button
   - CSV file downloads automatically
6. **Share CSV with participant** for analysis

### For Data Analysis

1. **Open `http://localhost:3000/data_analysis.html`**
2. **Click "Choose CSV File"**
3. **Select exported CSV** from experimenter
4. **View analysis report:**
   - **Stress Level Analysis**: HIGH/MODERATE/LOW stress detected
   - **Phase Statistics**: Compare HR and RMSSD across phases
   - **Detailed Findings**: Specific observations about stress response
   - **Charts**: Visual RMSSD and HR comparisons
   - **Conclusion**: Stress response pattern (stress-sensitive, FOMO, stable, etc.)

---

## Testing Without Arduino

You don't need the Arduino sensor to test the system. Use **test data buttons**:

### Quick Test Procedure

1. **Start server:**
```bash
node server.js
```

2. **Open two browser windows:**
   - Window 1: `http://localhost:3000/participant.html` (copy Session ID)
   - Window 2: `http://localhost:3000/experimenter.html` (join session)

3. **In Experimenter Dashboard, click test buttons:**
   - 🧪 "Test Baseline Data" - Simulates relaxed participant (HR 68-78, RMSSD 40-60)
   - 🧪 "Test Math Data" - Simulates stressed participant (HR 95-110, RMSSD 15-25)
   - 🧪 "Test Social Data" - Simulates moderate stress (HR 88-100, RMSSD 25-40)

4. **Watch dashboard update:**
   - Live HRV values change
   - Chart fills with data points
   - Statistics table updates
   - Phase timers count down

5. **Export and analyze:**
   - Click "📥 Export Data (CSV)"
   - Upload to `data_analysis.html`
   - View complete stress analysis

---

## Understanding the Data

### Heart Rate Variability (HRV)

HRV measures the variation in time between heartbeats. Higher HRV indicates:
- Better parasympathetic tone (relaxed state)
- Better emotional regulation
- Lower stress levels

Lower HRV indicates:
- Sympathetic activation (fight-or-flight)
- Acute stress response
- Anxiety or cognitive load

### RMSSD Interpretation

| RMSSD Range | Interpretation |
|---|---|
| 40+ ms | Relaxed, good parasympathetic tone |
| 25-40 ms | Moderate, balanced state |
| 15-25 ms | Elevated stress, sympathetic activation |
| <15 ms | High stress, minimal parasympathetic activity |

### Stress Patterns

- **Stress Response**: RMSSD drops significantly during math challenge (stress-sensitive person)
- **FOMO Pattern**: RMSSD remains low during social media (anxiety about missing out)
- **Stable Pattern**: RMSSD remains consistent across phases (good emotional regulation)
- **Recovery Pattern**: RMSSD recovers during social media after math challenge (task-specific anxiety)

---

## Arduino Sensor Details

### Hardware Setup

```
Arduino UNO           HW-827 Pulse Sensor
─────────────────────────────────────
5V        ────────────► Red (Power)
GND       ────────────► Black (Ground)
A0        ────────────► Purple (Signal)
```

### How the Sensor Works

1. **Optical detection**: Infrared LED detects blood flow in fingertip
2. **Beat detection**: Signal crosses threshold (550) when pulse occurs
3. **RR interval calculation**: Time between consecutive beats
4. **RMSSD calculation**: Root mean square of differences between consecutive RR intervals
5. **Data transmission**: Sends formatted data to server every 1 second

### Arduino Output Format

```
DATA,phase,avg_bpm,rmssd,beat_count
```

Example:
```
DATA,baseline,72,45,82
DATA,math,98,18,112
DATA,social_media,89,32,156
```

---

## API Endpoints

### Register Client (WebSocket)
```json
{
  "type": "register",
  "sessionId": "USER_1234567890",
  "clientType": "participant" | "experimenter"
}
```

### Send HRV Data
```
POST /api/hrv/:sessionId
{
  "phase": "baseline" | "math" | "social_media",
  "hr": 72,
  "rmssd": 45.3
}
```

### Start Phase
```
POST /api/phase/:sessionId/start/:phase
```

### Export Data
```
GET /api/session/:sessionId/data
```

### Health Check
```
GET /api/health
```

---

## Troubleshooting

### Problem: "❌ No sensor data detected"
**Solution:** 
- Check USB cable connection
- Ensure Arduino sketch is uploaded
- Verify sensor is plugged into A0
- Check serial monitor for `DATA` messages

### Problem: "Cannot set properties of null"
**Solution:**
- Hard refresh browser (Ctrl+Shift+Delete)
- Clear cache and reload page
- Check browser console for errors

### Problem: Experimenter dashboard shows "--" for all values
**Solution:**
- Verify server is running (`node server.js`)
- Check WebSocket connection: Should see "✓ Connected to participant"
- Click test data buttons to send simulated data
- Verify both participant and experimenter joined same session ID

### Problem: Chart not updating
**Solution:**
- Wait for data to arrive (at least 2-3 data points)
- Check browser console for errors
- Ensure Chart.js loaded (check Network tab)

### Problem: CSV upload shows "Invalid format"
**Solution:**
- Verify CSV has 4 columns: `Phase,Timestamp,HR,RMSSD`
- Ensure data rows exist (not just header)
- Check that phase names are: `baseline`, `math`, `social_media`
- Verify HR and RMSSD are numeric values

---

## CSV Data Format

### Export Format
```csv
Phase,Timestamp,HR,RMSSD
baseline,1622580123456,72,45.5
baseline,1622580124456,71,46.2
baseline,1622580125456,73,44.8
math,1622580186456,98,18.3
math,1622580187456,100,17.9
social_media,1622580307456,89,32.1
```

### Fields
- **Phase**: Study phase (baseline, math, social_media)
- **Timestamp**: Unix timestamp in milliseconds
- **HR**: Heart rate in beats per minute
- **RMSSD**: Root mean square of successive differences in milliseconds

---

## Project Structure

```
arduino_uno_hw827_pulsesensor/
├── participant.html              # Participant study interface
├── experimenter.html             # Experimenter monitoring dashboard
├── data_analysis.html            # Post-study data analysis tool
├── server.js                     # Node.js backend server
├── arduino_uno_hw827_pulsesensor.ino  # Arduino sketch
├── sample_data.csv              # Test data for analysis
└── package.json                 # Node dependencies
```

---

## Key Features

✅ **Real-time monitoring** - Experimenter sees live HRV data as participant responds to stimuli

✅ **Automatic phase management** - Timers count down, phases transition automatically

✅ **Stress pattern detection** - Identifies whether stress is cognitive (math), social (FOMO), or generalized

✅ **Data export** - CSV file for external analysis (SPSS, R, Python, etc.)

✅ **No Arduino required** - Full system testing with simulated data

✅ **WebSocket communication** - Bi-directional real-time updates between all clients

✅ **Statistics aggregation** - Per-phase averages and comparisons

✅ **Professional visualization** - Interactive charts with Chart.js

---

## Research Applications

This system can measure:
- **FOMO (Fear of Missing Out)** - Social media anxiety patterns
- **Cognitive stress response** - How different minds react to mental challenges
- **Emotion regulation** - Individual differences in autonomic control
- **Intervention effects** - Before/after HRV changes from mindfulness, therapy, etc.
- **Work stress patterns** - Occupational stress response across task types

---

## Next Steps

1. ✅ Set up hardware (Arduino + sensor)
2. ✅ Run server (`node server.js`)
3. ✅ Test with sample data (click test buttons)
4. ✅ Run full study with participant
5. ✅ Export and analyze CSV data
6. ✅ Generate stress analysis reports

---

## Questions?

For issues or questions:
1. Check browser console (F12) for error messages
2. Check server console for API errors
3. Run test data buttons to verify data flow
4. Review this README for setup instructions
5. Verify all files are in the correct directory

Good luck with your FOMO study! 🚀
