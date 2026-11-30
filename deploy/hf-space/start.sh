#!/usr/bin/env bash
# Starts the real SIE server (CPU) in the background and the Meen Kheser API in front of it.
sie-server serve --device cpu --port 8765 --models intfloat/multilingual-e5-small &
exec node server.js
