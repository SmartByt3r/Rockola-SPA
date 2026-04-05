# Rockola - Controlador de Jukebox con ESP32

Firmware completo para controlar una rockola electromecánica usando un ESP32 con framework Arduino y PlatformIO. Incluye portal cautivo WiFi, actualizaciones OTA, teclado numerico, encoder absoluto, display OLED, maquina de estados de reproduccion, y servidor WebSocket para control remoto en tiempo real.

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
- **Interlocks de seguridad** — Motor magazine bloqueado si freno no esta suelto; parada de emergencia
- **Codigos de error** — Errores especificos por timeout, con reporte via WebSocket y display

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

Librerias del framework (incluidas automaticamente): WiFi, Wire, ESPmDNS, DNSServer, Preferences.

---

## Estructura del proyecto

```
Rockola/
├── platformio.ini              Configuracion de PlatformIO
├── README.md                   Este archivo
├── include/
│   ├── pins_config.h           Configuracion centralizada de pines y direcciones
│   ├── WifiManager.h           Gestion de credenciales WiFi (NVS)
│   ├── CaptivePortal.h         Portal cautivo en modo AP
│   ├── AppServer.h             Servidor web principal (rutas + OTA + WS)
│   ├── RockolaWS.h             Servidor WebSocket
│   ├── Keypad.h                Lectura de teclado via PCF8574
│   ├── KeypadInput.h           Maquina de estados de entrada de 3 digitos
│   ├── Encoder.h               Encoder absoluto BCD via PCF8574
│   ├── Display.h               Display OLED SSD1306
│   ├── SongQueue.h             Cola FIFO de canciones
│   ├── Actuators.h             Control de solenoides y TRIACs
│   ├── EndStops.h              Lectura de fines de carrera
│   ├── PlaybackFSM.h           Maquina de estados de reproduccion
│   ├── TaskManager.h           Creacion de tareas FreeRTOS multi-core
│   ├── portal_html.h           HTML del portal cautivo
│   └── station_html.h          HTML del modo estacion
└── src/
    ├── main.cpp                Orquestacion principal (setup + loop)
    ├── WifiManager.cpp
    ├── CaptivePortal.cpp
    ├── AppServer.cpp
    ├── RockolaWS.cpp
    ├── Keypad.cpp
    ├── KeypadInput.cpp
    ├── Encoder.cpp
    ├── Display.cpp
    ├── SongQueue.cpp
    ├── Actuators.cpp
    ├── EndStops.cpp
    ├── PlaybackFSM.cpp
    ├── TaskManager.cpp
    └── WifiManager.cpp
```

---

## Arquitectura FreeRTOS (multi-core)

El firmware utiliza ambos cores del ESP32 para separar operaciones criticas de tiempo real (GPIO) de operaciones tolerantes a latencia (I2C):

| Core | Tarea | Prioridad | Subsistemas | Frecuencia |
|---|---|---|---|---|
| Core 0 | `taskFSM` | 5 (alta) | EndStops + PlaybackFSM | ~1 kHz |
| Core 1 | `taskI2C` | 3 (media) | Encoder + KeypadInput + SongQueue | ~200 Hz |
| Core 1 | `loop()` | 1 (baja) | WiFi, WebSocket, OTA, Display, Serial | ~100 Hz |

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
| `/` | GET | Pagina principal (modo estacion) |
| `/update` | GET | Interfaz de ElegantOTA para cargar firmware |
| `/status` | GET | Estado del sistema en JSON |
| `/reset-wifi` | GET | Borra credenciales WiFi y reinicia |
| `/ws` | WebSocket | Comunicacion en tiempo real |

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

## Maquina de estados (FSM)

La reproduccion sigue un ciclo mecanico completo controlado por la FSM:

```
              ┌─ Boot ─┐
              │         v
              │     [HOMING]
              │         │ (ARM_HOME endstop = LOW)
              │         v
              │ ┌──────────────────────────────────────┐
              │ │                                      │
              │ v                                      │
              │  [IDLE]                                │
              │     │ (hay cancion en cola              │
              │     │  O 1 min sin actividad            │
              │     │  → FREE PLAY aleatorio)           │
              │     v                                  │
              │  [RELEASING_BRAKE]                     │
              │     │ (200ms settling)                  │
              │     v                                  │
              │  [SEEKING]                             │
              │     │ (encoder == disco objetivo % 100) │
              │     v                                  │
              │  [BRAKING]                             │
              │     │ (200ms settling)                  │
              │     v                                  │
              │  [LOWERING_ARM]                        │
              │     │ (DISC_POS endstop = LOW)          │
              │     v                                  │
              │  [PLAYING]                             │
              │     │ (CANCEL endstop = LOW             │
              │     │  O timeout de 3 min)              │
              │     v                                  │
              │  [RAISING_ARM]                         │
              │     │ (ARM_HOME endstop = LOW)          │
              │     └──────────────────────────────────┘
              │
              │  * En FREE PLAY, si el usuario encola una cancion,
              │    la reproduccion actual se interrumpe inmediatamente.
              │
              └── Cualquier timeout → [ERROR] (con codigo especifico)
                  Nueva cancion en cola → [ERROR] se recupera → [IDLE]
```

### Modo CARGA (loading)

```
  [IDLE/ERROR] ──(999 o WS load_mode)──> [LOAD_HOMING]
    LOAD_HOMING ──(ARM_HOME = LOW)──> [LOAD_IDLE] (freno aplicado)
    LOAD_IDLE ──(posicion objetivo recibida)──> [LOAD_RELEASING_BRAKE] (suelta freno)
      LOAD_RELEASING_BRAKE ──(200ms settling)──> [LOAD_SEEKING]
      LOAD_SEEKING ──(encoder == objetivo, estable)──> [LOAD_BRAKING] (aplica freno)
      LOAD_BRAKING ──(200ms settling)──> [LOAD_IDLE] (freno aplicado)
    LOAD_IDLE ──(Reset o WS load_mode)──> [IDLE] (freno aplicado)
```

> **Nota**: El solenoide de freno solo se energiza por el tiempo minimo necesario para cada movimiento.
> En LOAD_IDLE el freno esta siempre aplicado (solenoide desenergizado) para prevenir sobrecalentamiento.

- Entrar: codigo `999` desde teclado, o comando WS `{"cmd": "load_mode"}`
- Dentro: ingresar 2 digitos (00-99) para mover el magazine a esa posicion
- Salir: tecla Reset, o enviar `{"cmd": "load_mode"}` nuevamente
- Display muestra `CARGA` con posicion actual del encoder

### Estados

| Estado | Descripcion | Timeout |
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

```
  [SHOWING_DISK] ──(tecla presionada)──> [INPUTTING]
       ^                                      │
       │                              (3 digitos validos)
       │                                      │
       └──(1.2s)── [FEEDBACK] <───────────────┘
       │                  ^
       │                  │
       └──(timeout)───────┘   (3 digitos invalidos)
       └──(reset)─── [SHOWING_DISK]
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

## Uso de recursos

| Recurso | Uso | Disponible |
|---|---|---|
| RAM | 15.2% (49.9 KB) | 320 KB |
| Flash | 73.7% (965 KB) | 1.3 MB |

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
[Server]    Servidor web y OTA
[Display]   Inicializacion del display
```

Status periodico cada 10 segundos:

```
[Status] FSM=IDLE  Disk=-1  Queue=0  Enc=42  WS=0  Free=N  Load=N  Heap=245000
```

Para monitorear:

```bash
pio device monitor
```

---

## Licencia

Por definir.
