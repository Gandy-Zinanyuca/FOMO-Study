/**
 * FOMO Study - Heart Rate HRV Sensor
 * Detects heartbeats, calculates RMSSD, and sends data to server
 *
 * Hardware:
 * - ESP32 microcontroller
 * - MAX30102 pulse oximeter sensor (on finger)
 * - WiFi module (built into ESP32)
 *
 * Connections:
 * - MAX30102 SDA -> ESP32 GPIO 21
 * - MAX30102 SCL -> ESP32 GPIO 22
 * - MAX30102 VCC -> ESP32 3.3V
 * - MAX30102 GND -> ESP32 GND
 */

#include <Wire.h>
#include <MAX30105.h>  // Install: Sketch > Include Library > Add .ZIP Library > SparkFun MAX30105
#include <heartRate.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// Network configuration
const char* ssid = "YOUR_SSID";
const char* password = "YOUR_PASSWORD";
const char* serverUrl = "http://localhost:3000";
String sessionId = "";

// Sensor configuration
MAX30105 particleSensor;

// HRV calculation
const byte RATE_SIZE = 30;  // Averaging filter size
byte rates[RATE_SIZE];
byte rateSpot = 0;
long lastBeat = 0;
float beatsPerMinute = 0;
int beatCount = 0;
long[] irValues = new long[100];  // Store IR values for RMSSD calculation
int irIndex = 0;

// Phase tracking
String currentPhase = "";
const int SENSOR_LED_PIN = 2;

// Function prototypes
void setupWiFi();
void setupSensor();
void detectHeartbeat();
void calculateRMSSD();
void sendDataToServer();
void printHRVResults();

void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println("\n\n╔═══════════════════════════════════╗");
  Serial.println("║    FOMO Study - HRV Sensor        ║");
  Serial.println("╚═══════════════════════════════════╝\n");

  // Setup WiFi
  setupWiFi();

  // Setup sensor
  setupSensor();

  // Create session on server
  createSession();

  // LED indicator
  pinMode(SENSOR_LED_PIN, OUTPUT);
  digitalWrite(SENSOR_LED_PIN, LOW);

  Serial.println("\n✓ System ready. Waiting for phase start...\n");
}

void loop() {
  // Check sensor connection
  if (particleSensor.available() == false) {
    Serial.println("⚠ Sensor not responding. Check connection.");
    delay(1000);
    return;
  }

  // Read infrared value (finger detection)
  long irValue = particleSensor.getIR();

  // Store IR value for RMSSD calculation
  irValues[irIndex++] = irValue;
  if (irIndex >= 100) {
    irIndex = 0;
  }

  // Check if finger is detected
  if (irValue < 50000) {
    Serial.println("❌ Finger not detected. Move sensor position.");
    digitalWrite(SENSOR_LED_PIN, LOW);
    delay(100);
    return;
  }

  // Finger detected - turn on LED
  digitalWrite(SENSOR_LED_PIN, HIGH);

  // Display live HR
  Serial.print("IR: ");
  Serial.print(irValue);
  Serial.print(" | HR: ");
  Serial.print((int)beatsPerMinute);
  Serial.print(" bpm\n");

  // Detect heartbeat
  detectHeartbeat();

  // Send data periodically
  if (millis() % 1000 == 0) {  // Send every 1 second
    sendDataToServer();
  }

  // Display full results every 30 beats
  if (beatCount % 30 == 0 && beatCount > 0) {
    calculateRMSSD();
    printHRVResults();
  }

  particleSensor.nextSample();
}

void setupWiFi() {
  Serial.print("Connecting to WiFi: ");
  Serial.println(ssid);

  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n✓ WiFi connected");
    Serial.print("IP address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\n❌ WiFi connection failed. Continuing in offline mode.");
  }
}

void setupSensor() {
  Serial.println("\nInitializing MAX30102 sensor...");

  if (!particleSensor.begin(Wire, I2C_SPEED_FAST)) {
    Serial.println("❌ MAX30102 not found. Check connections.");
    while (1);
  }

  Serial.println("✓ MAX30102 initialized");

  // Configure sensor
  particleSensor.setup(60, 4, 2, 100, 411, 4096);  // Default settings

  // Clear the buffer
  particleSensor.clearFIFO();
}

void detectHeartbeat() {
  // Check for heartbeat
  if (checkForBeat(particleSensor.getIR()) == true) {
    // Calculate beats per minute
    long timeSinceLastBeat = millis() - lastBeat;
    lastBeat = millis();

    beatsPerMinute = 60 / (timeSinceLastBeat / 1000.0);

    // Constrain to realistic values
    if (beatsPerMinute < 255 && beatsPerMinute > 20) {
      rates[rateSpot++] = (byte)beatsPerMinute;
      rateSpot %= RATE_SIZE;

      // Average HR
      float averageHR = 0;
      for (byte x = 0; x < RATE_SIZE; x++) {
        averageHR += rates[x];
      }
      averageHR /= RATE_SIZE;

      Serial.print("♥ Beat detected! HR: ");
      Serial.print((int)averageHR);
      Serial.println(" bpm");

      beatCount++;
    }
  }
}

void calculateRMSSD() {
  /**
   * RMSSD = Root Mean Square of Successive Differences
   * Measures variability between consecutive heartbeats
   * Higher RMSSD = more variability = lower stress
   * Lower RMSSD = less variability = higher stress
   */

  if (rateSpot < 2) {
    Serial.println("⚠ Not enough data to calculate RMSSD");
    return;
  }

  float sumSquares = 0;
  int count = 0;

  // Calculate successive differences (RR intervals)
  for (int i = 0; i < rateSpot - 1; i++) {
    float rrInterval1 = 60000.0 / rates[i];  // Convert BPM to RR interval (ms)
    float rrInterval2 = 60000.0 / rates[i + 1];
    float difference = rrInterval2 - rrInterval1;

    sumSquares += (difference * difference);
    count++;
  }

  // Calculate RMSSD
  float rmssd = sqrt(sumSquares / count);

  // Calculate stress status
  String stressStatus = "UNKNOWN";
  if (rmssd > 50) {
    stressStatus = "RELAXED";
  } else if (rmssd > 30) {
    stressStatus = "NORMAL";
  } else if (rmssd > 20) {
    stressStatus = "ELEVATED";
  } else {
    stressStatus = "HIGH STRESS";
  }

  // Store for transmission
  currentPhase = getCurrentPhase();

  Serial.println("");
  Serial.print("RMSSD: ");
  Serial.print(rmssd, 1);
  Serial.print(" ms | Status: ");
  Serial.println(stressStatus);
  Serial.println("");
}

void sendDataToServer() {
  if (WiFi.status() != WL_CONNECTED) {
    return;  // Skip if not connected
  }

  // Prepare JSON payload
  StaticJsonDocument<200> doc;
  doc["sessionId"] = sessionId;
  doc["phase"] = currentPhase;
  doc["hr"] = (int)beatsPerMinute;
  doc["rmssd"] = rmssd;
  doc["beatCount"] = beatCount;
  doc["timestamp"] = millis();

  String jsonString;
  serializeJson(doc, jsonString);

  // Send to server
  HTTPClient http;
  String url = String(serverUrl) + "/api/hrv/" + sessionId;
  http.begin(url);
  http.addHeader("Content-Type", "application/json");

  int httpCode = http.POST(jsonString);

  if (httpCode > 0) {
    String response = http.getString();
    Serial.print("Server response: ");
    Serial.println(response);
  } else {
    Serial.println("Failed to send data");
  }

  http.end();
}

void createSession() {
  if (WiFi.status() != WL_CONNECTED) {
    sessionId = "OFFLINE_" + String(millis());
    Serial.println("Offline mode - Session ID: " + sessionId);
    return;
  }

  HTTPClient http;
  String url = String(serverUrl) + "/api/session/create";
  http.begin(url);
  http.addHeader("Content-Type", "application/json");

  int httpCode = http.POST("{}");

  if (httpCode == 200) {
    StaticJsonDocument<200> doc;
    deserializeJson(doc, http.getString());
    sessionId = doc["sessionId"].as<String>();

    Serial.print("✓ Session created: ");
    Serial.println(sessionId);
  } else {
    sessionId = "ERROR_" + String(millis());
    Serial.println("Failed to create session. Using local ID: " + sessionId);
  }

  http.end();
}

String getCurrentPhase() {
  // This would be set by server messages
  // For now, return current phase based on timing
  return "baseline";  // Update this based on phase messages from server
}

void printHRVResults() {
  Serial.println("\n╔═══════════════════════════════════╗");
  Serial.println("║      HRV ANALYSIS (30 beats)      ║");
  Serial.println("╚═══════════════════════════════════╝");
  Serial.print("Beats recorded: ");
  Serial.println(beatCount);
  Serial.print("Average BPM: ");
  Serial.println(beatsPerMinute, 1);
  Serial.print("RMSSD (ms): ");
  Serial.println(rmssd, 1);
  Serial.print("Stress Status: ");
  Serial.println(stressStatus);
  Serial.println("════════════════════════════════════\n");
}

// Heartbeat detection function (from SparkFun library)
boolean checkForBeat(long sample) {
  static int thresh = 525;
  static int p1 = 512;
  static int p2 = 512;
  static int i = 0;
  static int rate[10];
  static unsigned long samplesTaken = 0;
  static unsigned long freqCheck = 0;
  static unsigned long irValue = 0;

  samplesTaken++;

  if ((millis() - freqCheck) > 100) {
    freqCheck = millis();
    i++;
    i %= 10;
    rate[i] = samplesTaken;
    samplesTaken = 0;
  }

  irValue = sample;

  if (i == 0) {
    pulseIR = 0;
  }
  pulseIR += irValue;

  if (checkForBeat(sample) == true) {
    return true;
  }
  return false;
}
