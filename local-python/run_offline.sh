#!/usr/bin/env bash
if [ -d "wheels" ]; then
  pip install --no-index --find-links=wheels -r requirements.txt
else
  pip install -r requirements.txt
fi
python3 server.py
