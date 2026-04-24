# Rockola - Controlador de Jukebox con ESP32

Firmware completo para controlar una rockola electromecánica usando un ESP32 con framework Arduino y PlatformIO. Incluye portal cautivo WiFi, actualizaciones OTA, teclado numerico, encoder absoluto, display OLED, maquina de estados de reproduccion, y control remoto en tiempo real via WebSocket y Bluetooth Low Energy (BLE).

---

## Caracteristicas

- **Portal cautivo WiFi** — Configura credenciales WiFi desde cualquier dispositivo, sin necesidad de hardcodear SSID/password
- **Actualizaciones OTA** — Carga firmware remotamente via ElegantOTA en `/update`
- **mDNS** — Accede al dispositivo como `rockola.local` en la red local
- **Teclado fisico** — 11 teclas (0-9 + reset) via 2x PCF8574, entrada de 3 digitos (000-199)
- **Encoder absoluto** — PCF8574, BCD 8-bit, rango 0-99 por lado
- **Display OLED** — SSD1306 128x64, pantalla completa con FSM propia (disco actual / entrada de teclado / feedback visual)
- **Maquina de estados** — Ciclo completo: homing, soltar freno, buscar disco, frenar, bajar brazo, reproducir, subir brazo
- **Modo FREE PLAY** — Reproduccion aleatoria automatica tras 1 minuto de inactividad; la cola del usuario siempre tiene prioridad
- **Cola de canciones** — FIFO de hasta 20 canciones, desde teclado fisico o WebSocket
- **Modo CARGA** — Modo de carga de discos: mueve el magazine a una posicion objetivo (00-99) con freno automatico, accesible desde teclado (999) o WebSocket
- **WebSocket** — Servidor en `/ws` para encolar canciones y recibir estado en tiempo real
- **Bluetooth Low Energy (BLE)** — Control remoto via BLE usando NimBLE. Mismo protocolo JSON que WebSocket. Compatible con apps BLE genericas
- **Arquitectura por capas** — Logica de comandos independiente del transporte (CommandHandler). WebSocket y BLE comparten el mismo procesador de comandos
- **Interlocks de seguridad** — Motor magazine bloqueado si freno no esta suelto; parada de emergencia
- **Codigos de error** — Errores especificos por timeout, con reporte via WebSocket y display
- **Configuracion de tiempos** — Todos los timeouts y parametros temporales son ajustables en tiempo real via HTTP/WebSocket, con persistencia en NVS

---

## Hardware

### Componentes

| Componente | Descripcion | Bus/Interfaz |
|---|---|---|
| ESP32 DevKit | Microcontrolador principal | - |
| PCF8574 (x3) | Expansores I2C para encoder y teclado | I2C |
| SSD1306 | Display OLED 128x64 (0.96") | I2C |
| Encoder absoluto | 8-bit BCD, lectura de posicion del magazine | PCF8574 |
| Teclado 11 teclas | Teclas 0-9 + reset, activas en bajo | 2x PCF8574 |
| Solenoide freno | Controla el freno del magazine | GPIO |
| Solenoide selector | Selecciona lado A/B del disco | GPIO |
| TRIAC brazo | Motor AC del brazo (tonearm) | GPIO |
| TRIAC magazine | Motor AC del magazine (carrusel) | GPIO |
| Fin de carrera (x3) | Posicion disco, fin de aguja, brazo en reposo | GPIO |

### Mapa de pines

| Funcion | Pin | Tipo | Logica |
|---|---|---|---|
| I2C SDA | IO21 | - | - |
| I2C SCL | IO22 | - | - |
| PCF8574 Encoder | 0x20 | I2C | BCD, 8-bit |
| PCF8574 Teclado A | 0x21 | I2C | Teclas 0-7, activo bajo |
| PCF8574 Teclado B | 0x22 | I2C | Teclas 8, 9, reset, activo bajo |
| SSD1306 OLED | 0x3C | I2C | 128x64 |
| MAG_BRAKE_CTRL | IO32 | OUTPUT | HIGH = freno suelto (magazine gira) |
| SIDE_SELECT_CTRL | IO33 | OUTPUT | HIGH = lado B, LOW = lado A |
| TRIAC_ARM | IO26 | OUTPUT | HIGH = motor brazo encendido |
| TRIAC_MAGAZINE | IO25 | OUTPUT | HIGH = motor magazine encendido |
| DISC_POS | IO27 | INPUT_PULLUP | LOW = brazo sobre el disco |
| CANCEL | IO14 | INPUT_PULLUP | LOW = cancel / aguja al final |
| ARM_HOME | IO13 | INPUT_PULLUP | LOW = brazo en reposo |

### Direcciones I2C — PCF8574 (A0/A1/A2)

Los 3 expansores PCF8574 usan la variante estándar (base `0x20`). La dirección se configura con los pines A0, A1 y A2 a VCC o GND:

| Dispositivo | Dirección | A2 | A1 | A0 |
|---|---|---|---|---|
| Encoder (BCD) | `0x20` | GND | GND | GND |
| Teclado A (teclas 0–7) | `0x21` | GND | GND | VCC |
| Teclado B (teclas 8, 9, reset) | `0x22` | GND | VCC | GND |

> **Nota:** Si se usa la variante PCF8574**A**, la base cambia a `0x38`. Ajustar en `pins_config.h`.

### Logica del freno

- `MAG_BRAKE_CTRL = HIGH` → Solenoide energizado → Freno **suelto** → Magazine puede girar
- `MAG_BRAKE_CTRL = LOW` → Solenoide desenergizado → Freno **aplicado** → Magazine frenado
- **Interlock**: El motor del magazine solo se activa si el freno esta suelto. Si el freno se aplica, el motor se apaga automaticamente.

### Rango de discos

- Discos `000` a `099` → Lado A (encoder 0-99)
- Discos `100` a `199` → Lado B (encoder 0-99)
- El magazine no tiene posicion home — se queda donde esta tras reproducir

---

## Dependencias

Definidas en `platformio.ini`:

| Libreria | Version | Uso |
|---|---|---|
| AsyncTCP | >= 3.3.7 | TCP asincrono para ESP32 |
| ESPAsyncWebServer | >= 3.7.3 | Servidor web asincrono + WebSocket |
| ElegantOTA | >= 3.1.7 | Actualizaciones OTA via navegador |
| U8g2 | >= 2.35.30 | Driver para display OLED SSD1306 |
| ArduinoJson | >= 7.4.1 | Serializacion/deserializacion JSON |
| NimBLE-Arduino | >= 2.1.2 | Bluetooth Low Energy (GATT server) |

Librerias del framework (incluidas automaticamente): WiFi, Wire, ESPmDNS, DNSServer, Preferences, LittleFS.

---

## Estructura del proyecto

```
Rockola/
├── platformio.ini              Configuracion de PlatformIO
├── partitions.csv              Tabla de particiones (2x 1.375MB app OTA + 1.125MB LittleFS)
├── README.md                   Este archivo
├── data/                       Archivos de la SPA (servidos desde LittleFS)
│   └── index.html              Pagina principal (placeholder o SPA real)
├── include/
│   ├── pins_config.h           Configuracion centralizada de pines y direcciones
│   ├── WifiManager.h           Gestion de credenciales WiFi (NVS)
│   ├── CaptivePortal.h         Portal cautivo en modo AP
│   ├── AppServer.h             Servidor web principal (rutas + OTA + WS)
│   ├── RockolaWS.h             Transporte WebSocket
│   ├── RockolaBLE.h            Transporte BLE (NimBLE)
│   ├── CommandHandler.h        Procesador de comandos transport-agnostic
│   ├── Keypad.h                Lectura de teclado via PCF8574
│   ├── KeypadInput.h           Maquina de estados de entrada de 3 digitos
│   ├── Encoder.h               Encoder absoluto BCD via PCF8574
│   ├── Display.h               Display OLED SSD1306
│   ├── SongQueue.h             Cola FIFO de canciones
│   ├── Actuators.h             Control de solenoides y TRIACs
│   ├── EndStops.h              Lectura de fines de carrera
│   ├── PlaybackFSM.h           Maquina de estados de reproduccion
│   ├── TaskManager.h           Creacion de tareas FreeRTOS multi-core
│   ├── RockolaConfig.h         Configuracion de tiempos parametrizable (NVS)
│   ├── portal_html.h           HTML del portal cautivo
│   └── station_html.h          HTML del modo estacion
└── src/
    ├── main.cpp                Orquestacion principal (setup + loop)
    ├── WifiManager.cpp
    ├── CaptivePortal.cpp
    ├── AppServer.cpp
    ├── RockolaWS.cpp
    ├── RockolaBLE.cpp
    ├── CommandHandler.cpp
    ├── Keypad.cpp
    ├── KeypadInput.cpp
    ├── Encoder.cpp
    ├── Display.cpp
    ├── SongQueue.cpp
    ├── Actuators.cpp
    ├── EndStops.cpp
    ├── PlaybackFSM.cpp
    ├── TaskManager.cpp
    ├── RockolaConfig.cpp
    └── WifiManager.cpp
```

---

## Arquitectura FreeRTOS (multi-core)

El firmware utiliza ambos cores del ESP32 para separar operaciones criticas de tiempo real (GPIO) de operaciones tolerantes a latencia (I2C):

| Core | Tarea | Prioridad | Subsistemas | Frecuencia |
|---|---|---|---|---|
| Core 0 | `taskFSM` | 5 (alta) | EndStops + PlaybackFSM | ~1 kHz |
| Core 1 | `taskI2C` | 3 (media) | Encoder + KeypadInput + SongQueue | ~200 Hz |
| Core 1 | `loop()` | 1 (baja) | WiFi, WebSocket, BLE, OTA, Display, Serial | ~100 Hz |

### Comunicacion entre cores

- **Volatile flags**: `_emergencyRequested`, `_loadRequested`, `_loadTargetReq` — escritura desde Core 1 (WS/Keypad), lectura desde Core 0 (FSM)
- **Spinlock (portMUX)**: Protege `takeSnapshot()` para que cualquier core pueda leer el estado completo de la FSM de forma atomica
- **SongQueue**: Protegida internamente con mutex FreeRTOS — segura para acceso concurrente

### Asignacion de pullups (EndStops)

Los fines de carrera usan pullups internas del ESP32. Solo se activa el pullup del endstop relevante segun el estado actual de la FSM, para evitar lecturas espurias cuando multiples endstops estan cableados en serie.

---

## Compilar y cargar

### Requisitos

- [PlatformIO CLI](https://platformio.org/install/cli) o PlatformIO IDE (VS Code)

### Compilar

```bash
pio run
```

### Cargar por USB

```bash
pio run --target upload
```

### Cargar por OTA

1. Compila el proyecto: `pio run`
2. El binario se genera en `.pio/build/esp32dev/firmware.bin`
3. Abre `http://rockola.local/update` en el navegador
4. Selecciona el archivo `firmware.bin` y sube

### Cargar SPA (filesystem)

La interfaz web SPA se sirve desde LittleFS. Para actualizarla:

1. Coloca los archivos de tu SPA (build/dist) en la carpeta `data/`
2. Genera la imagen: `pio run --target buildfs`
3. Sube al ESP32 por USB: `pio run --target uploadfs`

El servidor soporta gzip automatico: si existe `archivo.gz`, ESPAsyncWebServer lo sirve comprimido. Para SPAs con client-side routing, cualquier ruta desconocida devuelve `index.html`.

---

## Configuracion WiFi

### Primer uso (portal cautivo)

1. El ESP32 crea un access point llamado **Rockola-Setup**
2. Conectate desde tu celular/laptop a esa red
3. El portal cautivo se abre automaticamente (o navega a `http://192.168.4.1`)
4. Selecciona tu red WiFi, ingresa la contrasena, y guarda
5. El ESP32 se reinicia y se conecta a tu red

### Modo estacion

Una vez conectado a tu red:

- Accede via `http://rockola.local` (mDNS)
- O por la IP asignada (visible en el monitor serial)

### Resetear credenciales

- Navega a `http://rockola.local/reset-wifi`
- El ESP32 borra las credenciales guardadas y reinicia en modo portal

---

## Endpoints HTTP

| Ruta | Metodo | Descripcion |
|---|---|---|
| `/` | GET | SPA principal (servida desde LittleFS) |
| `/update` | GET | Interfaz de ElegantOTA para cargar firmware |
| `/status` | GET | Estado del sistema en JSON |
| `/reset-wifi` | GET | Borra credenciales WiFi y reinicia (devuelve JSON) |
| `/scan/start` | GET | Inicia escaneo asincrono de redes WiFi |
| `/scan/results` | GET | Resultados del escaneo WiFi (polling hasta `ready: true`) |
| `/connect` | POST | Conectar a una red WiFi (body: `ssid` + `pass` URL-encoded) |
| `/config` | GET | Configuracion actual de tiempos en JSON |
| `/config` | POST | Modificar parametros de tiempo (body: JSON con pares clave/valor) |
| `/config/reset` | POST | Restaurar todos los tiempos a valores de fabrica |
| `/ws` | WebSocket | Comunicacion en tiempo real |

### Detalle de endpoints

#### GET `/status`

Devuelve el estado actual del dispositivo.

```json
{
  "connected": true,
  "ssid": "MiRedWiFi",
  "ip": "192.168.1.42",
  "rssi": -55,
  "uptime": 3600,
  "freeHeap": 245000
}
```

| Campo | Tipo | Descripcion |
|---|---|---|
| `connected` | boolean | Siempre `true` en modo estacion |
| `ssid` | string | Nombre de la red WiFi conectada |
| `ip` | string | Direccion IP asignada |
| `rssi` | number | Intensidad de senal en dBm (ej: -55) |
| `uptime` | number | Segundos desde el arranque del ESP32 |
| `freeHeap` | number | Memoria heap libre en bytes |

#### GET `/reset-wifi`

Borra las credenciales WiFi guardadas en NVS y reinicia el ESP32 en modo portal cautivo.

```json
{"ok": true}
```

#### GET `/scan/start`

Inicia un escaneo asincrono de redes WiFi. El escaneo tarda unos segundos; consultar `/scan/results` para obtener los resultados.

```json
{"ok": true}
```

#### GET `/scan/results`

Devuelve los resultados del escaneo WiFi. Si el escaneo aun no termina, `ready` es `false` — reintentar cada 1 segundo.

```json
{
  "ready": true,
  "networks": [
    { "ssid": "MiRedWiFi", "rssi": -45, "open": false },
    { "ssid": "Vecino", "rssi": -72, "open": true }
  ]
}
```

| Campo | Tipo | Descripcion |
|---|---|---|
| `ready` | boolean | `true` si el escaneo termino |
| `networks` | array | Lista de redes encontradas (solo si `ready`) |
| `networks[].ssid` | string | Nombre de la red |
| `networks[].rssi` | number | Intensidad de senal en dBm (mayor = mejor) |
| `networks[].open` | boolean | `true` si la red no tiene contrasena |

Las redes se devuelven ordenadas por intensidad de senal (la mas fuerte primero), sin duplicados.

#### POST `/connect`

Guarda las credenciales de la red WiFi seleccionada y reinicia el ESP32. El dispositivo se conectara a la nueva red al arrancar.

**Content-Type**: `application/x-www-form-urlencoded`

| Parametro | Requerido | Descripcion |
|---|---|---|
| `ssid` | Si | Nombre de la red WiFi |
| `pass` | No | Contrasena (omitir para redes abiertas) |

**Respuesta exitosa:**
```json
{"ok": true}
```

**Error (falta SSID):**
```json
{"ok": false, "error": "Falta SSID"}
```

#### GET `/config`

Devuelve la configuracion actual de todos los parametros de tiempo. Los valores se cargan desde NVS al arrancar y se pueden modificar en tiempo real.

```json
{
  "brakeSettleMs": 200,
  "seekTimeoutMs": 30000,
  "armTimeoutMs": 10000,
  "playTimeoutMs": 180000,
  "homingTimeoutMs": 10000,
  "freePlayIdleMs": 60000,
  "freePlaySongMs": 30000,
  "freePlayRestMs": 300000,
  "freePlayBurstSize": 5,
  "seekStableTicks": 10,
  "feedbackDurationMs": 1200,
  "inputTimeoutMs": 5000,
  "debounceMs": 40
}
```

Ver la seccion [Configuracion de tiempos](#configuracion-de-tiempos) para la descripcion de cada parametro.

#### POST `/config`

Modifica uno o mas parametros de tiempo. Solo se envian los parametros que se quieren cambiar; los demas conservan su valor actual. Los cambios se persisten en NVS inmediatamente.

**Content-Type**: `application/json`

**Body**: Objeto JSON con los parametros a modificar.

```json
{
  "brakeSettleMs": 300,
  "freePlayBurstSize": 3
}
```

**Respuesta**: La configuracion completa actualizada (mismo formato que `GET /config`).

Las claves no reconocidas se ignoran silenciosamente. Los valores deben ser numeros enteros positivos.

#### POST `/config/reset`

Restaura todos los parametros de tiempo a sus valores de fabrica y persiste en NVS.

**Respuesta**: La configuracion completa con los valores por defecto (mismo formato que `GET /config`).

---

## Arquitectura por capas (Transport Layer)

El firmware separa la logica de comandos del transporte de red. Todos los comandos (`enqueue`, `status`, `skip`, `stop`, etc.) pasan por `CommandHandler`, que es independiente del transporte. WebSocket y BLE son capas de transporte que delegan al mismo procesador de comandos.

```mermaid
graph TD
    WS["RockolaWS<br/>(WebSocket)"] --> CMD["CommandHandler<br/>Logica de comandos"]
    BLE["RockolaBLE<br/>(Bluetooth LE)"] --> CMD
    HTTP["AppServer<br/>(HTTP REST)"] --> CFG[RockolaConfig]
    CMD --> Q[SongQueue]
    CMD --> FSM[PlaybackFSM]
    CMD --> ENC[Encoder]
    CMD --> CFG
```

### CommandHandler

Recibe un buffer JSON crudo y retorna un `Result`:

```cpp
struct Result {
    String response;     // JSON de respuesta para el cliente solicitante
    bool   broadcast;    // true si los transportes deben emitir el nuevo estado
    bool   restart;      // true si el ESP debe reiniciarse tras responder
};
```

Ambos transportes (WebSocket y BLE) usan exactamente la misma interfaz:
1. Reciben datos del cliente
2. Llaman `cmd.execute(data, len)`
3. Envian `result.response` al cliente
4. Si `result.broadcast`, emiten estado a todos los clientes suscritos

---

## API WebSocket

### Conexion

El servidor WebSocket esta disponible en el endpoint `/ws`, tanto en modo AP como en modo estacion.

```
ws://rockola.local/ws
ws://192.168.4.1/ws      (en modo AP)
```

Al conectarse, el servidor envia inmediatamente el estado actual.

### Comandos (cliente → ESP32)

#### Encolar cancion

```json
{"cmd": "enqueue", "disk": 42}
```

- `disk`: Numero de disco, rango 0-199
- Discos 0-99 = lado A, 100-199 = lado B
- Respuesta: broadcast de estado a todos los clientes
- Error si cola llena: `{"error": "queue full"}`
- Error si disco invalido: `{"error": "invalid disk number"}`

#### Solicitar estado

```json
{"cmd": "status"}
```

Responde con el estado actual (mismo formato que el broadcast).

#### Parada de emergencia

```json
{"cmd": "emergency_stop"}
```

Apaga todos los actuadores inmediatamente y pone la FSM en estado ERROR.

#### Saltar cancion actual

```json
{"cmd": "skip"}
```

Salta la cancion o disco actual y pasa inmediatamente a la siguiente cancion en la cola.
- Si la cola tiene canciones, se reproduce la siguiente inmediatamente.
- Si la cola esta vacia, vuelve a IDLE (y tras 1 minuto sin actividad entra en FREE PLAY).
- Durante FREE PLAY, salta al siguiente disco aleatorio sin esperar.
- No tiene efecto si la rockola esta en IDLE, HOMING o ERROR.

#### Detener todo y limpiar cola

```json
{"cmd": "stop"}
```

Detiene la reproduccion inmediatamente, limpia la cola de canciones completa y regresa el brazo a la posicion de reposo (homing).
- Cancela toda actividad (reproduccion, busqueda de disco, modo carga).
- Limpia la cola de canciones por completo.
- Sube el brazo a home si no estaba ya en reposo.
- **Si estaba en modo FREE PLAY**: entra en el periodo de descanso de 5 minutos; al terminar el descanso retoma automaticamente el modo aleatorio con una nueva rafaga.
- **Si NO estaba en FREE PLAY**: queda en IDLE normal, listo para recibir nuevas canciones.
- Funciona desde cualquier estado.

#### Modo carga (toggle)

```json
{"cmd": "load_mode"}
```

Entra o sale del modo de carga de discos. Solo funciona desde IDLE o ERROR. Al entrar, el brazo hace homing y el freno se libera. Al salir, el freno se aplica y vuelve a IDLE.

#### Avanzar magazine (modo carga)

```json
{"cmd": "load_advance", "target": 42}
```

- `target`: Posicion objetivo del magazine, rango 0-99
- Solo funciona en modo carga (LOAD_IDLE)
- El magazine se mueve a la posicion indicada y frena automaticamente
- Error si target fuera de rango: `{"error": "target out of range (0-99)"}`

#### Obtener configuracion de tiempos

```json
{"cmd": "get_config"}
```

Responde con la configuracion completa de todos los parametros de tiempo:

```json
{
  "config": {
    "brakeSettleMs": 200,
    "seekTimeoutMs": 30000,
    "armTimeoutMs": 10000,
    "playTimeoutMs": 180000,
    "homingTimeoutMs": 10000,
    "freePlayIdleMs": 60000,
    "freePlaySongMs": 30000,
    "freePlayRestMs": 300000,
    "freePlayBurstSize": 5,
    "seekStableTicks": 10,
    "feedbackDurationMs": 1200,
    "inputTimeoutMs": 5000,
    "debounceMs": 40
  }
}
```

| Campo | Tipo | Default | Descripcion |
|---|---|---|---|
| `brakeSettleMs` | number | 200 | Tiempo de estabilizacion del freno al soltar/aplicar (ms) |
| `seekTimeoutMs` | number | 30000 | Timeout de busqueda del disco en el magazine (ms) |
| `armTimeoutMs` | number | 10000 | Timeout para bajar/subir el brazo (ms) |
| `playTimeoutMs` | number | 180000 | Timeout maximo de reproduccion por cancion (ms) |
| `homingTimeoutMs` | number | 10000 | Timeout del brazo regresando a reposo (ms) |
| `freePlayIdleMs` | number | 60000 | Tiempo de inactividad antes de activar FREE PLAY (ms) |
| `freePlaySongMs` | number | 30000 | Duracion maxima por cancion en FREE PLAY (ms) |
| `freePlayRestMs` | number | 300000 | Descanso entre rafagas de FREE PLAY (ms) |
| `freePlayBurstSize` | number | 5 | Canciones por rafaga en FREE PLAY |
| `seekStableTicks` | number | 10 | Lecturas consecutivas estables del encoder para confirmar posicion |
| `feedbackDurationMs` | number | 1200 | Duracion del feedback visual (OK/No valido) en el display (ms) |
| `inputTimeoutMs` | number | 5000 | Timeout de entrada de digitos en el teclado (ms) |
| `debounceMs` | number | 40 | Tiempo de debounce del teclado fisico (ms) |

#### Modificar un parametro de tiempo

```json
{"cmd": "set_config", "key": "brakeSettleMs", "value": 300}
```

- `key`: Nombre del parametro (ver tabla en [Configuracion de tiempos](#configuracion-de-tiempos))
- `value`: Nuevo valor numerico entero positivo
- El cambio se aplica inmediatamente y se persiste en NVS
- Responde con la configuracion completa actualizada (mismo formato que `get_config`)
- Error si clave no reconocida: `{"error": "unknown config key"}`

#### Restaurar tiempos de fabrica

```json
{"cmd": "reset_config"}
```

Restaura todos los parametros a sus valores de fabrica y persiste en NVS. Responde con la configuracion completa restaurada (mismo formato que `get_config`).

### Broadcast de estado (ESP32 → clientes)

El servidor emite automaticamente el estado a todos los clientes conectados:

- Cada 250ms (4 Hz) si hay clientes conectados
- Inmediatamente al cambiar de estado en la FSM
- Inmediatamente al encolar una cancion

```json
{
  "state": "PLAYING",
  "disk": 42,
  "encoder": 42,
  "queueCount": 3,
  "queue": [5, 17, 99],
  "errorCode": "NONE",
  "freePlay": false,
  "loading": false
}
```

| Campo | Tipo | Descripcion |
|---|---|---|
| `state` | string | Estado actual de la FSM (ver tabla abajo) |
| `disk` | number | Disco en reproduccion (-1 si ninguno) |
| `encoder` | number | Posicion actual del encoder (0-99) |
| `queueCount` | number | Cantidad de canciones en cola |
| `queue` | number[] | Numeros de disco en cola (orden FIFO) |
| `errorCode` | string | Codigo de error actual (ver tabla de codigos de error) |
| `freePlay` | boolean | `true` si la rockola esta en modo FREE PLAY automatico |
| `loading` | boolean | `true` si la rockola esta en modo CARGA de discos |

### Errores

```json
{"error": "invalid JSON"}
{"error": "invalid disk number"}
{"error": "queue full"}
{"error": "unknown command"}
```

### Ejemplo JavaScript (navegador)

```javascript
// Conectar al WebSocket de la Rockola
const ws = new WebSocket('ws://rockola.local/ws');

ws.onopen = () => {
  console.log('Conectado a la Rockola');

  // Encolar disco 042 (lado A)
  ws.send(JSON.stringify({ cmd: 'enqueue', disk: 42 }));

  // Encolar disco 150 (lado B)
  ws.send(JSON.stringify({ cmd: 'enqueue', disk: 150 }));
};

ws.onmessage = (event) => {
  const state = JSON.parse(event.data);

  // Verificar si es un error
  if (state.error) {
    console.error('Error:', state.error);
    return;
  }

  // Actualizar la interfaz con el estado
  console.log('Estado:', state.state);
  console.log('Disco actual:', state.disk === -1 ? 'Ninguno' : state.disk);
  console.log('Encoder:', state.encoder);
  console.log('Cola:', state.queue);
  console.log('En cola:', state.queueCount);
  console.log('Error:', state.errorCode);

  // Verificar si la FSM esta en error
  if (state.state === 'ERROR') {
    console.error('FSM Error:', state.errorCode);
  }
};

ws.onclose = () => {
  console.log('Desconectado de la Rockola');
};

ws.onerror = (error) => {
  console.error('Error de WebSocket:', error);
};

// Solicitar estado manualmente
function requestStatus() {
  ws.send(JSON.stringify({ cmd: 'status' }));
}

// Parada de emergencia
function emergencyStop() {
  ws.send(JSON.stringify({ cmd: 'emergency_stop' }));
}

// Encolar un disco por numero
function enqueueDisk(diskNumber) {
  if (diskNumber < 0 || diskNumber > 199) {
    console.error('Disco fuera de rango (0-199)');
    return;
  }
  ws.send(JSON.stringify({ cmd: 'enqueue', disk: diskNumber }));
}
```

### Ejemplo con websocat (linea de comandos)

```bash
# Instalar websocat: https://github.com/nictools/websocat
# Conectar al WebSocket
websocat ws://rockola.local/ws

# Una vez conectado, el servidor envia el estado actual.
# Escribe comandos JSON y presiona Enter:

{"cmd":"enqueue","disk":42}
{"cmd":"enqueue","disk":150}
{"cmd":"status"}
{"cmd":"emergency_stop"}
```

### Ejemplo con wscat (Node.js)

```bash
# Instalar: npm install -g wscat
wscat -c ws://rockola.local/ws

# Encolar disco
> {"cmd":"enqueue","disk":42}

# Ver estado
> {"cmd":"status"}
```

---

## API BLE (Bluetooth Low Energy)

El firmware expone un servidor BLE GATT que permite controlar la rockola desde cualquier app BLE generica (nRF Connect, LightBlue, etc.) o desde una app propia. El protocolo es **identico al WebSocket** — los mismos comandos JSON funcionan en ambos transportes.

### Conexion

| Parametro | Valor |
|---|---|
| Nombre del dispositivo | `Rockola` |
| Potencia de transmision | +6 dBm |
| Max clientes simultaneos | 3 |
| MTU | Negociado automaticamente por NimBLE (hasta 512 bytes) |

El dispositivo anuncia continuamente mientras tenga capacidad para mas conexiones. Al alcanzar 3 clientes, deja de anunciar hasta que uno se desconecte.

### Servicio GATT

**Service UUID**: `6b726f01-7262-4c61-a265-6e7669617200`

| Caracteristica | UUID | Propiedades | Descripcion |
|---|---|---|---|
| Command | `6b726f02-7262-4c61-a265-6e7669617200` | Write | El cliente escribe comandos JSON aqui |
| Response | `6b726f03-7262-4c61-a265-6e7669617200` | Read, Notify | Respuesta al ultimo comando |
| State | `6b726f04-7262-4c61-a265-6e7669617200` | Read, Notify | Estado periodico de la rockola |

### Protocolo

Los comandos y respuestas usan **exactamente el mismo formato JSON** que la [API WebSocket](#api-websocket). Todos los comandos documentados en esa seccion funcionan identicamente via BLE.

**Ejemplo — encolar disco 42:**
```
Escribir en Command: {"cmd":"enqueue","disk":42}
Notificacion en Response: (broadcast de estado actualizado)
```

**Ejemplo — solicitar estado:**
```
Escribir en Command: {"cmd":"status"}
Notificacion en Response: {"state":"IDLE","disk":-1,"encoder":42,...}
```

### Flujo de uso

1. **Escanear** — Buscar el dispositivo BLE llamado `Rockola`
2. **Conectar** — Establecer conexion GATT
3. **Suscribirse** — Activar notificaciones en **State** (y opcionalmente **Response**)
   - Al suscribirse a State, se recibe el estado actual inmediatamente
4. **Enviar comandos** — Escribir JSON en la caracteristica **Command**
   - La respuesta llega como notificacion en **Response**
   - Si el comando cambia el estado, todos los clientes suscritos a **State** reciben actualizacion
5. **Recibir estado** — Las notificaciones de **State** se emiten a 2 Hz maximo (cada 500ms), con debounce de 100ms en cambios rapidos de estado

### Notificaciones de estado

| Condicion | Comportamiento |
|---|---|
| Sin clientes conectados | No se generan notificaciones (ahorro de CPU) |
| Clientes conectados, sin cambios | Notificacion cada 500ms |
| Cambio de estado FSM | Notificacion inmediata (debounce 100ms) |
| Comando que cambia estado | Notificacion inmediata a todos los suscritos |

### Coexistencia WiFi + BLE

El ESP32 soporta WiFi y BLE simultaneamente. NimBLE usa el controlador Bluetooth nativo del ESP32 con time-division automatica. En la practica:

- **WebSocket y BLE funcionan en paralelo** sin interferencia
- El mismo `CommandHandler` procesa comandos de ambos transportes
- Un comando enviado por BLE dispara broadcast de estado tanto por BLE como por WebSocket (y viceversa)
- La latencia de BLE puede aumentar ligeramente bajo trafico WiFi intenso, pero es imperceptible para uso interactivo

### Ejemplo con nRF Connect (Android/iOS)

1. Abrir nRF Connect → Scanner → buscar "Rockola"
2. Conectar al dispositivo
3. Expandir el servicio `6b726f01-...`
4. En la caracteristica **State** (`6b726f04-...`), tocar el icono de suscripcion (flecha abajo)
5. En la caracteristica **Command** (`6b726f02-...`), tocar el icono de escritura (flecha arriba)
6. Escribir como UTF-8: `{"cmd":"status"}` → Enviar
7. La respuesta aparece como notificacion en **Response** (`6b726f03-...`)

---

## Maquina de estados (FSM)

La reproduccion sigue un ciclo mecanico completo controlado por la FSM:

```mermaid
stateDiagram-v2
    [*] --> HOMING : Boot

    HOMING --> IDLE : ARM_HOME = LOW
    HOMING --> ERROR : Timeout 10s

    IDLE --> RELEASING_BRAKE : Cancion en cola\no 1 min idle → FREE PLAY
    IDLE --> LOAD_HOMING : Codigo 999 / WS load_mode
    IDLE --> ERROR : emergency_stop

    RELEASING_BRAKE --> SEEKING : 200ms settling
    SEEKING --> BRAKING : encoder == disco objetivo
    SEEKING --> ERROR : Timeout 30s

    BRAKING --> LOWERING_ARM : 200ms settling
    LOWERING_ARM --> PLAYING : DISC_POS = LOW
    LOWERING_ARM --> ERROR : Timeout 10s

    PLAYING --> RAISING_ARM : CANCEL = LOW\no timeout 3 min / 30s FREE PLAY
    PLAYING --> RAISING_ARM : skip / stop / interrupcion por cola

    RAISING_ARM --> IDLE : ARM_HOME = LOW
    RAISING_ARM --> ERROR : Timeout 10s

    ERROR --> IDLE : Nueva cancion en cola
    ERROR --> LOAD_HOMING : Codigo 999 / WS load_mode

    note right of IDLE : FREE PLAY arranca tras 1 min inactivo.\nLa cola del usuario siempre tiene prioridad.
    note right of ERROR : Todos los actuadores apagados.\nCodigo de error especifico.
```

### Modo CARGA (loading)

```mermaid
stateDiagram-v2
    [*] --> LOAD_HOMING : Desde IDLE/ERROR\n(999 o WS load_mode)

    LOAD_HOMING --> LOAD_IDLE : ARM_HOME = LOW
    LOAD_HOMING --> ERROR : Timeout 10s

    LOAD_IDLE --> LOAD_RELEASING_BRAKE : Posicion objetivo recibida\n(2 digitos o WS target)
    LOAD_IDLE --> IDLE : Reset / WS load_mode\n(freno aplicado)

    LOAD_RELEASING_BRAKE --> LOAD_SEEKING : 200ms settling

    LOAD_SEEKING --> LOAD_BRAKING : encoder == objetivo (estable)
    LOAD_SEEKING --> ERROR : Timeout 30s

    LOAD_BRAKING --> LOAD_IDLE : 200ms settling\n(freno aplicado)

    note right of LOAD_IDLE : Freno siempre aplicado (solenoide OFF).\nEspera comando de avance.
```

> **Nota**: El solenoide de freno solo se energiza por el tiempo minimo necesario para cada movimiento.
> En LOAD_IDLE el freno esta siempre aplicado (solenoide desenergizado) para prevenir sobrecalentamiento.

- Entrar: codigo `999` desde teclado, o comando WS `{"cmd": "load_mode"}`
- Dentro: ingresar 2 digitos (00-99) para mover el magazine a esa posicion
- Salir: tecla Reset, o enviar `{"cmd": "load_mode"}` nuevamente
- Display muestra `CARGA` con posicion actual del encoder

### Estados

> **Nota**: Todos los timeouts son configurables en tiempo real. Los valores mostrados son los defaults. Ver [Configuracion de tiempos](#configuracion-de-tiempos).

| Estado | Descripcion | Timeout (default) |
|---|---|---|
| HOMING | Brazo regresando a posicion de reposo al encender. | 10s |
| IDLE | Esperando canciones en la cola. Freno aplicado. Tras 1 min sin actividad, entra en FREE PLAY. | 60s → FREE PLAY |
| RELEASING_BRAKE | Solenoide de freno energizado, espera a que se estabilice. | 200ms |
| SEEKING | Magazine girando hasta que encoder coincida con disco objetivo. | 30s |
| BRAKING | Magazine detenido, freno aplicandose, espera estabilizacion. | 200ms |
| LOWERING_ARM | Motor del brazo encendido hasta que DISC_POS = LOW. | 10s |
| PLAYING | Disco reproduciendose, espera a que CANCEL = LOW. En FREE PLAY, timeout de 30s por cancion (proteccion motor). Se interrumpe si el usuario encola una cancion. | 3 min (usuario) / 30s (FREE PLAY) |
| RAISING_ARM | Motor del brazo encendido hasta que ARM_HOME = LOW. | 10s |
| ERROR | Timeout o fallo. Todos los actuadores apagados. Se recupera al encolar nueva cancion. | - |
| LOAD_HOMING | Modo carga: brazo regresando a reposo antes de liberar freno. | 10s |
| LOAD_IDLE | Modo carga: brazo en reposo, freno **aplicado**, esperando comando de avance. | - |
| LOAD_RELEASING_BRAKE | Modo carga: freno recien suelto, esperando 200ms para que se estabilice antes de girar magazine. | 200ms |
| LOAD_SEEKING | Modo carga: magazine girando hasta posicion objetivo. | 30s |
| LOAD_BRAKING | Modo carga: magazine detenido, freno aplicandose, estabilizando. | 200ms |

### Codigos de error

| Codigo | Descripcion | Estado origen |
|---|---|---|
| `NONE` | Sin error | Todos (normal) |
| `E_HOMING_TIMEOUT` | El brazo no llego a reposo durante el homing (10s) | HOMING |
| `E_SEEK_TIMEOUT` | El magazine no encontro el disco dentro del timeout (30s) | SEEKING |
| `E_ARM_LOWER_TIMEOUT` | El brazo no llego a la posicion del disco (10s) | LOWERING_ARM |
| `E_ARM_RAISE_TIMEOUT` | El brazo no regreso a reposo (10s) | RAISING_ARM |
| `E_PLAY_TIMEOUT` | La reproduccion excedio 3 minutos | PLAYING |
| `E_EMERGENCY_STOP` | Parada de emergencia activada manualmente | Cualquiera |

---

## Display OLED

El display OLED SSD1306 (128x64) opera con su propia FSM de pantalla completa. Solo se muestra un contenido a la vez, con texto lo mas grande posible.

### Estados del Display

```mermaid
stateDiagram-v2
    SHOWING_DISK --> INPUTTING : Tecla presionada
    INPUTTING --> FEEDBACK : 3 digitos ingresados\n(validos o invalidos)
    INPUTTING --> SHOWING_DISK : Timeout / Reset
    FEEDBACK --> SHOWING_DISK : 1.2 segundos
```

| Estado | Contenido | Duracion |
|---|---|---|
| SHOWING_DISK | Numero del disco actual en texto grande (ej: `042`). Si no hay disco: `LISTO`. En modo FREE PLAY: `ALEATORIO`. En modo CARGA: `CARGA` con posicion del encoder. En ERROR: 3 lineas (ERROR + descripcion + instruccion). | Indefinido |
| INPUTTING | Digitos del teclado en texto grande mientras el usuario escribe. NORMAL: 3 digitos (ej: `04_`). CARGA: 2 digitos (ej: `4_`). Titulo muestra `DISCO:` o `POSICION:` segun el modo. | Hasta completar o timeout |
| FEEDBACK | Titulo "OK" o "No valido" + numero ingresado en texto grande centrado. | 1.2 segundos |

### Fuentes

- Numeros grandes: `u8g2_font_logisoso32_tn` (32px, solo digitos)
- Texto de estado/titulos: `u8g2_font_6x10_tr` (10px)

---

## Teclado

- 11 teclas: 0-9 + Reset
- Entrada de 3 digitos en modo NORMAL (ej: `042`, `150`, `007`), 2 digitos en modo CARGA (ej: `42`, `07`)
- Rango valido NORMAL: 000-199
- Rango valido CARGA: 00-99 (posicion objetivo del magazine)
- Codigo especial `999`: entra/sale del modo CARGA
- Timeout de 5 segundos si no se completa la entrada
- Reset cancela la entrada parcial
- Al completar 3 digitos validos, la cancion se encola automaticamente
- Debounce: 40ms, polling a 200 Hz (5ms)

### Modo CARGA (desde teclado)

1. Ingresar `999` → la rockola entra en modo CARGA
2. El brazo sube a home, el freno se libera
3. Ingresar 2 digitos (00-99) → el magazine se mueve a esa posicion y frena
4. Repetir paso 3 para seguir moviendo a otra posicion
5. Presionar Reset para salir del modo CARGA

---

## Modo FREE PLAY

Cuando no hay canciones en la cola y nadie interactua con la rockola durante **1 minuto**, la FSM entra automaticamente en modo **FREE PLAY** con logica de rafaga/descanso para proteger el motor del tocadiscos:

### Ciclo de rafaga/descanso

1. Se reproducen **5 canciones aleatorias** consecutivas (una rafaga)
2. Cada cancion dura un maximo de **30 segundos** (no espera a que termine el disco)
3. Al completar las 5 canciones, la rockola descansa **5 minutos** (brazo en reposo, sin motores)
4. Tras el descanso, comienza una nueva rafaga de 5 canciones
5. El ciclo se repite indefinidamente mientras no haya interaccion

### Prioridad de la cola del usuario

- Si el usuario encola una cancion durante FREE PLAY (ya sea en mitad de una rafaga o durante el descanso), la reproduccion actual se **interrumpe inmediatamente**
- El brazo sube, y la cancion del usuario se reproduce a continuacion
- Despues de reproducir la cancion del usuario (y si la cola queda vacia), el temporizador de **1 minuto se reinicia** antes de volver a FREE PLAY

### Indicador

- El display muestra `ALEATORIO` cuando esta en modo FREE PLAY
- El WebSocket incluye `"freePlay": true` en el broadcast de estado
- El monitor serial muestra `Free=Y` en el status periodico

---

## Configuracion de tiempos

Todos los timeouts y parametros temporales de la rockola son configurables en tiempo real, sin necesidad de recompilar el firmware. Los valores se persisten en la memoria NVS del ESP32 y sobreviven reinicios.

### Parametros disponibles

#### Reproduccion

| Clave | Descripcion | Default | Unidad |
|---|---|---|---|
| `brakeSettleMs` | Tiempo de estabilizacion del freno (soltar/aplicar) | 200 | ms |
| `seekTimeoutMs` | Timeout de busqueda del disco en el magazine | 30000 | ms |
| `armTimeoutMs` | Timeout para bajar/subir el brazo | 10000 | ms |
| `playTimeoutMs` | Timeout maximo de reproduccion por cancion | 180000 | ms |
| `homingTimeoutMs` | Timeout del brazo regresando a reposo | 10000 | ms |
| `seekStableTicks` | Lecturas consecutivas estables del encoder para confirmar posicion | 10 | ticks |

#### Modo aleatorio (FREE PLAY)

| Clave | Descripcion | Default | Unidad |
|---|---|---|---|
| `freePlayIdleMs` | Tiempo de inactividad antes de activar FREE PLAY | 60000 | ms |
| `freePlaySongMs` | Duracion maxima por cancion en FREE PLAY | 30000 | ms |
| `freePlayRestMs` | Descanso entre rafagas de FREE PLAY | 300000 | ms |
| `freePlayBurstSize` | Canciones por rafaga en FREE PLAY | 5 | canciones |

#### Interfaz (display y teclado)

| Clave | Descripcion | Default | Unidad |
|---|---|---|---|
| `feedbackDurationMs` | Duracion del feedback visual (OK/No valido) en pantalla | 1200 | ms |
| `inputTimeoutMs` | Timeout de entrada de digitos en el teclado | 5000 | ms |
| `debounceMs` | Tiempo de debounce del teclado fisico | 40 | ms |

### Acceso

Los parametros se pueden leer y modificar de 3 formas:

1. **HTTP REST API** — `GET /config`, `POST /config`, `POST /config/reset` (ver [Endpoints HTTP](#endpoints-http))
2. **WebSocket** — Comandos `get_config`, `set_config`, `reset_config` (ver [API WebSocket](#api-websocket))
3. **SPA web** — Seccion "Tiempos" en la pagina de configuracion (`/config`)

### Persistencia

Los valores se almacenan en el namespace `"config"` de NVS (Non-Volatile Storage) del ESP32. Al arrancar, el firmware carga los valores guardados; si no existen (primer arranque o tras borrar NVS), usa los valores por defecto.

### Ejemplo: cambiar timeout de reproduccion a 5 minutos

**HTTP:**
```bash
curl -X POST http://rockola.local/config \
  -H "Content-Type: application/json" \
  -d '{"playTimeoutMs": 300000}'
```

**WebSocket:**
```json
{"cmd": "set_config", "key": "playTimeoutMs", "value": 300000}
```

---

## Uso de recursos

| Recurso | Uso | Disponible |
|---|---|---|
| RAM | 18.2% (59.8 KB) | 327 KB |
| Flash | 60.4% (1,267 KB) | 2,097 KB |
| LittleFS | ~960 KB | 1,152 KB |

> **Nota**: El proyecto usa una tabla de particiones personalizada (`partitions.csv`) con dos particiones app de 1.375 MB cada una (OTA dual seguro) y 1.125 MB para LittleFS.

---

## Monitor serial

El firmware emite logs estructurados por modulo:

```
[Main]      Orquestacion general
[FSM]       Transiciones de estado
[Queue]     Enqueue/dequeue de canciones
[Actuators] Cambios en solenoides y TRIACs
[EndStops]  Estado de fines de carrera
[WS]        Conexiones y mensajes WebSocket
[BLE]       Conexiones y comandos Bluetooth LE
[Server]    Servidor web y OTA
[Display]   Inicializacion del display
[Config]    Carga y guardado de configuracion de tiempos
```

Status periodico cada 10 segundos:

```
[Status] FSM=IDLE  Disk=-1  Queue=0  Enc=42  WS=0  BLE=0  Free=N  Load=N  Heap=245000
```

Para monitorear:

```bash
pio device monitor
```

---

## Licencia

Por definir.
