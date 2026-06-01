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

## Phase Flow & Synchronization Architecture

### Overview

The FOMO Study uses a **server-driven phase management system** with **client-side time window filtering** to ensure perfect synchronization between participant and experimenter interfaces while recording data only during the intended measurement windows.

### Phase Sequence

```
Baseline Phase (60s)
        ↓
    (Transition)
        ↓
Math Challenge Phase (60s)
        ↓
    (Transition)
        ↓
Social Media Phase (300s)
        ↓
    Study Complete
```

### Synchronization Architecture

#### Server Phase Management

The server maintains complete phase state for each session:

```javascript
// Server-side phase tracking
session.currentPhase = "baseline" | "math" | "social_media" | null
session.phaseStartTime = timestamp when phase started
session.phaseTimeDuration = 60 (baseline/math) or 300 (social_media)
```

When a participant clicks "Start Phase":
1. **Server receives**: `/api/phase/:sessionId/start/:phase` request
2. **Server updates**: Sets `currentPhase = phase` and records exact start timestamp
3. **Server broadcasts**: WebSocket message `{type: "phase_started", phase, duration, timestamp}` to BOTH participant and experimenter
4. **Server starts timer**: Countdown will automatically expire and broadcast `phase_completed` when duration is reached

#### Client-Side Timer Synchronization

Both participant and experimenter receive the **same** `phase_started` message from the server and calculate the remaining time from the duration provided:

```javascript
// When phase_started arrives on participant client
{
  "type": "phase_started",
  "phase": "baseline",
  "duration": 60,           // ← Server provides exact duration
  "timestamp": 1234567890
}

// Client starts countdown from 'duration' value
startPhaseTimer(phase, duration) {
  let remaining = duration;
  let updateInterval = setInterval(() => {
    remaining--;
    updateDisplay(remaining);
    if (remaining <= 0) {
      clearInterval(updateInterval);
    }
  }, 1000);
}
```

**Result**: Both interfaces count down the exact same timer because they both start from the server-provided duration at the same moment the message arrives.

#### Data Recording: Time Window Filtering

**Data is NOT recorded based on server-side phase state.** Instead, clients use **time window filtering**:

```javascript
// Experimenter records data only if it falls within the phase window
When hrv_update arrives {phase: "baseline", hr: 72, rmssd: 45.3, timestamp: 1234567891000}:
  
  // Check if this data point is within the baseline phase time window
  phaseStartTime = phaseStartTimes["baseline"]      // recorded when phase_started arrived
  timeWindowStart = phaseStartTime
  timeWindowEnd = phaseStartTime + (60 * 1000)      // 60 seconds in milliseconds
  
  if (currentTime >= timeWindowStart AND currentTime <= timeWindowEnd) {
    ✓ Record the data point
  } else {
    ✗ Reject the data point (outside time window)
  }
```

**Key principle**: Data is recorded only when the data point's timestamp falls within `[phase_start_time, phase_start_time + phase_duration]`.

### Race Condition Prevention

The system encountered several race conditions during development, which are now prevented through explicit guards:

#### Race Condition 1: Social Media Phase Restart

**Problem**: When the participant clicked "Start Social Media", if the math phase completion timer fired within 500ms of that click, the `completePhase('math')` function would show the "Ready to start social media?" screen, overwriting the "In progress" screen the participant had just navigated to.

**Solution - Detection Guard**:
```javascript
function completePhase(phase) {
  // Before showing the next phase's ready screen, check if that phase already started
  if (phase === 'math' && 
      (state.currentPhase === 'socialMediaProgress' || 
       state.currentPhase === 'socialMedia' || 
       state.currentPhase === 'social_media')) {
    console.log('✓ Social Media phase already started, not showing ready screen');
    return;  // ← Skip showing the ready screen
  }
  
  // ... show ready screen
}
```

#### Race Condition 2: Duplicate Alert Sounds

**Problem**: Even if the screen didn't change, the system was playing an alert sound when math phase completed, interrupting the participant's social media usage.

**Solution - Alert Guard**:
```javascript
function playCompletionAlert(phase) {
  // Don't play alert if social media is already active
  if (phase === 'math' && 
      (state.currentPhase === 'socialMediaProgress' || 
       state.currentPhase === 'socialMedia' || 
       state.currentPhase === 'social_media')) {
    console.log('✓ Skipping alert - social media phase already active');
    return;  // ← No sound
  }
  
  // ... play alert
}
```

#### Race Condition 3: Duplicate Phase Start Messages

**Problem**: If the server sent multiple `phase_started` messages within a short time window, clients would create multiple countdown timers, causing the display to update erratically.

**Solution - Deduplication Guard**:
```javascript
let lastPhaseStarted = null;
let lastPhaseStartTime = null;

function startPhaseTimer(phase, duration) {
  // Ignore duplicate messages for the same phase within 500ms
  if (lastPhaseStarted === phase && 
      lastPhaseStartTime && 
      Date.now() - lastPhaseStartTime < 500) {
    console.warn('⚠️ Duplicate phase_started message ignored:', phase);
    return;  // ← Skip creating another timer
  }
  
  lastPhaseStarted = phase;
  lastPhaseStartTime = Date.now();
  
  // ... create timer
}
```

#### Race Condition 4: Duplicate Phase Completion Messages

**Problem**: The system was sending `phase_complete` messages twice for the social media phase - once at the start and once in a delayed callback.

**Solution**: Removed the duplicate call in the delayed callback; only send once when the phase actually completes.

### UI Flow Per Phase

#### Baseline Phase (60 seconds)

```
1. Participant sees: "Are you ready to start the baseline phase?"
   - Displays current heart rate and RMSSD for sensor verification
   - Shows session ID
   
2. Participant clicks: "Start Study"
   
3. Both interfaces show: Countdown timer "1:00" → "0:59" → ... → "0:00"
   - Participant sees: Breathing guide, sensor status, live HR/RMSSD
   - Experimenter sees: Baseline data points plotting on chart, statistics updating
   
4. At 0:00 seconds:
   - Server broadcasts phase_completed for baseline
   - Timer stops
   - Automatically shows "Ready for Math Challenge?" screen
```

#### Math Challenge Phase (60 seconds)

```
1. Participant sees: 
   - Warning screen: "Your performance is being closely monitored"
   - Instructions: "Solve as many problems as you can correctly"
   
2. Participant clicks: "Start Math Challenge"
   
3. Both interfaces show: Countdown timer "1:00" → "0:59" → ... → "0:00"
   - Participant sees: 
     - Math question (2-digit multiplication, percentage, order of operations, squares)
     - 15-second timer per question
     - GREEN feedback for correct answers
     - RED with shake animation for wrong answers
     - Performance comparison to average (65%)
   - Experimenter sees:
     - RED line on chart (separate from baseline blue line)
     - Usually shows significant RMSSD drop (stress response)
     - Statistics table updates with math phase data
   
4. At 0:00 seconds:
   - Server broadcasts phase_completed for math
   - Timer stops
   - Alert sound plays (unless social media is already active)
   - Automatically shows "Ready for Social Media?" screen
```

#### Social Media Phase (300 seconds)

```
1. Participant sees:
   - "Ready to start the social media phase?"
   - Suggested activities: Instagram, Twitter, TikTok, etc.
   
2. Participant clicks: "Start Social Media Phase"
   ✓ RACE CONDITION CHECK: If math phase completed within 500ms,
     this click is accepted and the ready screen does NOT get shown again
   
3. Both interfaces show: Progress screen (experimenter sees countdown, participant doesn't)
   - Participant sees:
     - NO visible countdown timer (prevents time anxiety)
     - Message: "You can use social media for the next 5 minutes. Don't worry about the time - just use your phone naturally"
     - Live HR/RMSSD display (optional, for reference)
   - Experimenter sees:
     - ORANGE line on chart (separate from baseline and math)
     - Countdown timer: "5:00" → "4:59" → ... → "0:00"
     - Statistics updating in real-time
     - Usually shows RMSSD patterns related to FOMO/social anxiety
   
4. At 0:00 seconds:
   - Server broadcasts phase_completed for social_media
   - Timer stops (not visible to participant anyway)
   - No alert sound (doesn't interrupt social media usage)
   - Study complete message shown to both interfaces
```

### Data Recording Verification

To verify that data is recorded only during the intended phases:

1. **Check time windows**: Experimenter dashboard shows the exact start and end time of each phase
2. **Review CSV export**: Each data point includes timestamp; verify they fall within correct phase windows:
   - Baseline: First 60 seconds after baseline start
   - Math: Second 60 seconds (after baseline + 60s) 
   - Social Media: 300 seconds after math starts
3. **Statistics**: Only data within each phase's time window is counted in averages

### Session ID Consistency

All three systems (participant interface, experimenter dashboard, Arduino) must use the same session ID:

- **Participant interface**: Generates session ID (e.g., `USER_1234567890`)
- **Experimenter dashboard**: Joins same session ID manually
- **Server**: Matches both clients to same session
- **Arduino (optional)**: Receives phase notifications for status tracking

The session ID is visible in the participant interface header and must match exactly for the experimenter to join the same session.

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

### Observed Response Patterns

These are descriptions of what you can observe in the data—not conclusions:

- **Math Challenge Drop**: RMSSD decreases during math challenge compared to baseline. This indicates the autonomic nervous system became more sympathetically activated during the cognitive task.
- **Social Media Pattern**: RMSSD during social media is [higher/lower/similar] to baseline and math phases. Compare the actual values to see the relationship.
- **Recovery Pattern**: RMSSD increases from math challenge to social media, showing the autonomic system returned toward baseline activation levels.
- **Consistent RMSSD**: RMSSD values remain in a similar range across all three phases, indicating stable autonomic activation regardless of task type.

---

## How to Interpret Results (Without Analysis)

Rather than drawing conclusions, the FOMO Study provides factual observations about physiological responses. Here's how to read the data:

### Step 1: Extract Phase Averages from CSV

When you export the CSV file and analyze it, calculate the average HR and average RMSSD for each phase:

```
Baseline Phase:
  Average HR: 72 bpm
  Average RMSSD: 48 ms
  Data points: 60

Math Challenge Phase:
  Average HR: 98 bpm
  Average RMSSD: 19 ms
  Data points: 60

Social Media Phase:
  Average HR: 85 bpm
  Average RMSSD: 35 ms
  Data points: 300
```

### Step 2: Compare the Values

Look at the actual numbers side-by-side:

**Question**: How do the RMSSD values change from baseline to math challenge?
- **Answer**: "The baseline RMSSD (48 ms) was higher than the math challenge RMSSD (19 ms). The difference is -29 ms."
- **NOT**: "The participant was more stressed during math" (This is a conclusion)

**Question**: How does social media RMSSD compare to both baseline and math?
- **Answer**: "Social media RMSSD (35 ms) was lower than baseline (48 ms) but higher than math (19 ms)."
- **NOT**: "The participant experienced FOMO during social media" (This is a conclusion)

**Question**: Did HR increase during the math challenge?
- **Answer**: "Yes, HR increased from 72 bpm (baseline) to 98 bpm during math challenge, a difference of +26 bpm."
- **NOT**: "The math challenge caused stress" (This is a conclusion about causation)

### Step 3: Describe Patterns Without Interpretation

Acceptable pattern descriptions:

✓ "RMSSD decreased during the math challenge compared to baseline"
✓ "Heart rate was highest during the math challenge phase"
✓ "RMSSD during social media was 73% of baseline RMSSD (35/48)"
✓ "The pattern shows RMSSD values lowest in math, intermediate in social media, highest in baseline"
✓ "All participants showed decreased RMSSD during math compared to baseline"

Avoid these interpretive statements:

✗ "The participant was stressed" (interpretation)
✗ "The participant experienced FOMO" (conclusion)
✗ "Math was stressful for this person" (interpretation)
✗ "This person is anxiety-prone" (conclusion about personality)
✗ "The social media phase caused worry" (causal conclusion)

### Step 4: Report Observations by Phase

For each phase, you can report:

**Baseline Phase Observations:**
- Average and range of HR values (e.g., "HR 68-78 bpm")
- Average and range of RMSSD values (e.g., "RMSSD 42-54 ms")
- Stability: Did these values stay consistent? (High/Low/Variable)
- Total data points collected
- Sensor signal quality (if applicable)

**Math Challenge Phase Observations:**
- Average and range of HR values
- Average and range of RMSSD values
- How these values differ numerically from baseline (e.g., "HR increased by +26 bpm")
- Stability: Did autonomic activation increase, decrease, or stay variable?
- Number of questions answered
- Accuracy of responses

**Social Media Phase Observations:**
- Average and range of HR values
- Average and range of RMSSD values
- How these values compare numerically to baseline and math (e.g., "RMSSD intermediate between math and baseline")
- Stability: Did autonomic values remain elevated, recover, or fluctuate?
- Total duration monitored

### Step 5: Create Comparison Tables

Present the data in a table for clear comparison:

| Metric | Baseline | Math Challenge | Social Media |
|--------|----------|-----------------|--------------|
| Average HR (bpm) | 72 | 98 | 85 |
| HR Range | 68-78 | 92-105 | 80-92 |
| Average RMSSD (ms) | 48 | 19 | 35 |
| RMSSD Range | 42-54 | 15-24 | 30-42 |
| Data Points | 60 | 60 | 300 |
| Autonomic Pattern | Stable | Variable/Elevated | Intermediate |

### Why This Approach?

Presenting factual observations rather than conclusions:
- ✓ Avoids bias and over-interpretation
- ✓ Lets readers draw their own conclusions
- ✓ Maintains scientific accuracy
- ✓ Prevents misattribution of causation
- ✓ Allows for alternative explanations
- ✓ Keeps focus on what actually happened physiologically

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
