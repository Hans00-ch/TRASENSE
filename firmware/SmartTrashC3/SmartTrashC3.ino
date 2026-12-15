// ESP32C3 Dev Module | PubSubClient 2.8 | ArduinoJson 7
// Pertahankan rangkaian sensor dan pembagi tegangan ECHO pada proposal.
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include "config.h"

#define BIN_ID 1  // upload dengan 1 untuk board pertama, lalu 2 untuk board kedua
static_assert(BIN_ID == 1 || BIN_ID == 2, "BIN_ID harus 1 atau 2");
constexpr int TRIG_PIN = 4, ECHO_PIN = 5;
constexpr uint32_t PERIOD = 3000;
WiFiClient transport;
PubSubClient mqtt(transport);
const String topic = "trash/bin" + String(BIN_ID) + "/distance";
const String clientId = "trash-node-" + String(BIN_ID);
uint32_t lastAttempt = 0, lastRead = 0, lastWifi = 0;

float measure() {
  float samples[5];
  int n = 0;
  for (int i = 0; i < 5; ++i) {
    digitalWrite(TRIG_PIN, LOW);
    delayMicroseconds(2);
    digitalWrite(TRIG_PIN, HIGH);
    delayMicroseconds(10);
    digitalWrite(TRIG_PIN, LOW);
    float cm = pulseIn(ECHO_PIN, HIGH, 30000UL) * 0.01715f;
    if (cm >= 2 && cm <= 400) {
      int j = n++;
      while (j > 0 && samples[j-1] > cm) {
        samples[j] = samples[j-1];
        --j;
      }
      samples[j] = cm;
    }
    delay(60);
  }
  if (!n) return -1;
  return (samples[n/2] + samples[(n-1)/2]) / 2;
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  digitalWrite(TRIG_PIN, LOW);
  pinMode(ECHO_PIN, INPUT);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setKeepAlive(20);
  mqtt.setSocketTimeout(4);
  Serial.printf("\nNode %d -> %s:%u | %s\n", BIN_ID, MQTT_HOST, MQTT_PORT, topic.c_str());
}

void loop() {
  const uint32_t now = millis();
  delay(10);
  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastWifi >= 12000) {
      lastWifi = now;
      Serial.println("Mencari WiFi...");
      WiFi.reconnect();
    }
    return;
  }
  if (!mqtt.connected()) {
    if (now - lastAttempt < 5000) return;
    lastAttempt = now;
    bool ok = MQTT_USER[0] ? mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASSWORD)
                           : mqtt.connect(clientId.c_str());
    if (!ok) {
      Serial.printf("MQTT gagal, rc=%d\n", mqtt.state());
      return;
    }
    Serial.printf("MQTT terhubung | IP %s\n", WiFi.localIP().toString().c_str());
  }
  mqtt.loop();
  if (now - lastRead < PERIOD) return;
  lastRead = now;
  float cm = measure();
  if (cm < 0) {
    Serial.println("Tidak ada sampel valid");
    return;
  }
  JsonDocument doc;
  doc["distance_cm"] = roundf(cm * 10) / 10;
  doc["rssi"] = WiFi.RSSI();
  char payload[96];
  serializeJson(doc, payload, sizeof(payload));
  // Tanpa retain agar pesan lama tidak tampak sebagai pembacaan baru.
  if (mqtt.publish(topic.c_str(), payload, false))
    Serial.printf("[%s] %s\n", topic.c_str(), payload);
  else Serial.println("Gagal mengirim data");
}
