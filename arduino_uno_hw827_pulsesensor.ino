/**
 * FOMO Study - Final Working Version
 * Simple, reliable beat detection + proper RR tracking
 */

#include <math.h>

const int PULSE_SENSOR_PIN = A0;
const int LED_PIN = 13;

// =====================================================
// RR INTERVAL TRACKING
// =====================================================

const byte RR_BUFFER_SIZE = 30;
unsigned int rrIntervals[RR_BUFFER_SIZE];
byte rrSpot = 0;
byte validRRCount = 0;

float currentBPM = 0.0;
float averageBPM = 0.0;
float currentRMSSD = 0.0;

unsigned long lastBeatTime = 0;
unsigned long beatCount = 0;

// =====================================================
// BEAT DETECTION
// =====================================================

int lastSignal = 0;
boolean trendUp = false;
int peakSignal = 0;

// =====================================================
// PHASE TRACKING
// =====================================================

byte currentPhase = 0;  // 0=baseline, 1=math, 2=social_media

unsigned long lastDataSend = 0;
const unsigned long SEND_INTERVAL = 1000;

// =====================================================
// FUNCTIONS
// =====================================================

void calculateRMSSD() {
  if (validRRCount < 2) {
    currentRMSSD = 0;
    return;
  }

  float sumSquares = 0.0;
  int count = 0;

  for (int i = 0; i < validRRCount - 1; i++) {
    float diff = (float)rrIntervals[i + 1] - rrIntervals[i];
    sumSquares += diff * diff;
    count++;
  }

  if (count > 0) {
    currentRMSSD = sqrt(sumSquares / count);
  }
}

void updateAverageBPM() {
  if (validRRCount == 0) {
    averageBPM = 0;
    return;
  }

  float bpmSum = 0.0;
  for (int i = 0; i < validRRCount; i++) {
    bpmSum += 60000.0 / rrIntervals[i];
  }

  averageBPM = bpmSum / validRRCount;
}

void sendDataViaSerial() {
  const char* phases[] = {"baseline", "math", "social_media"};

  Serial.print(F("DATA,"));
  Serial.print(phases[currentPhase]);
  Serial.print(F(","));
  Serial.print(averageBPM, 1);
  Serial.print(F(","));
  Serial.print(currentRMSSD, 1);
  Serial.print(F(","));
  Serial.println(beatCount);
}

void processSerialCommand() {
  String command = Serial.readStringUntil('\n');
  command.trim();

  if (command.startsWith("PHASE,")) {
    String phase = command.substring(6);
    if (phase == "baseline") currentPhase = 0;
    else if (phase == "math") currentPhase = 1;
    else if (phase == "social_media") currentPhase = 2;

    // Reset metrics on phase change
    rrSpot = 0;
    validRRCount = 0;
    currentBPM = 0;
    averageBPM = 0;
    currentRMSSD = 0;
    beatCount = 0;
    lastBeatTime = 0;

    for (int i = 0; i < RR_BUFFER_SIZE; i++) {
      rrIntervals[i] = 0;
    }

    Serial.print(F("PHASE_CHANGED,"));
    Serial.println(phase);
  }
  else if (command == "RESET") {
    beatCount = 0;
    rrSpot = 0;
    validRRCount = 0;
    averageBPM = 0;
    currentRMSSD = 0;
    Serial.println(F("RESET_OK"));
  }
}

// =====================================================
// SETUP
// =====================================================

void setup() {
  Serial.begin(9600);
  delay(1000);

  Serial.println();
  Serial.println(F("========================================"));
  Serial.println(F("FOMO STUDY - HRV MONITOR"));
  Serial.println(F("Final Working Version"));
  Serial.println(F("========================================"));
  Serial.println();

  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

  Serial.println(F("Ready for heartbeat detection"));
  Serial.println();
}

// =====================================================
// MAIN LOOP
// =====================================================

void loop() {
  // Handle commands
  if (Serial.available() > 0) {
    processSerialCommand();
  }

  // Read sensor
  int currentSignal = analogRead(PULSE_SENSOR_PIN);

  // Rising edge: signal goes up above threshold
  if (currentSignal > 550 && currentSignal > lastSignal) {
    trendUp = true;
    if (currentSignal > peakSignal) {
      peakSignal = currentSignal;
    }
  }

  // Falling edge: signal drops below threshold with good peak
  if (currentSignal < 550 && trendUp && (peakSignal - 550) > 30) {
    trendUp = false;

    unsigned long currentTime = millis();

    // Calculate RR interval
    if (lastBeatTime != 0) {
      unsigned int rr = currentTime - lastBeatTime;

      // Validate: 300-1500ms (40-200 BPM)
      if (rr >= 300 && rr <= 1500) {

        // Store RR interval
        rrIntervals[rrSpot] = rr;
        rrSpot++;

        if (validRRCount < RR_BUFFER_SIZE) {
          validRRCount++;
        }

        rrSpot %= RR_BUFFER_SIZE;

        // Calculate BPM
        currentBPM = 60000.0 / rr;

        beatCount++;

        // LED blink
        digitalWrite(LED_PIN, HIGH);
        delay(25);
        digitalWrite(LED_PIN, LOW);

        // Debug output
        Serial.print(F("BEAT,"));
        Serial.print(currentBPM, 1);
        Serial.print(F(","));
        Serial.println(rr);
      }
    }

    lastBeatTime = currentTime;
    peakSignal = 0;
  }

  lastSignal = currentSignal;

  // Send data every 1 second
  if (millis() - lastDataSend >= SEND_INTERVAL) {
    lastDataSend = millis();

    calculateRMSSD();
    updateAverageBPM();
    sendDataViaSerial();
  }

  delay(2);
}
