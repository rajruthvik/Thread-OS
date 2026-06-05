# 🚀 ThreadOS

<div align="center">

### A Visual Multithreading & Operating Systems Simulator

Experience how modern operating systems manage threads, scheduling, synchronization, context switching, and concurrency — all through an interactive visual simulation.

🌐 **Live Demo:** https://threadosruth.netlify.app/

---

![Status](https://img.shields.io/badge/Status-Active-success?style=for-the-badge)
![OS](https://img.shields.io/badge/Operating%20Systems-Simulation-blue?style=for-the-badge)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6-yellow?style=for-the-badge)
![HTML5](https://img.shields.io/badge/HTML5-Frontend-orange?style=for-the-badge)
![CSS3](https://img.shields.io/badge/CSS3-UI-blue?style=for-the-badge)

</div>

---

## 🎯 Overview

**ThreadOS** is an educational operating system simulator that visualizes how threads move through different states, compete for CPU resources, synchronize using concurrency primitives, and interact with scheduling algorithms.

Instead of reading operating system concepts from textbooks, ThreadOS allows users to **see them happen in real time.**

---

## ✨ Features

### 🧵 Live Thread Simulation

* Create and terminate threads dynamically
* Observe thread lifecycle transitions
* Visual representation of OS state changes
* Real-time execution monitoring

### ⚡ CPU Core Visualization

* Multi-core processor simulation
* Thread-to-core assignment
* CPU utilization monitoring
* Execution tracking across cores

### 🔄 Thread State Machine

Visualize transitions between:

```text
NEW
 ↓
READY
 ↓
RUNNING
 ↙     ↘
WAITING  BLOCKED
 ↘     ↙
TERMINATED
```

Includes:

* Dispatch
* Preemption
* I/O Wait
* Synchronization Wait
* Wakeup Events
* Thread Completion

---

### 📊 Live System Metrics

Monitor:

* Running Threads
* Waiting Threads
* Blocked Threads
* Context Switches
* Throughput
* Completed Jobs

in real time.

---

### 🔐 Synchronization Visualizations

Interactive demonstrations of:

#### Semaphore

* Binary Semaphore
* Counting Semaphore
* Wait / Signal Operations

#### Monitor

* Mutex Locking
* Condition Variables

#### Producer Consumer

* Bounded Buffer Problem

#### Readers Writers

* Read-Write Lock Mechanism

#### Dining Philosophers

* Deadlock Demonstration
* Resource Allocation Visualization

---

### 🖥 CPU Scheduling Concepts

Explore scheduling behavior through simulation:

* Ready Queue
* Dispatching
* Context Switching
* CPU Allocation
* Preemption
* Thread Priorities

---

## 📸 Screenshots

### Dashboard

![Dashboard](assets/dashboard.png)

---

### Synchronization Simulator

![Synchronization](assets/synchronization.png)

---

### Thread State Machine

![State Machine](assets/state-machine.png)

---

## 🏗 Architecture

```text
ThreadOS
│
├── Thread Engine
│   ├── Thread Creation
│   ├── State Management
│   └── Lifecycle Tracking
│
├── Scheduler
│   ├── Ready Queue
│   ├── Dispatch Logic
│   └── CPU Assignment
│
├── Synchronization Module
│   ├── Semaphores
│   ├── Monitors
│   ├── Producer Consumer
│   ├── Readers Writers
│   └── Dining Philosophers
│
└── Visualization Layer
    ├── Dashboard
    ├── Metrics
    ├── State Graphs
    └── Live Animations
```

---

## 🛠 Tech Stack

<div align="center">

### Frontend

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge\&logo=html5\&logoColor=white)

![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge\&logo=css3\&logoColor=white)

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge\&logo=javascript\&logoColor=black)

</div>

### Core Modules

```text
app.js
engine.js
models.js
scheduler.js
sync.js
```

### Deployment

```text
Netlify
```

---

## 📂 Project Structure

```bash
Thread-OS/
│
├── app.js
├── engine.js
├── models.js
├── scheduler.js
├── sync.js
├── style.css
├── index.html
├── netlify.toml
│
└── assets/
```

---

## 🎓 Concepts Demonstrated

This project covers major Operating System concepts:

* Processes vs Threads
* Thread Lifecycle
* Context Switching
* CPU Scheduling
* Synchronization
* Mutual Exclusion
* Deadlocks
* Semaphores
* Monitors
* Producer Consumer Problem
* Readers Writers Problem
* Multi-Core Execution

---

## 🚀 Getting Started

Clone the repository:

```bash
git clone https://github.com/rajruthvik/Thread-OS.git
```

Navigate into the project:

```bash
cd Thread-OS
```

Run locally:

```bash
open index.html
```

or host using:

```bash
Live Server
```

---

## 🎯 Why This Project?

Most Operating Systems courses teach concurrency through static diagrams.

ThreadOS transforms those concepts into:

✅ Interactive Simulations

✅ Real-Time Visualization

✅ Hands-On Learning

✅ Practical Understanding of Multithreading

making OS concepts significantly easier to understand.

---

## 🌟 Future Enhancements

* Round Robin Scheduler
* FCFS Scheduler
* Priority Scheduling
* Shortest Job First
* Memory Management Simulator
* Process Scheduling Visualizer
* Virtual Memory Concepts
* Paging & Segmentation
* Deadlock Detection Algorithms

---

## 👨‍💻 Author

### Ruthvik Raj

Passionate about:

* Operating Systems
* Machine Learning
* System Understanding
* Systems Programming
* Distributed Systems
* Software Engineering

🌐 Live Project:
https://threadosruth.netlify.app/

---

<div align="center">

### ⭐ If you found this project useful, consider starring the repository.

ThreadOS — Learn Concurrency Visually.

</div>
