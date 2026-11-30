---
title: Meen Kheser SIE
emoji: 🔍
colorFrom: blue
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

Real SIE (Superlinked Inference Engine, `intfloat/multilingual-e5-small`, CPU) plus the Meen Kheser API.
The code is cloned from https://github.com/mostafa-elafify/meen-kheser at build time (see the Dockerfile).
`GET /api/health` reports `ready`, `POST /api/embed` encodes names and expense descriptions. No keys are stored here.
