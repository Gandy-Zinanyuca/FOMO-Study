# FOMO Study - Quick Setup Guide

## Step 1️⃣ : Backend Server (5 minutes)

```bash
# Open terminal/command prompt in D:\2026-1\IoT\code

# Install dependencies
npm install

# Start server
npm start
```

**Expected output:**
```
Server running on http://localhost:3000
```

✅ **Server is ready!**

---

## Step 2️⃣ : Arduino Setup (15 minutes)

### Hardware Connections:
```
MAX30102 Sensor  ←→  ESP32 Board
───────────────────────────────
VCC              →    3.3V
GND              →    GND
SDA              →    GPIO 21
SCL              →    GPIO 22
```

### Software Setup:

1. **Open Arduino IDE**

2. **Install libraries:**
   - Sketch → Include Library → Manage Libraries
   - Search: `MAX30105`
   - Install: "SparkFun MAX30105 Particle Sensor Library"
   - Search: `ArduinoJson`
   - Install: "ArduinoJson by Benoit Blanchon"

3. **Edit WiFi credentials in code:**
   ```cpp
   const char* ssid = "YOUR_SSID";          // ← Change this
   const char* password = "YOUR_PASSWORD";  // ← Change this
   ```

4. **Upload to ESP32:**
   - Connect ESP32 with USB cable
   - Select Board: Tools → Board → ESP32 Dev Module
   - Select Port: Tools → Port → COM[X]
   - Click Upload (→ button)

5. **Verify sensor is working:**
   - Tools → Serial Monitor (115200 baud)
   - Should see: `✓ System ready. Waiting for phase start...`
   - Place finger on sensor
   - Should see heartbeats detected

✅ **Arduino is ready!**

---

## Step 3️⃣ : Run Participant Study

**In Study Room (Participant's Computer):**

1. Open web browser
2. Go to: `http://localhost:3000`
3. Click "Start Study"
4. Follow on-screen instructions

**Flow:**
```
Welcome → Baseline (2 min) → Math (2 min) → Social Media (5 min) → Questionnaire
```

---

## Step 4️⃣ : Monitor with Experimenter Dashboard

**In Control Room (Experimenter's Computer):**

1. Open web browser
2. Go to: `http://localhost:3000/experimenter.html`
3. See real-time data:
   - ✓ Live heart rate
   - ✓ Live RMSSD graph
   - ✓ Phase progress
   - ✓ Stress comparison

**Dashboard shows:**
```
┌─────────────────────────┐
│  Live HRV Data          │
├─────────────────────────┤
│  Heart Rate: 68 bpm     │
│  RMSSD: 52 ms           │
│  Status: ✓ Connected    │
└─────────────────────────┘
```

---

## 📊 Understanding the Data

### RMSSD Values (milliseconds):

| Value | Status | Meaning |
|-------|--------|---------|
| >50 ms | ✓ Relaxed | Parasympathetic (calm) |
| 30-50 ms | ◐ Normal | Baseline |
| 20-30 ms | ⚠ Elevated | Moderate stress |
| <20 ms | ✗ High | Acute stress |

### Expected Results:

```
Baseline:     52 ms  ██████████ (calm)
Math:         28 ms  █████     (stress)
Social Media: 35 ms  ███████   (FOMO stress)
```

---

## 🔧 Keyboard Shortcuts (Testing)

In Experimenter Dashboard, you can test phases quickly:

| Key | Action |
|-----|--------|
| `1` | Start Baseline phase |
| `2` | Start Math phase |
| `3` | Start Social Media phase |

*(These are for testing - in real study, participant triggers automatically)*

---

## 📁 Files Generated During Study

After each study session, data is saved in:
```
data/
└── USER_1716759186234_1234567890.json
```

**Contains:**
- HRV readings per phase
- Heart rate data
- Participant responses
- Experimenter notes
- Timestamps

---

## ❌ Common Issues & Fixes

### Issue 1: "Cannot find module 'express'"
```bash
# Solution:
npm install
```

### Issue 2: "Address already in use: :::3000"
```bash
# Solution: Port 3000 is busy
# Either:
# A) Kill the process using port 3000
# B) Change port in server.js (change 3000 to 3001)
```

### Issue 3: Arduino can't connect to WiFi
- Check WiFi network name (SSID)
- Check WiFi password
- Make sure network is 2.4GHz (not 5GHz)
- Restart Arduino

### Issue 4: "Finger not detected"
- Place finger firmly on sensor
- Check sensor is making good contact
- Try different finger (index usually works best)
- Verify sensor I2C connections

### Issue 5: No real-time data in Experimenter Dashboard
- Verify server is running: `npm start`
- Check Arduino is connected and detecting heartbeats
- Open browser DevTools (F12) → Console → check for errors
- Verify WiFi connection on Arduino

---

## 🎯 Complete Study Checklist

Before running the full study:

- [ ] Server running: `npm start`
- [ ] Arduino uploaded with correct WiFi credentials
- [ ] Arduino shows: `✓ System ready`
- [ ] Participant can access: `http://localhost:3000`
- [ ] Experimenter can access: `http://localhost:3000/experimenter.html`
- [ ] MAX30102 sensor connected properly
- [ ] Finger placement tested (heartbeats detected)
- [ ] Participant understands instructions
- [ ] Experimenter dashboard showing live data

✅ **Ready to run study!**

---

## 📱 On Different Computers?

If participant and experimenter are on different computers:

1. **Find server IP address:**
   ```bash
   ipconfig  # (Windows)
   ifconfig  # (Mac/Linux)
   ```
   Look for IPv4 address like: `192.168.1.100`

2. **Update URLs:**
   - Participant: `http://192.168.1.100:3000`
   - Experimenter: `http://192.168.1.100:3000/experimenter.html`

3. **Update Arduino server URL:**
   ```cpp
   const char* serverUrl = "http://192.168.1.100:3000";
   ```

---

## 🚀 Next Steps

1. **Test with one participant** to verify everything works
2. **Collect baseline data** to compare across participants
3. **Run full study** with multiple participants
4. **Export all data** from `data/` directory for analysis
5. **Compare HRV peaks** across phases

---

## 📚 Resources

- **Full Documentation:** See README.md
- **API Reference:** See README.md → API Endpoints section
- **Troubleshooting:** See README.md → Troubleshooting section

---

## ✅ You're All Set!

Your FOMO + HRV study system is ready to use. Start the server and begin collecting data!

Questions? Check README.md or review code comments.

Good luck with your research! 🎉
