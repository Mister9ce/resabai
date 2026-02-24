# ResabAI: 100% Offline Edge Medical Agent

[![License: CC BY 4.0](https://img.shields.io/badge/License-CC_BY_4.0-lightgrey.svg)](https://creativecommons.org/licenses/by/4.0/)
[![React Native](https://img.shields.io/badge/React_Native-20232A?style=flat&logo=react&logoColor=61DAFB)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-1B1F23?style=flat&logo=expo&logoColor=white)](https://expo.dev/)

**ResabAI** is a fully offline, privacy-first medical AI assistant built for Android. It shifts medical AI from the cloud to the edge, running a ~3.5GB quantized **MedGemma** model entirely on-device via `llama.rn`. 

This project is an official submission for the **Google Research MedGemma Impact Challenge** (Targeting the Main Track and The Edge AI Prize).

**[Watch the 3-Minute Demo Video Here]** *([here](https://www.youtube.com/shorts/Xe0-K-QBLks))*

---

## Key Features

* **Zero Cloud, 100% Privacy:** No API calls, no network requests, and no telemetry. All inference, RAG, and agentic tool calling happens securely on your local hardware.
* **On-Device RAG (Knowledge Base):** Upload medical PDFs directly to the app. ResabAI chunks, indexes, and retrieves documents using an on-device SQLite FTS5 database, meaning no external vector database is required.
* **Autonomous Agentic Workflow:** Powered by a custom parse-after-generation loop, the AI acts as an autonomous agent. It can read and write to local SQLite databases to manage Schedules, query Medical Records, and cross-reference User Profiles.
* **Proactive Health Defense:** Ask the agent to check a grocery list, and it will autonomously pull your local medical profile to flag severe allergies (e.g., peanut allergies) before you shop.

---

## Technical Architecture



* **Frontend:** React Native / Expo (Android-first focus)
* **Edge Inference Engine:** `llama.rn` (JNI bridge for `llama.cpp`)
* **Model:** Google MedGemma (Unsloth Quantized `Q6_K_XL` GGUF, ~3.5GB)
* **Memory Management:** Utilizes `mmap()` to lazy-load weights from device storage, easily fitting within standard consumer Android RAM limits.
* **Local Databases:** `expo-sqlite` with FTS5 extension (for BM25 document ranking and health data storage).
* **State Management:** Zustand

---

## Getting Started (For Judges and Reviewers)

### 1. Prerequisites
* Node.js (v18+)
* Expo CLI
* Android Studio / Android Emulator (or a physical Android device with at least 8GB RAM recommended for optimal generation speeds).

### 2. Installation
Clone the repository and install dependencies:
```bash
git clone [https://github.com/mister9ce/resabai.git](https://github.com/mister9ce/resabai.git)
cd resabai
npm install
npx expo run:android
```

### 3. Model Setup (Crucial Step)

Because ResabAI runs completely offline, you must manually import the model file into the app.

Download the Unsloth MedGemma Q6_K_XL GGUF model (~3.5GB) from Hugging Face onto your Android device or emulator. (https://huggingface.co/unsloth/medgemma-4b-it-GGUF)

Launch the app on your device:
```bash
npx expo run:android
```

Inside the app, navigate to the Settings screen.

Tap Import Model and select the .gguf file you downloaded. The app will use expo-file-system to securely copy it to the app's document directory and initialize the llama.cpp context.

### How the Agentic Loop Works

ResabAI bypasses the need for native model-specific tool grammars. Instead, it injects a strict JSON schema into the system prompt. As tokens stream from the llama.rn engine, a custom regex parser continuously scans for fenced tool_call blocks.

* When a tool call (e.g., add_schedule_item) is detected:

* Generation pauses.

* The local SQLite function is executed natively on the device.

* The result is appended to the context.

* A second inference pass synthesizes the final, natural-language response for the user.

### License

This project is licensed under the Creative Commons Attribution 4.0 International License (CC BY 4.0). See the LICENSE file for details.

Built by Emmanuel Ankomah Kissi for the Google Health AI Developer Foundations (HAI-DEF) ecosystem.